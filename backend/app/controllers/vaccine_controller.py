"""
Vaccine Master Schedule Controller

Manages the configurable national immunization schedule stored in MongoDB's
vaccines collection (based on India's Universal Immunisation Programme).
"""

from flask import jsonify, request
from pymongo.errors import DuplicateKeyError
from app.extensions import get_db
from app.utils.date_utils import utc_now
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import to_object_id, validate_required_fields


def list_vaccines():
    """Return all vaccines sorted by schedule order."""
    db = get_db()
    include_inactive = request.args.get("include_inactive", "false").lower() == "true"
    query = {} if include_inactive else {"is_active": {"$ne": False}}
    vaccines = list(db.vaccines.find(query).sort("sort_order", 1))
    return jsonify({"vaccines": serialize_list(vaccines)}), 200


def create_vaccine():
    """Add a new vaccine dose entry to the configurable schedule (Admin only)."""
    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["vaccine_name", "dose_number", "recommended_age"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    try:
        dose_number = int(data["dose_number"])
        age_days = int(data.get("age_days") or 0)
        age_months = int(data.get("age_months") or 0)
        sort_order = int(data.get("sort_order") or 99)
    except (ValueError, TypeError):
        return jsonify({"error": "dose_number, age_days, age_months, and sort_order must be numbers."}), 400

    if age_days < 0 or age_months < 0:
        return jsonify({"error": "Age days/months cannot be negative."}), 400

    now = utc_now()
    doc = {
        "vaccine_name": data["vaccine_name"].strip(),
        "dose_number": dose_number,
        "dose_label": (data.get("dose_label") or f"Dose {dose_number}").strip(),
        "recommended_age": data["recommended_age"].strip(),
        "age_days": age_days,
        "age_months": age_months,
        "description": (data.get("description") or "").strip(),
        "sort_order": sort_order,
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }

    db = get_db()
    try:
        res = db.vaccines.insert_one(doc)
        doc["_id"] = res.inserted_id
    except DuplicateKeyError:
        return jsonify({"error": "This vaccine and dose number already exists."}), 409

    return jsonify(
        {"message": "Vaccine added to schedule.", "vaccine": serialize_doc(doc)}
    ), 201


def update_vaccine(vaccine_id):
    """Update vaccine schedule entry (Admin only)."""
    oid = to_object_id(vaccine_id)
    if not oid:
        return jsonify({"error": "Invalid vaccine ID."}), 400

    db = get_db()
    vaccine = db.vaccines.find_one({"_id": oid})
    if not vaccine:
        return jsonify({"error": "Vaccine not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updated_at": utc_now()}

    for field in ["vaccine_name", "dose_label", "recommended_age", "description"]:
        if field in data and data[field] is not None:
            updates[field] = str(data[field]).strip()

    for int_field in ["dose_number", "age_days", "age_months", "sort_order"]:
        if int_field in data and data[int_field] is not None:
            try:
                updates[int_field] = int(data[int_field])
            except (ValueError, TypeError):
                return jsonify({"error": f"{int_field} must be a valid integer."}), 400

    if "is_active" in data:
        updates["is_active"] = bool(data["is_active"])

    try:
        db.vaccines.update_one({"_id": oid}, {"$set": updates})
    except DuplicateKeyError:
        return jsonify({"error": "Duplicate vaccine name and dose number."}), 409

    updated = db.vaccines.find_one({"_id": oid})
    return jsonify(
        {"message": "Vaccine updated successfully.", "vaccine": serialize_doc(updated)}
    ), 200


def delete_vaccine(vaccine_id):
    """Delete a vaccine entry from the schedule (Admin only)."""
    oid = to_object_id(vaccine_id)
    if not oid:
        return jsonify({"error": "Invalid vaccine ID."}), 400

    db = get_db()
    res = db.vaccines.delete_one({"_id": oid})
    if res.deleted_count == 0:
        return jsonify({"error": "Vaccine not found."}), 404
    return jsonify({"message": "Vaccine removed from schedule."}), 200
