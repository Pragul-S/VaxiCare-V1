"""
Hospital Management Controller

Lists hospitals for all authenticated users (used in registration and appointment
booking) and allows administrators to add, edit, or deactivate hospitals.
"""

from flask import jsonify, request
from app.extensions import get_db
from app.utils.date_utils import utc_now
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import (
    is_valid_email,
    is_valid_phone,
    is_valid_pin_code,
    normalize_phone,
    to_object_id,
    validate_required_fields,
)

DEFAULT_SLOTS = [
    "09:00 AM",
    "10:00 AM",
    "11:00 AM",
    "12:00 PM",
    "02:00 PM",
    "03:00 PM",
    "04:00 PM",
]


def list_hospitals():
    """Return all active hospitals (or all hospitals when include_inactive=true)."""
    db = get_db()
    include_inactive = request.args.get("include_inactive", "false").lower() == "true"
    query = {} if include_inactive else {"is_active": {"$ne": False}}
    hospitals = list(db.hospitals.find(query).sort("name", 1))
    return jsonify({"hospitals": serialize_list(hospitals)}), 200


def create_hospital():
    """Add a new hospital (Admin only)."""
    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(
        data, ["name", "phone", "address", "district", "state", "pin_code"]
    )
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    phone = normalize_phone(data["phone"])
    if not is_valid_phone(phone):
        return jsonify({"error": "Please enter a valid 10-digit hospital phone number."}), 400
    if not is_valid_pin_code(data["pin_code"]):
        return jsonify({"error": "Please enter a valid 6-digit PIN code."}), 400

    email = (data.get("email") or "").strip().lower()
    if email and not is_valid_email(email):
        return jsonify({"error": "Please enter a valid hospital email address."}), 400

    slots = data.get("available_slots")
    if not isinstance(slots, list) or len(slots) == 0:
        slots = DEFAULT_SLOTS

    now = utc_now()
    hospital_doc = {
        "name": data["name"].strip(),
        "registration_number": (data.get("registration_number") or "").strip(),
        "email": email,
        "phone": phone,
        "address": data["address"].strip(),
        "district": data["district"].strip(),
        "state": data["state"].strip(),
        "pin_code": str(data["pin_code"]).strip(),
        "available_slots": [str(s).strip() for s in slots if str(s).strip()],
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    db = get_db()
    res = db.hospitals.insert_one(hospital_doc)
    hospital_doc["_id"] = res.inserted_id
    return jsonify(
        {
            "message": "Hospital added successfully.",
            "hospital": serialize_doc(hospital_doc),
        }
    ), 201


def update_hospital(hospital_id):
    """Update hospital details (Admin only)."""
    oid = to_object_id(hospital_id)
    if not oid:
        return jsonify({"error": "Invalid hospital ID."}), 400

    db = get_db()
    hospital = db.hospitals.find_one({"_id": oid})
    if not hospital:
        return jsonify({"error": "Hospital not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updated_at": utc_now()}

    for field in ["name", "registration_number", "address", "district", "state"]:
        if field in data and data[field] is not None:
            updates[field] = str(data[field]).strip()

    if "phone" in data:
        phone = normalize_phone(data["phone"])
        if not is_valid_phone(phone):
            return jsonify({"error": "Invalid 10-digit phone number."}), 400
        updates["phone"] = phone

    if "email" in data:
        email = (data.get("email") or "").strip().lower()
        if email and not is_valid_email(email):
            return jsonify({"error": "Invalid email address."}), 400
        updates["email"] = email

    if "pin_code" in data:
        if not is_valid_pin_code(data["pin_code"]):
            return jsonify({"error": "Invalid 6-digit PIN code."}), 400
        updates["pin_code"] = str(data["pin_code"]).strip()

    if "available_slots" in data and isinstance(data["available_slots"], list):
        updates["available_slots"] = [
            str(s).strip() for s in data["available_slots"] if str(s).strip()
        ]

    if "is_active" in data:
        updates["is_active"] = bool(data["is_active"])

    db.hospitals.update_one({"_id": oid}, {"$set": updates})
    updated = db.hospitals.find_one({"_id": oid})
    return jsonify(
        {
            "message": "Hospital updated successfully.",
            "hospital": serialize_doc(updated),
        }
    ), 200
