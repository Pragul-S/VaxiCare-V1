"""
Automatic Vaccination Schedule Service

Calculates vaccination due dates from a child's date of birth using the
configurable vaccines collection (India's Universal Immunisation Programme)
and keeps non-completed vaccination statuses synchronized with the current date.
"""

from app.utils.date_utils import (
    calculate_due_date,
    date_to_str,
    today_date,
    utc_now,
)
from app.utils.validators import parse_date_string


def determine_status(due_date_obj, current_status=None):
    """
    Determine vaccination status based on due date and current status.
    Completed vaccinations always remain Completed.
    """
    if current_status == "Completed":
        return "Completed"

    today = today_date()
    if due_date_obj < today:
        return "Overdue"
    if due_date_obj == today:
        return "Due Today"
    return "Upcoming"


def generate_child_vaccination_schedule(db, child_doc):
    """
    Generate all vaccination records for a newly registered child based on
    active vaccines in the vaccines collection.
    Returns the number of vaccination records created.
    """
    dob = parse_date_string(child_doc.get("date_of_birth"))
    if not dob:
        raise ValueError("Invalid child date_of_birth for schedule generation.")

    vaccines = list(
        db.vaccines.find({"is_active": {"$ne": False}}).sort("sort_order", 1)
    )
    if not vaccines:
        return 0

    now = utc_now()
    records = []
    for vaccine in vaccines:
        due_date_obj = calculate_due_date(
            dob,
            age_days=vaccine.get("age_days"),
            age_months=vaccine.get("age_months"),
        )
        status = determine_status(due_date_obj)
        records.append(
            {
                "child_id": child_doc["_id"],
                "child_code": child_doc.get("child_id"),
                "child_name": child_doc.get("child_name"),
                "parent_id": child_doc.get("parent_id"),
                "hospital_id": child_doc.get("hospital_id"),
                "hospital_name": child_doc.get("hospital_name", ""),
                "vaccine_id": vaccine["_id"],
                "vaccine_name": vaccine["vaccine_name"],
                "dose_number": vaccine["dose_number"],
                "dose_label": vaccine.get("dose_label", f"Dose {vaccine['dose_number']}"),
                "recommended_age": vaccine["recommended_age"],
                "due_date": date_to_str(due_date_obj),
                "completed_date": None,
                "status": status,
                "hospital": child_doc.get("hospital_name", ""),
                "doctor": child_doc.get("doctor_name", ""),
                "remarks": "",
                "created_at": now,
                "updated_at": now,
            }
        )

    if records:
        db.vaccinations.insert_many(records, ordered=False)
    return len(records)


def sync_vaccination_statuses(db, child_oid=None):
    """
    Synchronize statuses ('Upcoming', 'Due Today', 'Overdue') for all
    non-completed vaccination records against today's date.
    """
    today_str = date_to_str(today_date())
    base_filter = {}
    if child_oid is not None:
        base_filter["child_id"] = child_oid

    now = utc_now()
    db.vaccinations.update_many(
        {
            **base_filter,
            "due_date": {"$lt": today_str},
            "status": {"$nin": ["Completed", "Overdue"]},
        },
        {"$set": {"status": "Overdue", "updated_at": now}},
    )
    db.vaccinations.update_many(
        {
            **base_filter,
            "due_date": today_str,
            "status": {"$nin": ["Completed", "Due Today"]},
        },
        {"$set": {"status": "Due Today", "updated_at": now}},
    )
    db.vaccinations.update_many(
        {
            **base_filter,
            "due_date": {"$gt": today_str},
            "status": {"$nin": ["Completed", "Upcoming"]},
        },
        {"$set": {"status": "Upcoming", "updated_at": now}},
    )
