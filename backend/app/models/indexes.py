"""
MongoDB Indexes Setup

Creates indexes across all 7 collections to guarantee fast queries
and prevent duplicate records (such as duplicate user emails, child IDs,
vaccine doses, reminder notifications, or double-booked appointment slots).
"""

from pymongo import ASCENDING, DESCENDING


def ensure_indexes(db):
    """Create all required MongoDB indexes safely (idempotent)."""
    # Users collection
    db.users.create_index([("email", ASCENDING)], unique=True)
    db.users.create_index([("role", ASCENDING)])
    db.users.create_index([("phone", ASCENDING)])
    db.users.create_index([("hospital_id", ASCENDING)])

    # Hospitals collection
    db.hospitals.create_index([("name", ASCENDING)])
    db.hospitals.create_index([("district", ASCENDING)])

    # Children collection
    db.children.create_index([("child_id", ASCENDING)], unique=True)
    db.children.create_index([("parent_id", ASCENDING)])
    db.children.create_index([("parent_email", ASCENDING)])
    db.children.create_index([("parent_phone", ASCENDING)])
    db.children.create_index([("hospital_id", ASCENDING)])
    db.children.create_index([("date_of_birth", DESCENDING)])

    # Vaccines collection (India UIP master schedule)
    db.vaccines.create_index(
        [("vaccine_name", ASCENDING), ("dose_number", ASCENDING)], unique=True
    )
    db.vaccines.create_index([("sort_order", ASCENDING)])

    # Vaccinations collection (per-child scheduled doses)
    db.vaccinations.create_index(
        [("child_id", ASCENDING), ("vaccine_id", ASCENDING)], unique=True
    )
    db.vaccinations.create_index([("due_date", ASCENDING)])
    db.vaccinations.create_index([("status", ASCENDING)])
    db.vaccinations.create_index([("hospital_id", ASCENDING)])

    # Appointments collection (prevent double booking same hospital + date + time when active)
    db.appointments.create_index(
        [("hospital_id", ASCENDING), ("appointment_date", ASCENDING), ("appointment_time", ASCENDING)],
        unique=True,
        partialFilterExpression={"status": {"$in": ["Pending", "Confirmed"]}},
        name="unique_active_hospital_slot",
    )
    db.appointments.create_index([("child_id", ASCENDING)])
    db.appointments.create_index([("parent_id", ASCENDING)])

    # Notifications collection (prevent duplicate scheduled reminders)
    db.notifications.create_index([("recipient_id", ASCENDING), ("created_at", DESCENDING)])
    db.notifications.create_index([("is_read", ASCENDING)])
    db.notifications.create_index(
        [("reminder_key", ASCENDING)],
        unique=True,
        sparse=True,
        name="unique_reminder_key",
    )

    # Parent Invitations collection (time-limited linking codes & OTP verification)
    db.parent_invitations.create_index([("invitation_token", ASCENDING)], unique=True)
    db.parent_invitations.create_index([("invitation_code", ASCENDING)], unique=True)
    db.parent_invitations.create_index([("child_id", ASCENDING)])
    db.parent_invitations.create_index([("parent_email", ASCENDING)])
    db.parent_invitations.create_index([("parent_phone", ASCENDING)])
    db.parent_invitations.create_index([("status", ASCENDING), ("expires_at", ASCENDING)])
