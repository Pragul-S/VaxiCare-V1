"""
Notification Controller

Handles listing notifications for the logged-in user, marking individual or
all notifications as read, deleting notifications, and triggering reminder checks.
"""

from flask import current_app, jsonify
from app.extensions import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.reminder_service import run_reminder_check
from app.utils.serializers import serialize_list
from app.utils.validators import to_object_id


def list_notifications():
    """Return notifications belonging to the authenticated user."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    db = get_db()
    notifications = list(
        db.notifications.find({"recipient_id": user["_id"]}).sort("created_at", -1)
    )
    unread_count = db.notifications.count_documents(
        {"recipient_id": user["_id"], "is_read": False}
    )

    return jsonify(
        {
            "notifications": serialize_list(notifications),
            "unread_count": unread_count,
        }
    ), 200


def mark_as_read(notification_id):
    """Mark one notification as read."""
    user = get_current_user()
    oid = to_object_id(notification_id)
    if not oid:
        return jsonify({"error": "Invalid notification ID."}), 400

    db = get_db()
    notif = db.notifications.find_one({"_id": oid})
    if not notif:
        return jsonify({"error": "Notification not found."}), 404

    if notif.get("recipient_id") != user["_id"] and user.get("role") != "admin":
        return jsonify({"error": "Access denied."}), 403

    db.notifications.update_one({"_id": oid}, {"$set": {"is_read": True}})
    return jsonify({"message": "Notification marked as read."}), 200


def mark_all_as_read():
    """Mark all notifications for the current user as read."""
    user = get_current_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    db = get_db()
    db.notifications.update_many(
        {"recipient_id": user["_id"], "is_read": False},
        {"$set": {"is_read": True}},
    )
    return jsonify({"message": "All notifications marked as read."}), 200


def delete_notification(notification_id):
    """Delete a notification belonging to the current user."""
    user = get_current_user()
    oid = to_object_id(notification_id)
    if not oid:
        return jsonify({"error": "Invalid notification ID."}), 400

    db = get_db()
    notif = db.notifications.find_one({"_id": oid})
    if not notif:
        return jsonify({"error": "Notification not found."}), 404

    if notif.get("recipient_id") != user["_id"] and user.get("role") != "admin":
        return jsonify({"error": "Access denied."}), 403

    db.notifications.delete_one({"_id": oid})
    return jsonify({"message": "Notification deleted."}), 200


def trigger_reminders():
    """Manually run the scheduled vaccination reminder job (Staff / Admin)."""
    result = run_reminder_check(current_app._get_current_object())
    return jsonify(
        {
            "message": "Reminder check executed successfully.",
            **result,
        }
    ), 200
