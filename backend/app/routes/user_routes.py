"""User Management Routes (/api/users) - Admin Only."""

from flask import Blueprint
from app.controllers import user_controller
from app.middleware.auth_middleware import role_required

user_bp = Blueprint("users", __name__, url_prefix="/api/users")

user_bp.add_url_rule(
    "",
    view_func=role_required("admin")(user_controller.list_users),
    methods=["GET"],
)
user_bp.add_url_rule(
    "",
    view_func=role_required("admin")(user_controller.create_user),
    methods=["POST"],
)
user_bp.add_url_rule(
    "/<user_id>",
    view_func=role_required("admin")(user_controller.update_user),
    methods=["PUT"],
)
user_bp.add_url_rule(
    "/<user_id>",
    view_func=role_required("admin")(user_controller.delete_user),
    methods=["DELETE"],
)
