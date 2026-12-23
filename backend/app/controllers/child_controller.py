"""
Child Management Controller

Handles child registration (including optional file uploads, automatic
vaccination schedule generation, and secure parent-child linking/invitations),
child listing with search/filter/sort/pagination, child detail view, editing, and deletion.
"""

from datetime import datetime
from flask import current_app, jsonify, request
from app.extensions import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.linking_service import (
    LINK_STATUS_LINKED,
    LINK_STATUS_PENDING,
    LINK_STATUS_VERIFICATION_REQUIRED,
    create_or_refresh_invitation,
    find_parent_account,
    is_parent_verified,
    link_child_to_verified_parent,
    mask_email,
    mask_phone,
)
from app.services.schedule_service import (
    generate_child_vaccination_schedule,
    sync_vaccination_statuses,
)
from app.utils.date_utils import utc_now
from app.utils.file_utils import save_uploaded_file
from app.utils.serializers import serialize_doc, serialize_list
from app.utils.validators import (
    is_valid_dob,
    is_valid_email,
    is_valid_phone,
    is_valid_pin_code,
    normalize_phone,
    to_object_id,
    validate_required_fields,
)


def _generate_unique_child_id(db):
    """Generate a unique human-readable child ID like VAX-2026-0001."""
    year = datetime.now().year
    prefix = f"VAX-{year}-"
    latest = db.children.find_one(
        {"child_id": {"$regex": f"^{prefix}"}},
        sort=[("child_id", -1)],
    )
    next_num = 1
    if latest and latest.get("child_id"):
        try:
            next_num = int(latest["child_id"].split("-")[-1]) + 1
        except ValueError:
            next_num = db.children.count_documents({}) + 1
    return f"{prefix}{next_num:04d}"


def _resolve_link_status(child_doc):
    """Compute effective link status for child documents."""
    if child_doc.get("parent_id"):
        return LINK_STATUS_LINKED
    existing = child_doc.get("link_status")
    if existing in {
        LINK_STATUS_LINKED,
        LINK_STATUS_PENDING,
        LINK_STATUS_VERIFICATION_REQUIRED,
    }:
        return existing
    return LINK_STATUS_PENDING


def _attach_vaccination_summary(db, child_docs, include_invitation=False):
    """
    Compute each child's next upcoming/due vaccination, overall vaccination status,
    and parent-linking status (+ optional active invitation metadata).
    """
    if not child_docs:
        return []

    child_oids = [c["_id"] for c in child_docs]
    all_vacs = list(
        db.vaccinations.find({"child_id": {"$in": child_oids}}).sort("due_date", 1)
    )
    vacs_by_child = {}
    for v in all_vacs:
        vacs_by_child.setdefault(str(v["child_id"]), []).append(v)

    inv_by_child = {}
    if include_invitation:
        pending_invs = list(
            db.parent_invitations.find(
                {"child_id": {"$in": child_oids}, "status": "Pending"}
            ).sort("created_at", -1)
        )
        for inv in pending_invs:
            key = str(inv["child_id"])
            if key not in inv_by_child:
                inv_by_child[key] = {
                    "id": str(inv["_id"]),
                    "invitation_code": inv.get("invitation_code", ""),
                    "purpose": inv.get("purpose", ""),
                    "status": inv.get("status", "Pending"),
                    "expires_at": inv["expires_at"].isoformat()
                    if inv.get("expires_at")
                    else None,
                }

    enriched = []
    for c in child_docs:
        item = serialize_doc(c)
        vacs = vacs_by_child.get(str(c["_id"]), [])

        completed_count = sum(1 for v in vacs if v.get("status") == "Completed")
        overdue_list = [v for v in vacs if v.get("status") == "Overdue"]
        due_today_list = [v for v in vacs if v.get("status") == "Due Today"]
        upcoming_list = [v for v in vacs if v.get("status") == "Upcoming"]

        if overdue_list:
            overall_status = "Overdue"
        elif due_today_list:
            overall_status = "Due Today"
        elif upcoming_list:
            overall_status = "Upcoming"
        elif vacs and completed_count == len(vacs):
            overall_status = "Completed"
        else:
            overall_status = "Upcoming"

        pending = due_today_list + upcoming_list + overdue_list
        pending.sort(key=lambda x: x.get("due_date", ""))
        next_vac = None
        if pending:
            nv = pending[0]
            next_vac = {
                "id": str(nv["_id"]),
                "vaccine_name": nv.get("vaccine_name"),
                "dose_label": nv.get("dose_label"),
                "due_date": nv.get("due_date"),
                "status": nv.get("status"),
            }

        item["vaccination_status"] = overall_status
        item["next_vaccination"] = next_vac
        item["completed_doses"] = completed_count
        item["total_doses"] = len(vacs)
        item["link_status"] = _resolve_link_status(c)
        if include_invitation:
            item["active_invitation"] = inv_by_child.get(str(c["_id"]))
        enriched.append(item)

    return enriched


