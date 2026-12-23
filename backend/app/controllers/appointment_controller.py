"""
Appointment Management Controller

Allows parents to check available hospital slots, book appointments, cancel,
and view history; and allows hospital staff to confirm, reschedule, or
mark appointments as completed while preventing double-bookings.
"""

from flask import jsonify, request
from pymongo.errors import DuplicateKeyError
from app.extensions import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.linking_service import is_parent_verified
from app.utils.date_utils import today_date, utc_now
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import parse_date_string, to_object_id, validate_required_fields


def get_available_slots():
    """Return all slots for a hospital on a given date along with availability flags."""
    hospital_id = request.args.get("hospital_id")
    date_str = (request.args.get("date") or "").strip()

    hoid = to_object_id(hospital_id)
    if not hoid:
        return jsonify({"error": "Valid hospital_id is required."}), 400
    if not parse_date_string(date_str):
        return jsonify({"error": "Valid date (YYYY-MM-DD) is required."}), 400

    db = get_db()
    hospital = db.hospitals.find_one({"_id": hoid})
    if not hospital:
        return jsonify({"error": "Hospital not found."}), 404

    all_slots = hospital.get("available_slots") or [
        "09:00 AM",
        "10:00 AM",
        "11:00 AM",
        "12:00 PM",
        "02:00 PM",
        "03:00 PM",
        "04:00 PM",
    ]
    booked = db.appointments.find(
        {
            "hospital_id": hoid,
            "appointment_date": date_str,
            "status": {"$in": ["Pending", "Confirmed"]},
        }
    )
    booked_times = {a["appointment_time"] for a in booked}

    slots = [
        {"time": slot, "available": slot not in booked_times} for slot in all_slots
    ]
    return jsonify({"hospital_id": str(hoid), "date": date_str, "slots": slots}), 200


def list_appointments():
    """List appointments scoped by user role (Parents see their own; Staff/Admin see all)."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    db = get_db()
    query = {}
    if user.get("role") == "parent":
        query["parent_id"] = user["_id"]

    status = (request.args.get("status") or "").strip()
    if status and status.lower() != "all":
        query["status"] = status

    appointments = list(
        db.appointments.find(query).sort([("appointment_date", -1), ("created_at", -1)])
    )
    return jsonify({"appointments": serialize_list(appointments)}), 200


def book_appointment():
    """Book a vaccination appointment (Parent, Staff, or Admin)."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(
        data, ["child_id", "hospital_id", "appointment_date", "appointment_time"]
    )
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    coid = to_object_id(data["child_id"])
    hoid = to_object_id(data["hospital_id"])
    if not coid or not hoid:
        return jsonify({"error": "Invalid child_id or hospital_id."}), 400

    appt_date = data["appointment_date"].strip()
    parsed_date = parse_date_string(appt_date)
    if not parsed_date:
        return jsonify({"error": "Appointment date must be in YYYY-MM-DD format."}), 400
    if parsed_date < today_date():
        return jsonify({"error": "Cannot book an appointment in the past."}), 400

    appt_time = data["appointment_time"].strip()

    db = get_db()
    child = db.children.find_one({"_id": coid})
    if not child:
        return jsonify({"error": "Child not found."}), 404

    if user.get("role") == "parent" and (
        not is_parent_verified(user) or not child.get("parent_id") or child.get("parent_id") != user["_id"]
    ):
        return jsonify({"error": "Access denied. You can only book for your own verified linked child."}), 403

    hospital = db.hospitals.find_one({"_id": hoid})
    if not hospital:
        return jsonify({"error": "Hospital not found."}), 404

    now = utc_now()
    appt_doc = {
        "child_id": child["_id"],
        "child_code": child.get("child_id", ""),
        "child_name": child.get("child_name", ""),
        "parent_id": child.get("parent_id") or user["_id"],
        "parent_name": child.get("parent_name", user.get("name", "")),
        "parent_phone": child.get("parent_phone", user.get("phone", "")),
        "hospital_id": hospital["_id"],
        "hospital_name": hospital["name"],
        "vaccine_name": (data.get("vaccine_name") or "").strip(),
        "appointment_date": appt_date,
        "appointment_time": appt_time,
        "notes": (data.get("notes") or "").strip(),
        "status": "Pending",
        "created_at": now,
        "updated_at": now,
    }

    try:
        res = db.appointments.insert_one(appt_doc)
        appt_doc["_id"] = res.inserted_id
    except DuplicateKeyError:
        return jsonify(
            {
                "error": "This appointment slot is already booked for the selected hospital and date. Please choose another slot."
            }
        ), 409

    # Notify hospital staff about new appointment booking
    staff_users = list(db.users.find({"role": "staff", "hospital_id": hospital["_id"]}))
    if not staff_users:
        staff_users = list(db.users.find({"role": "staff"}))
    for staff in staff_users:
        db.notifications.insert_one(
            {
                "recipient_id": staff["_id"],
                "recipient_role": "staff",
                "child_id": child["_id"],
                "child_name": child.get("child_name", ""),
                "type": "appointment",
                "title": "New Appointment Request",
                "message": (
                    f"New vaccination appointment requested for {child.get('child_name')} "
                    f"on {appt_date} at {appt_time} ({hospital['name']})."
                ),
                "is_read": False,
                "created_at": now,
            }
        )

    return jsonify(
        {
            "message": "Appointment booked successfully.",
            "appointment": serialize_doc(appt_doc),
        }
    ), 201


