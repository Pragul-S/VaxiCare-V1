"""
User Management Controller (Admin Only)

Allows administrators to view, create, update, and activate/deactivate
Hospital Staff and Parent accounts.
"""

from flask import jsonify, request
from werkzeug.security import generate_password_hash
from app.extensions import get_db
from app.utils.date_utils import utc_now
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import (
    is_valid_email,
    is_valid_phone,
    normalize_phone,
    to_object_id,
    validate_required_fields,
)


def list_users():
    """List users filtered optionally by role or search text."""
    db = get_db()
    role = (request.args.get("role") or "").strip().lower()
    search = (request.args.get("search") or "").strip()

    query = {}
    if role in {"admin", "staff", "parent"}:
        query["role"] = role
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
        ]

    users = list(db.users.find(query).sort("created_at", -1))
    return jsonify({"users": serialize_list(users, exclude_fields=["password_hash"])}), 200


def create_user():
    """Create a new staff, parent, or admin account (Admin only)."""
    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["name", "email", "phone", "password", "role"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    role = data["role"].strip().lower()
    if role not in {"staff", "parent", "admin"}:
        return jsonify({"error": "Invalid role. Must be staff, parent, or admin."}), 400

    email = data["email"].strip().lower()
    phone = normalize_phone(data["phone"])
    if not is_valid_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if not is_valid_phone(phone):
        return jsonify({"error": "Please enter a valid 10-digit mobile number."}), 400
    if len(data["password"]) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400

    db = get_db()
    if db.users.find_one({"email": email}):
        return jsonify({"error": "An account with this email already exists."}), 409

    hospital_id = None
    hospital_name = ""
    if role == "staff":
        hid = to_object_id(data.get("hospital_id"))
        if hid:
            hospital = db.hospitals.find_one({"_id": hid})
            if not hospital:
                return jsonify({"error": "Selected hospital not found."}), 404
            hospital_id = hospital["_id"]
            hospital_name = hospital["name"]

    now = utc_now()
    user_doc = {
        "name": data["name"].strip(),
        "email": email,
        "phone": phone,
        "password_hash": generate_password_hash(data["password"]),
        "role": role,
        "hospital_id": hospital_id,
        "hospital_name": hospital_name,
        "is_active": True,
        "is_verified": True,
        "created_at": now,
        "updated_at": now,
    }
    res = db.users.insert_one(user_doc)
    user_doc["_id"] = res.inserted_id
    return jsonify(
        {
            "message": f"{role.capitalize()} account created successfully.",
            "user": serialize_doc(user_doc, exclude_fields=["password_hash"]),
        }
    ), 201


def update_user(user_id):
    """Update user details, hospital assignment, or active status (Admin only)."""
    oid = to_object_id(user_id)
    if not oid:
        return jsonify({"error": "Invalid user ID."}), 400

    db = get_db()
    user = db.users.find_one({"_id": oid})
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updated_at": utc_now()}

    if "name" in data and data["name"].strip():
        updates["name"] = data["name"].strip()

    if "email" in data:
        email = data["email"].strip().lower()
        if not is_valid_email(email):
            return jsonify({"error": "Invalid email address."}), 400
        if db.users.find_one({"email": email, "_id": {"$ne": oid}}):
            return jsonify({"error": "Email already in use."}), 409
        updates["email"] = email

    if "phone" in data:
        phone = normalize_phone(data["phone"])
        if not is_valid_phone(phone):
            return jsonify({"error": "Invalid 10-digit mobile number."}), 400
        updates["phone"] = phone

    if "hospital_id" in data:
        hid = to_object_id(data.get("hospital_id"))
        if hid:
            hospital = db.hospitals.find_one({"_id": hid})
            if not hospital:
                return jsonify({"error": "Selected hospital not found."}), 404
            updates["hospital_id"] = hospital["_id"]
            updates["hospital_name"] = hospital["name"]
        else:
            updates["hospital_id"] = None
            updates["hospital_name"] = ""

    if "is_active" in data:
        updates["is_active"] = bool(data["is_active"])

    if data.get("password"):
        if len(data["password"]) < 6:
            return jsonify({"error": "Password must be at least 6 characters."}), 400
        updates["password_hash"] = generate_password_hash(data["password"])

    db.users.update_one({"_id": oid}, {"$set": updates})
    updated = db.users.find_one({"_id": oid})
    return jsonify(
        {
            "message": "User updated successfully.",
            "user": serialize_doc(updated, exclude_fields=["password_hash"]),
        }
    ), 200


def delete_user(user_id):
    """Delete a user account (Admin only)."""
    oid = to_object_id(user_id)
    if not oid:
        return jsonify({"error": "Invalid user ID."}), 400

    db = get_db()
    user = db.users.find_one({"_id": oid})
    if not user:
        return jsonify({"error": "User not found."}), 404

    db.users.delete_one({"_id": oid})
    return jsonify({"message": "User deleted successfully."}), 200
