"""Child Management Routes (/api/children)."""

from flask import Blueprint
from app.controllers import child_controller
from app.middleware.auth_middleware import role_required

child_bp = Blueprint("children", __name__, url_prefix="/api/children")

child_bp.add_url_rule(
    "/check-parent",
    view_func=role_required("admin", "staff")(child_controller.check_parent_account),
    methods=["POST"],
)
child_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(child_controller.list_children),
    methods=["GET"],
)
child_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff")(child_controller.register_child),
    methods=["POST"],
)
child_bp.add_url_rule(
    "/<child_id>",
    view_func=role_required("admin", "staff", "parent")(child_controller.get_child),
    methods=["GET"],
)
child_bp.add_url_rule(
    "/<child_id>",
    view_func=role_required("admin", "staff")(child_controller.update_child),
    methods=["PUT"],
)
child_bp.add_url_rule(
    "/<child_id>",
    view_func=role_required("admin", "staff")(child_controller.delete_child),
    methods=["DELETE"],
)
child_bp.add_url_rule(
    "/<child_id>/resend-invitation",
    view_func=role_required("admin", "staff")(child_controller.resend_child_invitation),
    methods=["POST"],
)
child_bp.add_url_rule(
    "/<child_id>/link-parent",
    view_func=role_required("admin", "staff")(child_controller.link_verified_parent),
    methods=["POST"],
)
