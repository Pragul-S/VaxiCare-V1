"""
Authentication Controller

Handles parent registration, OTP & invitation verification, JWT login,
current user profile retrieval, profile updates, and password changes.
"""

from flask import jsonify, request
from flask_jwt_extended import create_access_token
from werkzeug.security import check_password_hash, generate_password_hash
from app.extensions import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.linking_service import (
    LINK_STATUS_VERIFICATION_REQUIRED,
    get_active_invitation,
    is_parent_verified,
    issue_account_otp,
    mask_email,
    mask_phone,
    verify_parent_and_link_children,
)
from app.utils.date_utils import utc_now
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import (
    is_valid_email,
    is_valid_phone,
    normalize_phone,
    validate_required_fields,
)

USER_EXCLUDE_FIELDS = [
    "password_hash",
    "verification_otp_hash",
    "verification_otp_expires_at",
]


def register_parent():
    """
    Register a new parent account.
    If valid invitation/OTP is provided, verify immediately and link children.
    Otherwise create the account as unverified and issue a 6-digit verification OTP.
    """
    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["name", "email", "phone", "password"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    name = data["name"].strip()
    email = data["email"].strip().lower()
    phone = normalize_phone(data["phone"])
    password = data["password"]
    otp = (data.get("otp") or "").strip()
    invitation_code = (data.get("invitation_code") or "").strip().upper()
    invitation_token = (data.get("invitation_token") or "").strip()

    if not is_valid_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if not is_valid_phone(phone):
        return jsonify({"error": "Please enter a valid 10-digit mobile number."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400

    db = get_db()
    if db.users.find_one({"email": email}):
        return jsonify({"error": "An account with this email already exists."}), 409

    now = utc_now()
    user_doc = {
        "name": name,
        "email": email,
        "phone": phone,
        "password_hash": generate_password_hash(password),
        "role": "parent",
        "hospital_id": None,
        "hospital_name": "",
        "address": (data.get("address") or "").strip(),
        "district": (data.get("district") or "").strip(),
        "state": (data.get("state") or "").strip(),
        "pin_code": (data.get("pin_code") or "").strip(),
        "is_active": True,
        "is_verified": False,
        "created_at": now,
        "updated_at": now,
    }
    res = db.users.insert_one(user_doc)
    user_doc["_id"] = res.inserted_id

    linked_children = []
    otp_delivery = None

    # If parent registered with an OTP (e.g. from hospital invitation), verify right away
    if otp:
        try:
            user_doc, linked_children = verify_parent_and_link_children(
                db,
                user_doc=user_doc,
                otp=otp,
                invitation_token=invitation_token,
                invitation_code=invitation_code,
            )
        except ValueError as err:
            # Roll back newly inserted unverified user so they can correct OTP cleanly
            db.users.delete_one({"_id": user_doc["_id"]})
            return jsonify({"error": str(err)}), 400
    else:
        # Mark any matching unlinked children as Verification Required (never auto-link unverified!)
        db.children.update_many(
            {
                "parent_id": None,
                "$or": [{"parent_email": email}, {"parent_phone": phone}],
            },
            {
                "$set": {
                    "link_status": LINK_STATUS_VERIFICATION_REQUIRED,
                    "updated_at": now,
                }
            },
        )
        otp_delivery = issue_account_otp(db, user_doc)

    verified = is_parent_verified(user_doc)
    token = create_access_token(
        identity=str(user_doc["_id"]),
        additional_claims={"role": user_doc["role"]},
    )
    response_body = {
        "message": (
            "Registration and verification successful."
            if verified
            else "Account created. Please verify your identity with the 6-digit OTP to link your child."
        ),
        "access_token": token,
        "requires_verification": not verified,
        "linked_children_count": len(linked_children),
        "user": serialize_doc(user_doc, exclude_fields=USER_EXCLUDE_FIELDS),
    }
    if otp_delivery:
        response_body["otp_delivery"] = otp_delivery

    return jsonify(response_body), 201


def login():
    """Authenticate user with email and password and issue a JWT token."""
    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["email", "password"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    email = data["email"].strip().lower()
    password = data["password"]

    db = get_db()
    user = db.users.find_one({"email": email})
    if not user or not check_password_hash(user.get("password_hash", ""), password):
        return jsonify({"error": "Invalid email or password."}), 401

    if not user.get("is_active", True):
        return jsonify({"error": "Your account is inactive. Please contact administrator."}), 403

    verified = True
    if user.get("role") == "parent":
        verified = is_parent_verified(user)

    token = create_access_token(
        identity=str(user["_id"]),
        additional_claims={"role": user["role"]},
    )
    return jsonify(
        {
            "message": "Login successful.",
            "access_token": token,
            "requires_verification": not verified,
            "user": serialize_doc(user, exclude_fields=USER_EXCLUDE_FIELDS),
        }
    ), 200


def get_invitation_details():
    """Publicly look up non-sensitive invitation summary by token or invitation_code."""
    token = (request.args.get("token") or "").strip()
    code = (request.args.get("code") or "").strip()

    db = get_db()
    inv, err = get_active_invitation(db, token=token or None, code=code or None)
    if err:
        return jsonify({"error": err}), 404

    parent_email = inv.get("parent_email", "")
    parent_phone = inv.get("parent_phone", "")
    existing_parent = None
    clauses = []
    if parent_email:
        clauses.append({"email": parent_email})
    if parent_phone:
        clauses.append({"phone": parent_phone})
    if clauses:
        existing_parent = db.users.find_one({"role": "parent", "$or": clauses})

    return jsonify(
        {
            "invitation": {
                "child_name": inv.get("child_name", ""),
                "child_code": inv.get("child_code", ""),
                "hospital_name": inv.get("hospital_name", ""),
                "parent_name": inv.get("parent_name", ""),
                "parent_email": parent_email,
                "parent_phone": parent_phone,
                "masked_email": mask_email(parent_email),
                "masked_phone": mask_phone(parent_phone),
                "invitation_code": inv.get("invitation_code", ""),
                "purpose": inv.get("purpose", "register_and_link"),
                "expires_at": inv["expires_at"].isoformat() if inv.get("expires_at") else None,
                "existing_account": bool(existing_parent),
                "existing_verified": is_parent_verified(existing_parent) if existing_parent else False,
            }
        }
    ), 200


def request_parent_otp():
    """Generate and deliver a fresh 6-digit OTP to a parent account."""
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    phone = normalize_phone(data.get("phone"))

    db = get_db()
    user = None
    if email:
        user = db.users.find_one({"email": email, "role": "parent"})
    elif phone:
        user = db.users.find_one({"phone": phone, "role": "parent"})

    if not user:
        return jsonify({"error": "No parent account found for the provided email or mobile number."}), 404

    otp_delivery = issue_account_otp(db, user)
    return jsonify(
        {
            "message": "A 6-digit verification OTP has been generated.",
            "otp_delivery": otp_delivery,
        }
    ), 200


def verify_parent_otp():
    """Verify parent identity via OTP (and optional invitation token/code) and link children."""
    data = request.get_json(silent=True) or {}
    otp = (data.get("otp") or "").strip()
    invitation_token = (data.get("invitation_token") or "").strip()
    invitation_code = (data.get("invitation_code") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = normalize_phone(data.get("phone"))

    if not otp:
        return jsonify({"error": "Verification OTP is required."}), 400

    db = get_db()
    user = None
    if email:
        user = db.users.find_one({"email": email, "role": "parent"})
    elif phone:
        user = db.users.find_one({"phone": phone, "role": "parent"})

    if not user:
        return jsonify({"error": "Parent account not found."}), 404

    try:
        updated_user, linked_children = verify_parent_and_link_children(
            db,
            user_doc=user,
            otp=otp,
            invitation_token=invitation_token,
            invitation_code=invitation_code,
        )
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    token = create_access_token(
        identity=str(updated_user["_id"]),
        additional_claims={"role": updated_user["role"]},
    )
    return jsonify(
        {
            "message": (
                f"Identity verified! {len(linked_children)} child record(s) linked to your account."
                if linked_children
                else "Identity verified successfully."
            ),
            "access_token": token,
            "user": serialize_doc(updated_user, exclude_fields=USER_EXCLUDE_FIELDS),
            "linked_children_count": len(linked_children),
            "linked_children": serialize_list(linked_children),
        }
    ), 200


def accept_parent_invitation():
    """Allow an authenticated verified parent to verify OTP and link an invited child."""
    user = get_current_user()
    if not user or user.get("role") != "parent":
        return jsonify({"error": "Parent authentication required."}), 403

    data = request.get_json(silent=True) or {}
    otp = (data.get("otp") or "").strip()
    invitation_token = (data.get("invitation_token") or "").strip()
    invitation_code = (data.get("invitation_code") or "").strip()

    if not otp or (not invitation_token and not invitation_code):
        return jsonify({"error": "Invitation code/token and OTP are required."}), 400

    db = get_db()
    try:
        updated_user, linked_children = verify_parent_and_link_children(
            db,
            user_doc=user,
            otp=otp,
            invitation_token=invitation_token,
            invitation_code=invitation_code,
        )
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    return jsonify(
        {
            "message": f"Verification complete. {len(linked_children)} child record(s) linked.",
            "user": serialize_doc(updated_user, exclude_fields=USER_EXCLUDE_FIELDS),
            "linked_children_count": len(linked_children),
            "linked_children": serialize_list(linked_children),
        }
    ), 200


def get_profile():
    """Return the currently authenticated user's profile."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"user": serialize_doc(user, exclude_fields=USER_EXCLUDE_FIELDS)}), 200


def update_profile():
    """Update the authenticated user's name, email, phone, and optional address."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["name", "email", "phone"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    name = data["name"].strip()
    email = data["email"].strip().lower()
    phone = normalize_phone(data["phone"])

    if not is_valid_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if not is_valid_phone(phone):
        return jsonify({"error": "Please enter a valid 10-digit mobile number."}), 400

    db = get_db()
    existing = db.users.find_one({"email": email, "_id": {"$ne": user["_id"]}})
    if existing:
        return jsonify({"error": "Email is already in use by another account."}), 409

    update_fields = {
        "name": name,
        "email": email,
        "phone": phone,
        "updated_at": utc_now(),
    }
    for optional_key in ["address", "district", "state", "pin_code"]:
        if optional_key in data:
            update_fields[optional_key] = str(data.get(optional_key) or "").strip()

    db.users.update_one({"_id": user["_id"]}, {"$set": update_fields})
    updated_user = db.users.find_one({"_id": user["_id"]})
    return jsonify(
        {
            "message": "Profile updated successfully.",
            "user": serialize_doc(updated_user, exclude_fields=USER_EXCLUDE_FIELDS),
        }
    ), 200


def change_password():
    """Change password after verifying the current password."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    ok, missing = validate_required_fields(data, ["current_password", "new_password"])
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    if not check_password_hash(user.get("password_hash", ""), data["current_password"]):
        return jsonify({"error": "Current password is incorrect."}), 400

    if len(data["new_password"]) < 6:
        return jsonify({"error": "New password must be at least 6 characters long."}), 400

    db = get_db()
    db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": generate_password_hash(data["new_password"]),
                "updated_at": utc_now(),
            }
        },
    )
    return jsonify({"message": "Password changed successfully."}), 200
