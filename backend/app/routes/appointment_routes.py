"""Appointment Management Routes (/api/appointments)."""

from flask import Blueprint
from app.controllers import appointment_controller
from app.middleware.auth_middleware import role_required

appointment_bp = Blueprint("appointments", __name__, url_prefix="/api/appointments")

appointment_bp.add_url_rule(
    "/slots",
    view_func=role_required("admin", "staff", "parent")(appointment_controller.get_available_slots),
    methods=["GET"],
)
appointment_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(appointment_controller.list_appointments),
    methods=["GET"],
)
appointment_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(appointment_controller.book_appointment),
    methods=["POST"],
)
appointment_bp.add_url_rule(
    "/<appointment_id>/confirm",
    view_func=role_required("admin", "staff")(appointment_controller.confirm_appointment),
    methods=["PUT"],
)
appointment_bp.add_url_rule(
    "/<appointment_id>/reschedule",
    view_func=role_required("admin", "staff")(appointment_controller.reschedule_appointment),
    methods=["PUT"],
)
appointment_bp.add_url_rule(
    "/<appointment_id>/complete",
    view_func=role_required("admin", "staff")(appointment_controller.complete_appointment),
    methods=["PUT"],
)
appointment_bp.add_url_rule(
    "/<appointment_id>/cancel",
    view_func=role_required("admin", "staff", "parent")(appointment_controller.cancel_appointment),
    methods=["PUT"],
)
