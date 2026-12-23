"""Authentication Routes (/api/auth)."""

from flask import Blueprint
from app.controllers import auth_controller
from app.middleware.auth_middleware import role_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

auth_bp.add_url_rule("/register", view_func=auth_controller.register_parent, methods=["POST"])
auth_bp.add_url_rule("/login", view_func=auth_controller.login, methods=["POST"])
auth_bp.add_url_rule(
    "/invitation-details",
    view_func=auth_controller.get_invitation_details,
    methods=["GET"],
)
auth_bp.add_url_rule(
    "/request-otp",
    view_func=auth_controller.request_parent_otp,
    methods=["POST"],
)
auth_bp.add_url_rule(
    "/verify-otp",
    view_func=auth_controller.verify_parent_otp,
    methods=["POST"],
)
auth_bp.add_url_rule(
    "/accept-invitation",
    view_func=role_required("parent")(auth_controller.accept_parent_invitation),
    methods=["POST"],
)
auth_bp.add_url_rule(
    "/profile",
    view_func=role_required("admin", "staff", "parent")(auth_controller.get_profile),
    methods=["GET"],
)
auth_bp.add_url_rule(
    "/profile",
    view_func=role_required("admin", "staff", "parent")(auth_controller.update_profile),
    methods=["PUT"],
)
auth_bp.add_url_rule(
    "/change-password",
    view_func=role_required("admin", "staff", "parent")(auth_controller.change_password),
    methods=["PUT"],
)