def check_parent_account():
    """
    Check if a parent account already exists for the provided email/mobile
    and whether it is verified (Staff / Admin only).
    """
    data = request.get_json(silent=True) or {}
    parent_email = (data.get("parent_email") or "").strip().lower()
    parent_phone = normalize_phone(data.get("parent_phone"))

    if not parent_email and not parent_phone:
        return jsonify({"status": "not_found", "parent": None, "exact_both_match": False}), 200

    db = get_db()
    parent_user, exact_both = find_parent_account(db, parent_email, parent_phone)
    if not parent_user:
        return jsonify(
            {
                "status": "not_found",
                "exact_both_match": False,
                "parent": None,
                "message": "No parent account found. A secure time-limited invitation will be generated.",
            }
        ), 200

    verified = is_parent_verified(parent_user)
    return jsonify(
        {
            "status": "verified" if verified else "unverified",
            "exact_both_match": exact_both,
            "parent": {
                "id": str(parent_user["_id"]),
                "name": parent_user.get("name", ""),
                "masked_email": mask_email(parent_user.get("email", "")),
                "masked_phone": mask_phone(parent_user.get("phone", "")),
                "is_verified": verified,
            },
            "message": (
                "Verified parent account found. Child can be linked securely."
                if verified and exact_both
                else "Verified parent found, but contact details partially differ. Verification OTP will be required."
                if verified
                else "Parent account exists but is unverified. Linking is blocked until parent verifies identity."
            ),
        }
    ), 200


