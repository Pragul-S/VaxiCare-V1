"""
Vaccination Reminder Service

Checks upcoming, due-today, and overdue vaccinations and creates in-app
notifications (plus optional email alerts via Flask-Mail) for parents and
hospital staff while preventing duplicate reminders.
"""

import logging
from pymongo.errors import DuplicateKeyError
from app.extensions import get_db
from app.services.email_service import send_email
from app.services.schedule_service import sync_vaccination_statuses
from app.utils.date_utils import today_date, utc_now
from app.utils.validators import parse_date_string

logger = logging.getLogger(__name__)

# Reminder trigger offsets in days relative to due_date (due_date - today)
REMINDER_WINDOWS = {
    7: ("reminder_7_days", "Upcoming Vaccination Reminder", "upcoming"),
    3: ("reminder_3_days", "Upcoming Vaccination Reminder", "upcoming"),
    1: ("reminder_1_day", "Upcoming Vaccination Reminder", "upcoming"),
    0: ("due_today", "Vaccination Due Today", "due_today"),
}


def create_notification_safe(db, doc):
    """
    Insert a notification document safely.
    If reminder_key already exists, DuplicateKeyError is caught so no duplicate is created.
    Returns True if a new notification was inserted, False otherwise.
    """
    try:
        db.notifications.insert_one(doc)
        return True
    except DuplicateKeyError:
        return False


def run_reminder_check(app):
    """
    Scan all pending vaccinations and send reminders to parents and hospital staff:
    - 7 days before due date
    - 3 days before due date
    - 1 day before due date
    - On the due date
    - After the due date if still incomplete (Overdue)
    """
    with app.app_context():
        db = get_db()
        sync_vaccination_statuses(db)

        today = today_date()
        now = utc_now()
        created_count = 0
        emails_sent = 0

        pending_vaccinations = list(
            db.vaccinations.find({"status": {"$in": ["Upcoming", "Due Today", "Overdue"]}})
        )

        # Preload children and staff by hospital to minimize repeated queries
        children_map = {}
        staff_by_hospital = {}
        all_staff = list(db.users.find({"role": "staff", "is_active": {"$ne": False}}))
        for staff in all_staff:
            hid = str(staff.get("hospital_id") or "")
            staff_by_hospital.setdefault(hid, []).append(staff)

        for vac in pending_vaccinations:
            due_dt = parse_date_string(vac.get("due_date"))
            if not due_dt:
                continue

            days_until = (due_dt - today).days
            if days_until in REMINDER_WINDOWS:
                reminder_type, title, notif_category = REMINDER_WINDOWS[days_until]
            elif days_until < 0:
                reminder_type = "overdue"
                title = "Missed Vaccination Alert"
                notif_category = "overdue"
            else:
                continue

            child_oid = vac.get("child_id")
            child_key = str(child_oid)
            if child_key not in children_map:
                children_map[child_key] = db.children.find_one({"_id": child_oid})
            child = children_map.get(child_key)
            if not child:
                continue

            child_name = child.get("child_name", "Child")
            vaccine_label = f"{vac.get('vaccine_name')} ({vac.get('dose_label', '')})".strip()
            due_str = vac.get("due_date")

            # 1. Parent in-app + email notification
            parent_id = child.get("parent_id")
            parent_email = child.get("parent_email")
            if days_until < 0:
                parent_msg = (
                    f"Missed vaccination alert for {child_name}: {vaccine_label} was due on {due_str}. "
                    "Your child's vaccination is due soon. Please contact your hospital to schedule an appointment."
                )
            elif days_until == 0:
                parent_msg = (
                    f"{child_name}'s {vaccine_label} vaccination is due today ({due_str}). "
                    "Your child's vaccination is due soon. Please contact your hospital to schedule an appointment."
                )
            else:
                parent_msg = (
                    f"Your child's vaccination is due soon. Please contact your hospital to schedule an appointment. "
                    f"({child_name} - {vaccine_label}, due in {days_until} day(s) on {due_str})."
                )

            if parent_id:
                rkey = f"{vac['_id']}_{reminder_type}_{parent_id}"
                inserted = create_notification_safe(
                    db,
                    {
                        "recipient_id": parent_id,
                        "recipient_role": "parent",
                        "child_id": child["_id"],
                        "child_name": child_name,
                        "vaccination_id": vac["_id"],
                        "type": notif_category,
                        "title": title,
                        "message": parent_msg,
                        "is_read": False,
                        "reminder_key": rkey,
                        "created_at": now,
                    },
                )
                if inserted:
                    created_count += 1
                    if parent_email:
                        ok, _ = send_email(
                            parent_email,
                            f"VaxiCare: {title} - {child_name}",
                            parent_msg,
                        )
                        if ok:
                            emails_sent += 1

            # 2. Hospital staff in-app + email notification
            hid_str = str(child.get("hospital_id") or "")
            hospital_staff = staff_by_hospital.get(hid_str, [])
            if not hospital_staff:
                hospital_staff = all_staff

            staff_msg = (
                f"Vaccination follow-up required. Please contact the parent. "
                f"Child: {child_name} ({child.get('child_id')}), Vaccine: {vaccine_label}, "
                f"Due Date: {due_str}, Parent Phone: {child.get('parent_phone', 'N/A')}."
            )
            staff_title = (
                "Missed Vaccination Alert" if days_until < 0 else "Hospital Follow-up Reminder"
            )

            for staff_user in hospital_staff:
                staff_id = staff_user["_id"]
                skey = f"{vac['_id']}_{reminder_type}_{staff_id}"
                inserted = create_notification_safe(
                    db,
                    {
                        "recipient_id": staff_id,
                        "recipient_role": "staff",
                        "child_id": child["_id"],
                        "child_name": child_name,
                        "vaccination_id": vac["_id"],
                        "type": "followup" if days_until >= 0 else "overdue",
                        "title": staff_title,
                        "message": staff_msg,
                        "is_read": False,
                        "reminder_key": skey,
                        "created_at": now,
                    },
                )
                if inserted:
                    created_count += 1
                    if staff_user.get("email"):
                        ok, _ = send_email(
                            staff_user["email"],
                            f"VaxiCare: {staff_title} - {child_name}",
                            staff_msg,
                        )
                        if ok:
                            emails_sent += 1

        logger.info(
            "Reminder check complete: %d notifications created, %d emails sent.",
            created_count,
            emails_sent,
        )
        return {"notifications_created": created_count, "emails_sent": emails_sent}
