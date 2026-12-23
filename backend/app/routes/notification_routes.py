"""Notification Routes (/api/notifications)."""

from flask import Blueprint
from app.controllers import notification_controller
from app.middleware.auth_middleware import role_required

notification_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")

notification_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(notification_controller.list_notifications),
    methods=["GET"],
)
notification_bp.add_url_rule(
    "/read-all",
    view_func=role_required("admin", "staff", "parent")(notification_controller.mark_all_as_read),
    methods=["PUT"],
)
notification_bp.add_url_rule(
    "/<notification_id>/read",
    view_func=role_required("admin", "staff", "parent")(notification_controller.mark_as_read),
    methods=["PUT"],
)
notification_bp.add_url_rule(
    "/<notification_id>",
    view_func=role_required("admin", "staff", "parent")(notification_controller.delete_notification),
    methods=["DELETE"],
)
notification_bp.add_url_rule(
    "/run-reminders",
    view_func=role_required("admin", "staff")(notification_controller.trigger_reminders),
    methods=["POST"],
)