def register_child():
    """Register a child, generate their schedule, and handle secure parent linking or invitation."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    if request.content_type and "multipart/form-data" in request.content_type:
        data = request.form.to_dict()
        files = request.files
    else:
        data = request.get_json(silent=True) or {}
        files = {}

    required_fields = [
        "child_name",
        "date_of_birth",
        "gender",
        "parent_name",
        "father_name",
        "mother_name",
        "parent_phone",
        "parent_email",
        "address",
        "district",
        "state",
        "pin_code",
        "hospital_name",
        "doctor_name",
        "nurse_name",
    ]
    ok, missing = validate_required_fields(data, required_fields)
    if not ok:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    dob_ok, dob_err = is_valid_dob(data["date_of_birth"])
    if not dob_ok:
        return jsonify({"error": dob_err}), 400

    parent_email = data["parent_email"].strip().lower()
    if not is_valid_email(parent_email):
        return jsonify({"error": "Please enter a valid parent email address."}), 400

    parent_phone = normalize_phone(data["parent_phone"])
    if not is_valid_phone(parent_phone):
        return jsonify({"error": "Please enter a valid 10-digit mobile number."}), 400

    if not is_valid_pin_code(data["pin_code"]):
        return jsonify({"error": "Please enter a valid 6-digit PIN code."}), 400

    birth_weight = data.get("birth_weight")
    if birth_weight not in (None, ""):
        try:
            bw = float(birth_weight)
            if bw <= 0 or bw > 15:
                return jsonify({"error": "Birth weight must be between 0.1 and 15 kg."}), 400
            birth_weight = bw
        except (ValueError, TypeError):
            return jsonify({"error": "Birth weight must be a valid number."}), 400
    else:
        birth_weight = None

    upload_folder = current_app.config["UPLOAD_FOLDER"]
    child_photo_path = None
    birth_cert_path = None
    try:
        if "child_photo" in files and files["child_photo"].filename:
            child_photo_path = save_uploaded_file(
                files["child_photo"],
                upload_folder,
                "photos",
                current_app.config["ALLOWED_IMAGE_EXTENSIONS"],
            )
        if "birth_certificate" in files and files["birth_certificate"].filename:
            birth_cert_path = save_uploaded_file(
                files["birth_certificate"],
                upload_folder,
                "certificates",
                current_app.config["ALLOWED_DOC_EXTENSIONS"],
            )
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    db = get_db()

    # Resolve hospital reference
    hospital_id = to_object_id(data.get("hospital_id"))
    hospital_name = data["hospital_name"].strip()
    if hospital_id:
        hosp = db.hospitals.find_one({"_id": hospital_id})
        if hosp:
            hospital_name = hosp["name"]
    else:
        hosp = db.hospitals.find_one({"name": {"$regex": f"^{hospital_name}$", "$options": "i"}})
        if hosp:
            hospital_id = hosp["_id"]
            hospital_name = hosp["name"]
        elif user.get("hospital_id"):
            hospital_id = user["hospital_id"]

    # Determine secure parent linking status
    parent_user, exact_both_match = find_parent_account(db, parent_email, parent_phone)
    require_verification = str(data.get("require_verification", "")).lower() in {
        "true",
        "1",
        "yes",
    }

    now = utc_now()
    child_doc = {
        "child_id": _generate_unique_child_id(db),
        "child_name": data["child_name"].strip(),
        "date_of_birth": data["date_of_birth"].strip(),
        "gender": data["gender"].strip(),
        "blood_group": (data.get("blood_group") or "").strip(),
        "birth_weight": birth_weight,
        "child_photo": child_photo_path,
        "birth_certificate": birth_cert_path,
        "parent_id": None,
        "link_status": LINK_STATUS_PENDING,
        "linked_at": None,
        "parent_name": data["parent_name"].strip(),
        "father_name": data["father_name"].strip(),
        "mother_name": data["mother_name"].strip(),
        "parent_phone": parent_phone,
        "parent_email": parent_email,
        "address": data["address"].strip(),
        "district": data["district"].strip(),
        "state": data["state"].strip(),
        "pin_code": str(data["pin_code"]).strip(),
        "hospital_id": hospital_id,
        "hospital_name": hospital_name,
        "doctor_name": data["doctor_name"].strip(),
        "nurse_name": data["nurse_name"].strip(),
        "medical_notes": (data.get("medical_notes") or "").strip(),
        "registered_by": user["_id"],
        "created_at": now,
        "updated_at": now,
    }

    res = db.children.insert_one(child_doc)
    child_doc["_id"] = res.inserted_id

    generated_count = generate_child_vaccination_schedule(db, child_doc)

    invitation = None
    if parent_user and is_parent_verified(parent_user):
        if exact_both_match and not require_verification:
            link_child_to_verified_parent(db, child_doc, parent_user)
            child_doc = db.children.find_one({"_id": child_doc["_id"]})
        else:
            db.children.update_one(
                {"_id": child_doc["_id"]},
                {"$set": {"link_status": LINK_STATUS_VERIFICATION_REQUIRED}},
            )
            child_doc["link_status"] = LINK_STATUS_VERIFICATION_REQUIRED
            invitation = create_or_refresh_invitation(
                db,
                child_doc,
                purpose="link_existing",
                created_by_id=user["_id"],
                target_parent=parent_user,
            )
    elif parent_user and not is_parent_verified(parent_user):
        # Never link to an unverified parent account
        db.children.update_one(
            {"_id": child_doc["_id"]},
            {"$set": {"link_status": LINK_STATUS_VERIFICATION_REQUIRED}},
        )
        child_doc["link_status"] = LINK_STATUS_VERIFICATION_REQUIRED
        invitation = create_or_refresh_invitation(
            db,
            child_doc,
            purpose="verify_and_link",
            created_by_id=user["_id"],
            target_parent=parent_user,
        )
    else:
        invitation = create_or_refresh_invitation(
            db,
            child_doc,
            purpose="register_and_link",
            created_by_id=user["_id"],
        )

    enriched = _attach_vaccination_summary(db, [child_doc], include_invitation=True)[0]
    link_status = enriched["link_status"]

    if link_status == LINK_STATUS_LINKED:
        msg = f"Child registered and linked to verified parent account. {generated_count} vaccination doses scheduled."
    elif link_status == LINK_STATUS_VERIFICATION_REQUIRED:
        msg = f"Child registered. Parent verification is required before linking. {generated_count} doses scheduled."
    else:
        msg = f"Child registered. A secure parent invitation was generated. {generated_count} doses scheduled."

    return jsonify(
        {
            "message": msg,
            "child": enriched,
            "scheduled_doses": generated_count,
            "link_status": link_status,
            "invitation": invitation,
        }
    ), 201


def list_children():
    """
    List children with search, status filter, DOB sorting, and pagination.
    Verified parents only see children linked to their account; unverified parents see none.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    db = get_db()
    sync_vaccination_statuses(db)

    search = (request.args.get("search") or "").strip()
    status_filter = (request.args.get("status") or "").strip()
    link_filter = (request.args.get("link_status") or "").strip()
    sort_order = request.args.get("sort", "desc").lower()
    page = max(int(request.args.get("page", 1)), 1)
    limit = min(max(int(request.args.get("limit", 10)), 1), 100)

    is_staff_or_admin = user.get("role") in {"staff", "admin"}

    if user.get("role") == "parent" and not is_parent_verified(user):
        return jsonify(
            {
                "children": [],
                "pagination": {"total": 0, "page": 1, "limit": limit, "total_pages": 1},
            }
        ), 200

    query = {}
    if user.get("role") == "parent":
        query["parent_id"] = user["_id"]

    if search:
        query["$or"] = [
            {"child_name": {"$regex": search, "$options": "i"}},
            {"child_id": {"$regex": search, "$options": "i"}},
            {"parent_name": {"$regex": search, "$options": "i"}},
        ]

    sort_dir = 1 if sort_order == "asc" else -1
    raw_children = list(db.children.find(query).sort("date_of_birth", sort_dir))
    enriched = _attach_vaccination_summary(
        db, raw_children, include_invitation=is_staff_or_admin
    )

    if status_filter and status_filter.lower() != "all":
        enriched = [
            c for c in enriched if c["vaccination_status"].lower() == status_filter.lower()
        ]

    if link_filter and link_filter.lower() != "all":
        enriched = [
            c for c in enriched if c["link_status"].lower() == link_filter.lower()
        ]

    total = len(enriched)
    start = (page - 1) * limit
    paginated = enriched[start : start + limit]

    return jsonify(
        {
            "children": paginated,
            "pagination": {
                "total": total,
                "page": page,
                "limit": limit,
                "total_pages": max((total + limit - 1) // limit, 1),
            },
        }
    ), 200


def get_child(child_id):
    """Get full details and vaccination schedule for a single child."""
    user = get_current_user()
    oid = to_object_id(child_id)
    if not oid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": oid})
    if not child:
        return jsonify({"error": "Child record not found."}), 404

    if user.get("role") == "parent":
        if not is_parent_verified(user) or not child.get("parent_id") or child.get("parent_id") != user["_id"]:
            return jsonify({"error": "Access denied. You can only view your own verified linked child."}), 403

    sync_vaccination_statuses(db, child_oid=oid)
    is_staff_or_admin = user.get("role") in {"staff", "admin"}
    enriched = _attach_vaccination_summary(
        db, [child], include_invitation=is_staff_or_admin
    )[0]
    vaccinations = list(db.vaccinations.find({"child_id": oid}).sort("due_date", 1))
    hospital = None
    if child.get("hospital_id"):
        hospital = serialize_doc(db.hospitals.find_one({"_id": child["hospital_id"]}))

    return jsonify(
        {
            "child": enriched,
            "vaccinations": serialize_list(vaccinations),
            "hospital": hospital,
        }
    ), 200


def resend_child_invitation(child_id):
    """Generate and resend a fresh time-limited invitation for an unlinked child (Staff / Admin)."""
    user = get_current_user()
    oid = to_object_id(child_id)
    if not oid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": oid})
    if not child:
        return jsonify({"error": "Child record not found."}), 404

    if child.get("parent_id"):
        return jsonify({"error": "This child is already linked to a verified parent account."}), 400

    parent_user, _ = find_parent_account(
        db, child.get("parent_email", ""), child.get("parent_phone", "")
    )
    if parent_user and is_parent_verified(parent_user):
        purpose = "link_existing"
        next_status = LINK_STATUS_VERIFICATION_REQUIRED
    elif parent_user:
        purpose = "verify_and_link"
        next_status = LINK_STATUS_VERIFICATION_REQUIRED
    else:
        purpose = "register_and_link"
        next_status = LINK_STATUS_PENDING

    db.children.update_one(
        {"_id": oid},
        {"$set": {"link_status": next_status, "updated_at": utc_now()}},
    )
    child["link_status"] = next_status

    invitation = create_or_refresh_invitation(
        db,
        child,
        purpose=purpose,
        created_by_id=user["_id"],
        target_parent=parent_user,
    )

    return jsonify(
        {
            "message": "A new parent invitation has been generated and sent.",
            "link_status": next_status,
            "invitation": invitation,
        }
    ), 200


def link_verified_parent(child_id):
    """
    Allow hospital staff/admin to link an unlinked child to a verified parent account.
    Strictly blocks linking to unverified parent accounts or duplicate linking.
    """
    oid = to_object_id(child_id)
    if not oid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": oid})
    if not child:
        return jsonify({"error": "Child record not found."}), 404

    if child.get("parent_id"):
        return jsonify({"error": "This child is already linked to a parent account."}), 409

    data = request.get_json(silent=True) or {}
    parent_oid = to_object_id(data.get("parent_id"))
    if parent_oid:
        parent_user = db.users.find_one({"_id": parent_oid, "role": "parent"})
    else:
        target_email = (data.get("parent_email") or child.get("parent_email") or "").strip().lower()
        target_phone = normalize_phone(data.get("parent_phone") or child.get("parent_phone"))
        parent_user, _ = find_parent_account(db, target_email, target_phone)

    if not parent_user:
        return jsonify({"error": "No matching parent account found. Please send an invitation instead."}), 404

    if not is_parent_verified(parent_user):
        return jsonify(
            {
                "error": "Cannot link child to an unverified parent account. The parent must verify their identity with OTP first."
            }
        ), 400

    try:
        link_child_to_verified_parent(db, child, parent_user)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    updated = db.children.find_one({"_id": oid})
    return jsonify(
        {
            "message": f"Child securely linked to verified parent {parent_user.get('name')}.",
            "child": _attach_vaccination_summary(db, [updated], include_invitation=True)[0],
        }
    ), 200


def update_child(child_id):
    """Update child and parent contact details (Staff/Admin)."""
    oid = to_object_id(child_id)
    if not oid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": oid})
    if not child:
        return jsonify({"error": "Child record not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updated_at": utc_now()}

    text_fields = [
        "child_name",
        "gender",
        "blood_group",
        "parent_name",
        "father_name",
        "mother_name",
        "address",
        "district",
        "state",
        "hospital_name",
        "doctor_name",
        "nurse_name",
        "medical_notes",
    ]
    for field in text_fields:
        if field in data and data[field] is not None:
            updates[field] = str(data[field]).strip()

    if "parent_email" in data:
        email = data["parent_email"].strip().lower()
        if not is_valid_email(email):
            return jsonify({"error": "Invalid email address."}), 400
        updates["parent_email"] = email

    if "parent_phone" in data:
        phone = normalize_phone(data["parent_phone"])
        if not is_valid_phone(phone):
            return jsonify({"error": "Invalid 10-digit mobile number."}), 400
        updates["parent_phone"] = phone

    if "pin_code" in data:
        if not is_valid_pin_code(data["pin_code"]):
            return jsonify({"error": "Invalid 6-digit PIN code."}), 400
        updates["pin_code"] = str(data["pin_code"]).strip()

    if "birth_weight" in data and data["birth_weight"] not in (None, ""):
        try:
            updates["birth_weight"] = float(data["birth_weight"])
        except (ValueError, TypeError):
            return jsonify({"error": "Birth weight must be a number."}), 400

    # Safely update linking only if unlinked and target parent is verified
    if not child.get("parent_id") and ("parent_email" in updates or "parent_phone" in updates):
        target_email = updates.get("parent_email", child.get("parent_email"))
        target_phone = updates.get("parent_phone", child.get("parent_phone"))
        parent_user, exact_both = find_parent_account(db, target_email, target_phone)
        if parent_user and is_parent_verified(parent_user) and exact_both:
            updates["parent_id"] = parent_user["_id"]
            updates["link_status"] = LINK_STATUS_LINKED
            updates["linked_at"] = utc_now()
        elif parent_user:
            updates["link_status"] = LINK_STATUS_VERIFICATION_REQUIRED
        else:
            updates["link_status"] = LINK_STATUS_PENDING

    db.children.update_one({"_id": oid}, {"$set": updates})
    if "child_name" in updates or "parent_id" in updates:
        vac_sync = {"updated_at": utc_now()}
        if "child_name" in updates:
            vac_sync["child_name"] = updates["child_name"]
        if "parent_id" in updates:
            vac_sync["parent_id"] = updates["parent_id"]
        db.vaccinations.update_many({"child_id": oid}, {"$set": vac_sync})

    updated_child = db.children.find_one({"_id": oid})
    return jsonify(
        {
            "message": "Child record updated successfully.",
            "child": _attach_vaccination_summary(db, [updated_child], include_invitation=True)[0],
        }
    ), 200


def delete_child(child_id):
    """Delete a child and their associated vaccinations, appointments, invitations, and notifications."""
    oid = to_object_id(child_id)
    if not oid:
        return jsonify({"error": "Invalid child ID."}), 400

    db = get_db()
    child = db.children.find_one({"_id": oid})
    if not child:
        return jsonify({"error": "Child record not found."}), 404

    db.vaccinations.delete_many({"child_id": oid})
    db.appointments.delete_many({"child_id": oid})
    db.notifications.delete_many({"child_id": oid})
    db.parent_invitations.delete_many({"child_id": oid})
    db.children.delete_one({"_id": oid})

    return jsonify({"message": "Child record and related schedules deleted."}), 200
