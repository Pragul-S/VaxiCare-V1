"""
Reports & Dashboard Statistics Controller

Computes live dashboard statistics directly from MongoDB for Staff, Parent,
and Admin roles, as well as filterable vaccination reports and CSV exports.
"""

from flask import Response, jsonify, request
from app.controllers.child_controller import _attach_vaccination_summary
from app.extensions import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.linking_service import (
    LINK_STATUS_LINKED,
    LINK_STATUS_PENDING,
    LINK_STATUS_VERIFICATION_REQUIRED,
    is_parent_verified,
)
from app.services.schedule_service import sync_vaccination_statuses
from app.utils.csv_utils import generate_csv
from app.utils.date_utils import date_to_str, today_date
from app.utils.serializers import serialize_list


def get_dashboard_data():
    """Return live dashboard summary cards and recent items based on user role."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    db = get_db()
    sync_vaccination_statuses(db)
    role = user.get("role")

    if role == "parent":
        if not is_parent_verified(user):
            return jsonify(
                {
                    "role": "parent",
                    "is_verified": False,
                    "summary": {
                        "total_children": 0,
                        "total_vaccinations": 0,
                        "completed_vaccinations": 0,
                        "upcoming_vaccinations": 0,
                        "due_today_vaccinations": 0,
                        "missed_vaccinations": 0,
                        "vaccination_progress": 0,
                    },
                    "children": [],
                    "next_vaccination": None,
                    "upcoming_list": [],
                    "missed_list": [],
                    "hospitals": [],
                }
            ), 200

        children = list(
            db.children.find({"parent_id": user["_id"]}).sort("created_at", -1)
        )
        child_ids = [c["_id"] for c in children]
        vacs = list(
            db.vaccinations.find({"child_id": {"$in": child_ids}}).sort("due_date", 1)
        )
        total_vacs = len(vacs)
        completed = [v for v in vacs if v.get("status") == "Completed"]
        upcoming = [v for v in vacs if v.get("status") == "Upcoming"]
        due_today = [v for v in vacs if v.get("status") == "Due Today"]
        overdue = [v for v in vacs if v.get("status") == "Overdue"]

        pending = due_today + upcoming + overdue
        pending.sort(key=lambda x: x.get("due_date", ""))
        next_vac = pending[0] if pending else None

        progress = round((len(completed) / total_vacs) * 100, 1) if total_vacs else 0

        # Gather distinct hospital info for linked children
        hosp_ids = list({c["hospital_id"] for c in children if c.get("hospital_id")})
        hospitals = list(db.hospitals.find({"_id": {"$in": hosp_ids}})) if hosp_ids else []

        return jsonify(
            {
                "role": "parent",
                "is_verified": True,
                "summary": {
                    "total_children": len(children),
                    "total_vaccinations": total_vacs,
                    "completed_vaccinations": len(completed),
                    "upcoming_vaccinations": len(upcoming) + len(due_today),
                    "due_today_vaccinations": len(due_today),
                    "missed_vaccinations": len(overdue),
                    "vaccination_progress": progress,
                },
                "children": serialize_list(children),
                "next_vaccination": serialize_list([next_vac])[0] if next_vac else None,
                "upcoming_list": serialize_list((due_today + upcoming)[:10]),
                "missed_list": serialize_list(overdue[:10]),
                "hospitals": serialize_list(hospitals),
            }
        ), 200

    if role == "admin":
        total_hospitals = db.hospitals.count_documents({})
        total_children = db.children.count_documents({})
        total_parents = db.users.count_documents({"role": "parent"})
        total_staff = db.users.count_documents({"role": "staff"})
        total_vaccinations = db.vaccinations.count_documents({})
        completed_count = db.vaccinations.count_documents({"status": "Completed"})
        upcoming_count = db.vaccinations.count_documents({"status": "Upcoming"})
        due_today_count = db.vaccinations.count_documents({"status": "Due Today"})
        missed_count = db.vaccinations.count_documents({"status": "Overdue"})

        completion_rate = (
            round((completed_count / total_vaccinations) * 100, 1)
            if total_vaccinations
            else 0
        )

        recent_children = list(db.children.find().sort("created_at", -1).limit(5))
        recent_activities = list(
            db.vaccinations.find({"status": "Completed"})
            .sort("updated_at", -1)
            .limit(5)
        )

        return jsonify(
            {
                "role": "admin",
                "summary": {
                    "total_hospitals": total_hospitals,
                    "total_children": total_children,
                    "total_parents": total_parents,
                    "total_staff": total_staff,
                    "total_vaccinations": total_vaccinations,
                    "completed_vaccinations": completed_count,
                    "upcoming_vaccinations": upcoming_count,
                    "due_today_vaccinations": due_today_count,
                    "missed_vaccinations": missed_count,
                    "completion_rate": completion_rate,
                },
                "recent_children": serialize_list(recent_children),
                "recent_activities": serialize_list(recent_activities),
            }
        ), 200

    # Hospital Staff Dashboard
    today_str = date_to_str(today_date())
    total_children = db.children.count_documents({})
    due_today_count = db.vaccinations.count_documents({"status": "Due Today"})
    upcoming_count = db.vaccinations.count_documents({"status": "Upcoming"})
    completed_count = db.vaccinations.count_documents({"status": "Completed"})
    missed_count = db.vaccinations.count_documents({"status": "Overdue"})

    recent_children = _attach_vaccination_summary(
        db,
        list(db.children.find().sort("created_at", -1).limit(8)),
        include_invitation=True,
    )
    linked_children_count = db.children.count_documents({"parent_id": {"$ne": None}})
    verification_required_count = db.children.count_documents(
        {"parent_id": None, "link_status": LINK_STATUS_VERIFICATION_REQUIRED}
    )
    pending_link_count = max(
        total_children - linked_children_count - verification_required_count, 0
    )

    todays_vaccinations = list(
        db.vaccinations.find({"due_date": today_str, "status": {"$ne": "Completed"}})
        .sort("due_date", 1)
        .limit(10)
    )
    upcoming_reminders = list(
        db.vaccinations.find({"status": "Upcoming"}).sort("due_date", 1).limit(8)
    )
    missed_alerts = list(
        db.vaccinations.find({"status": "Overdue"}).sort("due_date", 1).limit(8)
    )
    recent_activities = list(
        db.vaccinations.find({"status": "Completed"}).sort("updated_at", -1).limit(6)
    )

    return jsonify(
        {
            "role": "staff",
            "summary": {
                "total_children": total_children,
                "due_today": due_today_count,
                "upcoming": upcoming_count,
                "completed": completed_count,
                "missed": missed_count,
                "linked_children": linked_children_count,
                "pending_links": pending_link_count,
                "verification_required_links": verification_required_count,
            },
            "recent_children": recent_children,
            "todays_vaccinations": serialize_list(todays_vaccinations),
            "upcoming_reminders": serialize_list(upcoming_reminders),
            "missed_alerts": serialize_list(missed_alerts),
            "recent_activities": serialize_list(recent_activities),
        }
    ), 200


def _build_report_query():
    """Build MongoDB filter query from date_from, date_to, and status parameters."""
    query = {}
    status = (request.args.get("status") or "").strip()
    if status and status.lower() != "all":
        query["status"] = status

    date_from = (request.args.get("date_from") or "").strip()
    date_to = (request.args.get("date_to") or "").strip()
    if date_from or date_to:
        date_filter = {}
        if date_from:
            date_filter["$gte"] = date_from
        if date_to:
            date_filter["$lte"] = date_to
        query["due_date"] = date_filter
    return query


def get_reports_summary():
    """
    Generate detailed vaccination statistics (totals, monthly breakdown,
    and vaccine-wise breakdown) for Staff and Admin.
    """
    db = get_db()
    sync_vaccination_statuses(db)

    query = _build_report_query()
    records = list(db.vaccinations.find(query).sort("due_date", 1))

    total_children = db.children.count_documents({})
    completed_count = sum(1 for r in records if r.get("status") == "Completed")
    upcoming_count = sum(1 for r in records if r.get("status") in {"Upcoming", "Due Today"})
    missed_count = sum(1 for r in records if r.get("status") == "Overdue")

    # Monthly statistics grouped by YYYY-MM of due_date
    monthly_map = {}
    vaccine_map = {}
    for r in records:
        month_key = (r.get("due_date") or "")[:7] or "Unknown"
        m = monthly_map.setdefault(
            month_key,
            {"month": month_key, "total": 0, "completed": 0, "upcoming": 0, "missed": 0},
        )
        m["total"] += 1

        v_name = r.get("vaccine_name") or "Unknown"
        v = vaccine_map.setdefault(
            v_name,
            {"vaccine_name": v_name, "total": 0, "completed": 0, "upcoming": 0, "missed": 0},
        )
        v["total"] += 1

        st = r.get("status")
        if st == "Completed":
            m["completed"] += 1
            v["completed"] += 1
        elif st == "Overdue":
            m["missed"] += 1
            v["missed"] += 1
        else:
            m["upcoming"] += 1
            v["upcoming"] += 1

    monthly_stats = sorted(monthly_map.values(), key=lambda x: x["month"])
    vaccine_stats = sorted(vaccine_map.values(), key=lambda x: x["vaccine_name"])

    return jsonify(
        {
            "totals": {
                "total_children": total_children,
                "total_records": len(records),
                "completed_vaccinations": completed_count,
                "upcoming_vaccinations": upcoming_count,
                "missed_vaccinations": missed_count,
            },
            "monthly_statistics": monthly_stats,
            "vaccine_statistics": vaccine_stats,
            "records": serialize_list(records[:100]),
        }
    ), 200


def export_reports_csv():
    """Export filtered vaccination report rows as a downloadable CSV file."""
    db = get_db()
    sync_vaccination_statuses(db)

    query = _build_report_query()
    records = list(db.vaccinations.find(query).sort("due_date", 1))

    headers = [
        "Child ID",
        "Child Name",
        "Vaccine Name",
        "Dose",
        "Recommended Age",
        "Due Date",
        "Status",
        "Completed Date",
        "Hospital",
        "Doctor",
        "Remarks",
    ]
    rows = [
        [
            r.get("child_code", ""),
            r.get("child_name", ""),
            r.get("vaccine_name", ""),
            r.get("dose_label", f"Dose {r.get('dose_number', '')}"),
            r.get("recommended_age", ""),
            r.get("due_date", ""),
            r.get("status", ""),
            r.get("completed_date") or "",
            r.get("hospital", ""),
            r.get("doctor", ""),
            r.get("remarks", ""),
        ]
        for r in records
    ]

    csv_data = generate_csv(headers, rows)
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=vaxicare_vaccination_report.csv"},
    )
