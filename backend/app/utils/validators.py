"""
Input Validation Helpers

Beginner-friendly functions to validate emails, phone numbers, dates,
PIN codes, ObjectIds, and required fields before writing to MongoDB.
"""

import re
from datetime import datetime, date
from bson import ObjectId


EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_REGEX = re.compile(r"^[6-9]\d{9}$")
PIN_REGEX = re.compile(r"^\d{6}$")


def is_valid_email(email):
    """Return True if email matches standard email format."""
    if not email or not isinstance(email, str):
        return False
    return bool(EMAIL_REGEX.match(email.strip()))


def is_valid_phone(phone):
    """Return True if phone is a valid 10-digit Indian mobile number (or 10 digits)."""
    if not phone or not isinstance(phone, str):
        return False
    cleaned = re.sub(r"[\s\-+]", "", phone.strip())
    if cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:]
    return bool(PHONE_REGEX.match(cleaned))


def normalize_phone(phone):
    """Normalize a phone string to 10 digits when possible."""
    if not phone:
        return ""
    cleaned = re.sub(r"[\s\-+]", "", str(phone).strip())
    if cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:]
    return cleaned


def is_valid_pin_code(pin_code):
    """Return True if PIN code is a valid 6-digit code."""
    if not pin_code:
        return False
    return bool(PIN_REGEX.match(str(pin_code).strip()))


def parse_date_string(value):
    """
    Parse YYYY-MM-DD date string into a datetime.date object.
    Returns None if invalid.
    """
    if not value or not isinstance(value, str):
        return None
    try:
        return datetime.strptime(value.strip(), "%Y-%m-%d").date()
    except ValueError:
        return None


def is_valid_dob(dob_str):
    """
    Validate that date of birth is a valid YYYY-MM-DD date,
    not in the future, and not more than 18 years ago.
    """
    parsed = parse_date_string(dob_str)
    if not parsed:
        return False, "Date of birth must be in YYYY-MM-DD format."
    today = date.today()
    if parsed > today:
        return False, "Date of birth cannot be in the future."
    if (today - parsed).days > 365 * 19:
        return False, "Date of birth must be for a child (under 18 years)."
    return True, ""


def to_object_id(value):
    """Safely convert a string to bson.ObjectId, returning None if invalid."""
    if isinstance(value, ObjectId):
        return value
    if not value or not ObjectId.is_valid(str(value)):
        return None
    return ObjectId(str(value))


def validate_required_fields(data, required_fields):
    """
    Check that every field in required_fields exists and is non-empty.
    Returns (is_valid, missing_field_list).
    """
    missing = []
    for field in required_fields:
        val = data.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
    return len(missing) == 0, missing