def _notify_parent_appointment(db, appt, title, message):
    """Create an in-app notification for the parent regarding appointment status."""
    if not appt.get("parent_id"):
        return
    db.notifications.insert_one(
        {
            "recipient_id": appt["parent_id"],
            "recipient_role": "parent",
            "child_id": appt.get("child_id"),
            "child_name": appt.get("child_name", ""),
            "type": "appointment",
            "title": title,
            "message": message,
            "is_read": False,
            "created_at": utc_now(),
        }
    )


def confirm_appointment(appointment_id):
    """Confirm a pending appointment (Hospital Staff / Admin)."""
    oid = to_object_id(appointment_id)
    if not oid:
        return jsonify({"error": "Invalid appointment ID."}), 400

    db = get_db()
    appt = db.appointments.find_one({"_id": oid})
    if not appt:
        return jsonify({"error": "Appointment not found."}), 404
    if appt.get("status") in {"Cancelled", "Completed"}:
        return jsonify({"error": f"Cannot confirm a {appt.get('status')} appointment."}), 400

    db.appointments.update_one(
        {"_id": oid},
        {"$set": {"status": "Confirmed", "updated_at": utc_now()}},
    )
    updated = db.appointments.find_one({"_id": oid})

    _notify_parent_appointment(
        db,
        updated,
        "Appointment Confirmation",
        f"Your appointment for {updated.get('child_name')} at {updated.get('hospital_name')} "
        f"on {updated.get('appointment_date')} at {updated.get('appointment_time')} is confirmed.",
    )
    return jsonify(
        {"message": "Appointment confirmed.", "appointment": serialize_doc(updated)}
    ), 200


def reschedule_appointment(appointment_id):
    """Reschedule an appointment to a new date and time slot (Hospital Staff / Admin)."""
    oid = to_object_id(appointment_id)
    if not oid:
        return jsonify({"error": "Invalid appointment ID."}), 400

    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["appointment_date", "appointment_time"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    new_date = data["appointment_date"].strip()
    new_time = data["appointment_time"].strip()
    parsed = parse_date_string(new_date)
    if not parsed or parsed < today_date():
        return jsonify({"error": "New appointment date must be today or in the future."}), 400

    db = get_db()
    appt = db.appointments.find_one({"_id": oid})
    if not appt:
        return jsonify({"error": "Appointment not found."}), 404
    if appt.get("status") in {"Cancelled", "Completed"}:
        return jsonify({"error": f"Cannot reschedule a {appt.get('status')} appointment."}), 400

    try:
        db.appointments.update_one(
            {"_id": oid},
            {
                "$set": {
                    "appointment_date": new_date,
                    "appointment_time": new_time,
                    "status": "Confirmed",
                    "updated_at": utc_now(),
                }
            },
        )
    except DuplicateKeyError:
        return jsonify({"error": "The selected new slot is already booked."}), 409

    updated = db.appointments.find_one({"_id": oid})
    _notify_parent_appointment(
        db,
        updated,
        "Appointment Confirmation",
        f"Your appointment for {updated.get('child_name')} has been rescheduled to "
        f"{new_date} at {new_time} ({updated.get('hospital_name')}).",
    )
    return jsonify(
        {"message": "Appointment rescheduled.", "appointment": serialize_doc(updated)}
    ), 200


def complete_appointment(appointment_id):
    """Mark an appointment as Completed (Hospital Staff / Admin)."""
    oid = to_object_id(appointment_id)
    if not oid:
        return jsonify({"error": "Invalid appointment ID."}), 400

    db = get_db()
    appt = db.appointments.find_one({"_id": oid})
    if not appt:
        return jsonify({"error": "Appointment not found."}), 404
    if appt.get("status") == "Cancelled":
        return jsonify({"error": "Cannot complete a cancelled appointment."}), 400

    db.appointments.update_one(
        {"_id": oid},
        {"$set": {"status": "Completed", "updated_at": utc_now()}},
    )
    updated = db.appointments.find_one({"_id": oid})
    return jsonify(
        {"message": "Appointment marked as completed.", "appointment": serialize_doc(updated)}
    ), 200


def cancel_appointment(appointment_id):
    """Cancel an appointment (Parent who owns it, or Hospital Staff / Admin)."""
    user = get_current_user()
    oid = to_object_id(appointment_id)
    if not oid:
        return jsonify({"error": "Invalid appointment ID."}), 400

    db = get_db()
    appt = db.appointments.find_one({"_id": oid})
    if not appt:
        return jsonify({"error": "Appointment not found."}), 404

    if user.get("role") == "parent" and appt.get("parent_id") != user["_id"]:
        return jsonify({"error": "Access denied."}), 403
    if appt.get("status") == "Completed":
        return jsonify({"error": "Completed appointments cannot be cancelled."}), 400

    db.appointments.update_one(
        {"_id": oid},
        {"$set": {"status": "Cancelled", "updated_at": utc_now()}},
    )
    updated = db.appointments.find_one({"_id": oid})
    return jsonify(
        {"message": "Appointment cancelled.", "appointment": serialize_doc(updated)}
    ), 200
