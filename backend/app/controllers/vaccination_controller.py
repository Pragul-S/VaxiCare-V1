"""
Vaccination Management Controller

Handles viewing vaccination records (all, upcoming, due today, overdue, completed),
marking vaccinations as completed by authorized hospital staff, viewing complete
vaccination history, and downloading parent CSV vaccination history.
"""

from flask import Response, jsonify, request
from app.extensions import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.linking_service import is_parent_verified
from app.services.schedule_service import sync_vaccination_statuses
from app.utils.csv_utils import generate_csv
from app.utils.date_utils import date_to_str, today_date, utc_now
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import parse_date_string, to_object_id


def list_vaccinations():
    """
    List vaccinations with optional filters: status, child_id, search, date_from, date_to.
    Parents only see vaccinations for their own linked children.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    db = get_db()
    sync_vaccination_statuses(db)

    query = {}
    if user.get("role") == "parent":
        if not is_parent_verified(user):
            return jsonify({"vaccinations": []}), 200
        query["parent_id"] = user["_id"]

    status = (request.args.get("status") or "").strip()
    if status and status.lower() != "all":
        query["status"] = status

    child_id = request.args.get("child_id")
    if child_id:
        coid = to_object_id(child_id)
        if not coid:
            return jsonify({"error": "Invalid child_id."}), 400
        query["child_id"] = coid

    date_from = (request.args.get("date_from") or "").strip()
    date_to = (request.args.get("date_to") or "").strip()
    if date_from or date_to:
        date_filter = {}
        if date_from:
            date_filter["$gte"] = date_from
        if date_to:
            date_filter["$lte"] = date_to
        query["due_date"] = date_filter

    search = (request.args.get("search") or "").strip()
    if search:
        query["$or"] = [
            {"child_name": {"$regex": search, "$options": "i"}},
            {"child_code": {"$regex": search, "$options": "i"}},
            {"vaccine_name": {"$regex": search, "$options": "i"}},
        ]

    vaccinations = list(db.vaccinations.find(query).sort("due_date", 1))
    return jsonify({"vaccinations": serialize_list(vaccinations)}), 200


def complete_vaccination(vaccination_id):
    """
    Mark a scheduled vaccination as Completed (Hospital Staff / Admin only).
    Records the actual completed_date, hospital, doctor, and remarks.
    """
    user = get_current_user()
    oid = to_object_id(vaccination_id)
    if not oid:
        return jsonify({"error": "Invalid vaccination ID."}), 400

    db = get_db()
    vac = db.vaccinations.find_one({"_id": oid})
    if not vac:
        return jsonify({"error": "Vaccination record not found."}), 404

    if vac.get("status") == "Completed":
        return jsonify({"error": "This vaccination is already marked as Completed."}), 400

    data = request.get_json(silent=True) or {}
    completed_date = (data.get("completed_date") or date_to_str(today_date())).strip()
    parsed = parse_date_string(completed_date)
    if not parsed:
        return jsonify({"error": "Completed date must be in YYYY-MM-DD format."}), 400
    if parsed > today_date():
        return jsonify({"error": "Completed date cannot be in the future."}), 400

    hospital = (data.get("hospital") or vac.get("hospital") or user.get("hospital_name") or "").strip()
    doctor = (data.get("doctor") or vac.get("doctor") or "").strip()
    remarks = (data.get("remarks") or "").strip()

    now = utc_now()
    db.vaccinations.update_one(
        {"_id": oid},
        {
            "$set": {
                "status": "Completed",
                "completed_date": completed_date,
                "hospital": hospital,
                "doctor": doctor,
                "remarks": remarks,
                "administered_by": user.get("name", ""),
                "administered_by_id": user["_id"],
                "updated_at": now,
            }
        },
    )

    # Create a confirmation notification for the parent
    if vac.get("parent_id"):
        db.notifications.insert_one(
            {
                "recipient_id": vac["parent_id"],
                "recipient_role": "parent",
                "child_id": vac.get("child_id"),
                "child_name": vac.get("child_name", ""),
                "vaccination_id": oid,
                "type": "completed",
                "title": "Vaccination Completed",
                "message": (
                    f"{vac.get('child_name')}'s {vac.get('vaccine_name')} ({vac.get('dose_label')}) "
                    f"was completed on {completed_date} at {hospital or 'the hospital'}."
                ),
                "is_read": False,
                "created_at": now,
            }
        )

    updated = db.vaccinations.find_one({"_id": oid})
    return jsonify(
        {
            "message": "Vaccination marked as Completed.",
            "vaccination": serialize_doc(updated),
        }
    ), 200


def get_vaccination_history(child_id):
    """Get complete vaccination history for a specific child."""
    user = get_current_user()
    coid = to_object_id(child_id)
    if not coid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": coid})
    if not child:
        return jsonify({"error": "Child not found."}), 404

    if user.get("role") == "parent" and child.get("parent_id") != user["_id"]:
        return jsonify({"error": "Access denied."}), 403

    sync_vaccination_statuses(db, child_oid=coid)
    records = list(db.vaccinations.find({"child_id": coid}).sort("due_date", 1))
    return jsonify({"history": serialize_list(records)}), 200


def export_child_history_csv(child_id):
    """Export a child's complete vaccination schedule/history as a CSV file."""
    user = get_current_user()
    coid = to_object_id(child_id)
    if not coid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": coid})
    if not child:
        return jsonify({"error": "Child not found."}), 404

    if user.get("role") == "parent" and child.get("parent_id") != user["_id"]:
        return jsonify({"error": "Access denied."}), 403

    sync_vaccination_statuses(db, child_oid=coid)
    records = list(db.vaccinations.find({"child_id": coid}).sort("due_date", 1))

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
            child.get("child_id", ""),
            child.get("child_name", ""),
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
    filename = f"{child.get('child_id', 'vaccination')}_history.csv"
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
