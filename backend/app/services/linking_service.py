"""
Parent-Child Account Linking & Verification Service

Manages secure, verified parent-child linking, time-limited parent invitations,
and 6-digit OTP identity verification while preventing unauthorized or unverified links.
"""

from datetime import timedelta, timezone
import os
import secrets
from werkzeug.security import check_password_hash, generate_password_hash
from app.services.email_service import is_mail_configured, send_email
from app.utils.date_utils import utc_now
from app.utils.validators import normalize_phone

LINK_STATUS_LINKED = "Linked"
LINK_STATUS_PENDING = "Pending"
LINK_STATUS_VERIFICATION_REQUIRED = "Verification Required"

INVITATION_EXPIRY_HOURS = 48
OTP_EXPIRY_MINUTES = 15


def _as_utc(dt):
    """Ensure datetimes read from MongoDB (naive UTC) compare safely with utc_now()."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def generate_invitation_code():
    """Generate a readable 6-character invitation code prefixed with VAX-."""
    return f"VAX-{secrets.token_hex(3).upper()}"


def generate_invitation_token():
    """Generate a cryptographically secure URL-safe invitation token."""
    return secrets.token_urlsafe(24)


def generate_otp():
    """Generate a cryptographically random 6-digit numeric OTP."""
    return f"{secrets.randbelow(900000) + 100000}"


def mask_email(email):
    """Mask email address for safe public display."""
    if not email or "@" not in email:
        return ""
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + "*" * min(len(local) - 2, 5)
    return f"{masked_local}@{domain}"


def mask_phone(phone):
    """Mask phone number keeping last 4 digits visible."""
    cleaned = normalize_phone(phone)
    if len(cleaned) < 4:
        return ""
    return "*" * (len(cleaned) - 4) + cleaned[-4:]


def _frontend_base_url():
    """Resolve frontend URL from environment/CORS settings for invitation links."""
    explicit = (os.getenv("FRONTEND_URL") or "").strip().rstrip("/")
    if explicit:
        return explicit
    cors_origins = (os.getenv("CORS_ORIGINS") or "http://localhost:5173").split(",")
    return cors_origins[0].strip().rstrip("/") or "http://localhost:5173"


def find_parent_account(db, email="", phone=""):
    """
    Look up an existing parent account by email or normalized phone.
    Returns (parent_doc, exact_both_match).
    """
    norm_email = (email or "").strip().lower()
    norm_phone = normalize_phone(phone)
    clauses = []
    if norm_email:
        clauses.append({"email": norm_email})
    if norm_phone:
        clauses.append({"phone": norm_phone})
    if not clauses:
        return None, False

    # Prefer verified account if multiple records ever exist
    candidates = list(db.users.find({"role": "parent", "$or": clauses}))
    if not candidates:
        return None, False

    candidates.sort(key=lambda u: (bool(u.get("is_verified", True)), u.get("created_at") or utc_now()), reverse=True)
    parent = candidates[0]
    exact_both = (
        bool(norm_email and (parent.get("email") or "").lower() == norm_email)
        and bool(norm_phone and normalize_phone(parent.get("phone")) == norm_phone)
    )
    return parent, exact_both


def is_parent_verified(parent_doc):
    """Return True only if the parent user document is verified."""
    if not parent_doc or parent_doc.get("role") != "parent":
        return False
    # Seeded or admin-created legacy users without the field default to True
    return bool(parent_doc.get("is_verified", True))


def link_child_to_verified_parent(db, child_doc, parent_doc):
    """
    Securely link a child (and all of their vaccination/appointment records)
    to a verified parent account. Refuses unverified accounts and duplicate links.
    """
    if not parent_doc or parent_doc.get("role") != "parent":
        raise ValueError("Target account is not a valid parent account.")

    if not is_parent_verified(parent_doc):
        raise ValueError(
            "Cannot link a child to an unverified parent account. Parent must verify their identity first."
        )

    existing_parent_id = child_doc.get("parent_id")
    if existing_parent_id and existing_parent_id != parent_doc["_id"]:
        raise ValueError("This child is already linked to another parent account.")

    now = utc_now()
    if existing_parent_id == parent_doc["_id"] and child_doc.get("link_status") == LINK_STATUS_LINKED:
        return False

    db.children.update_one(
        {"_id": child_doc["_id"]},
        {
            "$set": {
                "parent_id": parent_doc["_id"],
                "link_status": LINK_STATUS_LINKED,
                "linked_at": now,
                "updated_at": now,
            }
        },
    )
    db.vaccinations.update_many(
        {"child_id": child_doc["_id"]},
        {"$set": {"parent_id": parent_doc["_id"], "updated_at": now}},
    )
    db.appointments.update_many(
        {"child_id": child_doc["_id"], "parent_id": None},
        {"$set": {"parent_id": parent_doc["_id"], "updated_at": now}},
    )
    db.parent_invitations.update_many(
        {"child_id": child_doc["_id"], "status": "Pending"},
        {
            "$set": {
                "status": "Accepted",
                "accepted_by": parent_doc["_id"],
                "accepted_at": now,
                "updated_at": now,
            }
        },
    )

    # Notify parent of confirmed link
    db.notifications.insert_one(
        {
            "recipient_id": parent_doc["_id"],
            "recipient_role": "parent",
            "child_id": child_doc["_id"],
            "child_name": child_doc.get("child_name", ""),
            "type": "account_linked",
            "title": "Child Profile Linked",
            "message": (
                f"{child_doc.get('child_name')} ({child_doc.get('child_id')}) has been securely "
                f"linked to your VaxiCare parent account."
            ),
            "is_read": False,
            "created_at": now,
        }
    )
    return True


def create_or_refresh_invitation(
    db,
    child_doc,
    purpose="register_and_link",
    created_by_id=None,
    target_parent=None,
):
    """
    Create a time-limited parent invitation with a unique invitation code, token,
    and 6-digit OTP. Supersedes any prior pending invitations for the child.
    """
    now = utc_now()
    expires_at = now + timedelta(hours=INVITATION_EXPIRY_HOURS)

    # Prevent duplicate active invitations for the same child
    db.parent_invitations.update_many(
        {"child_id": child_doc["_id"], "status": "Pending"},
        {"$set": {"status": "Superseded", "updated_at": now}},
    )

    code = generate_invitation_code()
    token = generate_invitation_token()
    otp = generate_otp()

    invitation_doc = {
        "child_id": child_doc["_id"],
        "child_code": child_doc.get("child_id", ""),
        "child_name": child_doc.get("child_name", ""),
        "hospital_id": child_doc.get("hospital_id"),
        "hospital_name": child_doc.get("hospital_name", ""),
        "parent_name": child_doc.get("parent_name", ""),
        "parent_email": (child_doc.get("parent_email") or "").strip().lower(),
        "parent_phone": normalize_phone(child_doc.get("parent_phone")),
        "target_parent_id": target_parent["_id"] if target_parent else None,
        "purpose": purpose,  # "register_and_link" | "verify_and_link" | "link_existing"
        "invitation_code": code,
        "invitation_token": token,
        "otp_hash": generate_password_hash(otp),
        "expires_at": expires_at,
        "status": "Pending",
        "created_by": created_by_id,
        "created_at": now,
        "updated_at": now,
    }
    res = db.parent_invitations.insert_one(invitation_doc)
    invitation_doc["_id"] = res.inserted_id

    invitation_link = f"{_frontend_base_url()}/verify-invitation?token={token}"
    recipient_email = invitation_doc["parent_email"]

    email_subject = f"VaxiCare Parent Invitation for {child_doc.get('child_name')}"
    email_body = (
        f"Hello {child_doc.get('parent_name') or 'Parent'},\n\n"
        f"{child_doc.get('child_name')} ({child_doc.get('child_id')}) has been registered at "
        f"{child_doc.get('hospital_name') or 'your hospital'} on VaxiCare.\n\n"
        f"Use the secure details below within {INVITATION_EXPIRY_HOURS} hours to verify your "
        f"identity and link your child's immunization schedule:\n"
        f"- Invitation Code: {code}\n"
        f"- Verification OTP: {otp}\n"
        f"- Verification Link: {invitation_link}\n\n"
        f"Thank you,\nVaxiCare Immunization Team"
    )
    email_sent, email_note = send_email(recipient_email, email_subject, email_body)

    if target_parent:
        db.notifications.insert_one(
            {
                "recipient_id": target_parent["_id"],
                "recipient_role": "parent",
                "child_id": child_doc["_id"],
                "child_name": child_doc.get("child_name", ""),
                "type": "verification_required",
                "title": "Parent Verification Required to Link Child",
                "message": (
                    f"Verify your account to link {child_doc.get('child_name')} ({child_doc.get('child_id')}). "
                    f"Invitation Code: {code}."
                ),
                "is_read": False,
                "created_at": now,
            }
        )

    summary = {
        "id": str(invitation_doc["_id"]),
        "child_id": str(child_doc["_id"]),
        "child_code": child_doc.get("child_id", ""),
        "child_name": child_doc.get("child_name", ""),
        "parent_email": recipient_email,
        "parent_phone": invitation_doc["parent_phone"],
        "purpose": purpose,
        "invitation_code": code,
        "invitation_token": token,
        "invitation_link": invitation_link,
        "expires_at": expires_at.isoformat(),
        "status": "Pending",
        "email_sent": email_sent,
        "delivery_note": email_note,
    }
    # When SMTP is not configured locally, expose dev_otp so clinics/testers can hand over or test OTP
    if not is_mail_configured():
        summary["dev_otp"] = otp

    return summary


def issue_account_otp(db, user_doc):
    """Generate and store a time-limited 6-digit OTP on a parent account."""
    now = utc_now()
    expires_at = now + timedelta(minutes=OTP_EXPIRY_MINUTES)
    otp = generate_otp()

    db.users.update_one(
        {"_id": user_doc["_id"]},
        {
            "$set": {
                "verification_otp_hash": generate_password_hash(otp),
                "verification_otp_expires_at": expires_at,
                "updated_at": now,
            }
        },
    )

    email_sent, email_note = send_email(
        user_doc.get("email"),
        "VaxiCare Parent Account Verification OTP",
        (
            f"Hello {user_doc.get('name') or 'Parent'},\n\n"
            f"Your VaxiCare verification OTP is: {otp}\n"
            f"This code expires in {OTP_EXPIRY_MINUTES} minutes.\n\n"
            f"Thank you,\nVaxiCare Team"
        ),
    )

    result = {
        "expires_at": expires_at.isoformat(),
        "email_sent": email_sent,
        "delivery_note": email_note,
    }
    if not is_mail_configured():
        result["dev_otp"] = otp
    return result


def get_active_invitation(db, token=None, code=None):
    """Look up an active, non-expired pending invitation by token or code."""
    query = {"status": "Pending"}
    if token:
        query["invitation_token"] = token.strip()
    elif code:
        query["invitation_code"] = code.strip().upper()
    else:
        return None, "Invitation token or code is required."

    inv = db.parent_invitations.find_one(query)
    if not inv:
        return None, "Invitation not found or already used."

    now = utc_now()
    if inv.get("expires_at") and _as_utc(inv["expires_at"]) < now:
        db.parent_invitations.update_one(
            {"_id": inv["_id"]},
            {"$set": {"status": "Expired", "updated_at": now}},
        )
        return None, "This invitation has expired. Please ask your hospital to resend it."

    return inv, None


def verify_parent_and_link_children(
    db,
    user_doc,
    otp="",
    invitation_token="",
    invitation_code="",
):
    """
    Verify a parent's identity via OTP and/or invitation token/code,
    mark the parent account verified, and link all matching unlinked children.
    Returns (updated_user, linked_children_list).
    """
    if not user_doc or user_doc.get("role") != "parent":
        raise ValueError("Parent account not found.")

    now = utc_now()
    otp = (otp or "").strip()
    invitation_token = (invitation_token or "").strip()
    invitation_code = (invitation_code or "").strip().upper()

    user_email = (user_doc.get("email") or "").strip().lower()
    user_phone = normalize_phone(user_doc.get("phone"))

    matched_invitation = None
    if invitation_token or invitation_code:
        inv, err = get_active_invitation(
            db, token=invitation_token or None, code=invitation_code or None
        )
        if err:
            raise ValueError(err)

        inv_email = (inv.get("parent_email") or "").strip().lower()
        inv_phone = normalize_phone(inv.get("parent_phone"))
        if inv_email != user_email and inv_phone != user_phone:
            raise ValueError(
                "This invitation belongs to a different parent email or mobile number."
            )
        matched_invitation = inv

    # Verify OTP against either the user's OTP or the matched/matching invitation OTP
    otp_valid = False
    if otp:
        user_otp_hash = user_doc.get("verification_otp_hash")
        user_otp_exp = _as_utc(user_doc.get("verification_otp_expires_at"))
        if user_otp_hash and user_otp_exp and user_otp_exp >= now:
            if check_password_hash(user_otp_hash, otp):
                otp_valid = True

        if not otp_valid and matched_invitation:
            if check_password_hash(matched_invitation.get("otp_hash", ""), otp):
                otp_valid = True

        if not otp_valid and not matched_invitation:
            # Also check any active pending invitation matching this parent's email/phone
            match_clauses = []
            if user_email:
                match_clauses.append({"parent_email": user_email})
            if user_phone:
                match_clauses.append({"parent_phone": user_phone})
            if match_clauses:
                pending_invs = list(
                    db.parent_invitations.find(
                        {"status": "Pending", "$or": match_clauses}
                    )
                )
                for inv in pending_invs:
                    if inv.get("expires_at") and _as_utc(inv["expires_at"]) >= now:
                        if check_password_hash(inv.get("otp_hash", ""), otp):
                            otp_valid = True
                            matched_invitation = inv
                            break

    if not otp_valid:
        raise ValueError("Invalid or expired verification OTP.")

    # Mark parent verified
    db.users.update_one(
        {"_id": user_doc["_id"]},
        {
            "$set": {
                "is_verified": True,
                "verified_at": now,
                "updated_at": now,
            },
            "$unset": {
                "verification_otp_hash": "",
                "verification_otp_expires_at": "",
            },
        },
    )
    updated_user = db.users.find_one({"_id": user_doc["_id"]})

    # Link the specific invitation child (if any) + all matching unlinked children
    children_to_link = {}
    if matched_invitation and matched_invitation.get("child_id"):
        inv_child = db.children.find_one(
            {"_id": matched_invitation["child_id"], "parent_id": None}
        )
        if inv_child:
            children_to_link[str(inv_child["_id"])] = inv_child

    match_clauses = []
    if user_email:
        match_clauses.append({"parent_email": user_email})
    if user_phone:
        match_clauses.append({"parent_phone": user_phone})

    if match_clauses:
        matching_children = list(
            db.children.find({"parent_id": None, "$or": match_clauses})
        )
        for ch in matching_children:
            children_to_link[str(ch["_id"])] = ch

    linked_children = []
    for ch in children_to_link.values():
        if link_child_to_verified_parent(db, ch, updated_user):
            linked_children.append(ch)

    return updated_user, linked_children
