"""Vaccine Master Schedule Routes (/api/vaccines)."""

from flask import Blueprint
from app.controllers import vaccine_controller
from app.middleware.auth_middleware import role_required

vaccine_bp = Blueprint("vaccines", __name__, url_prefix="/api/vaccines")

vaccine_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(vaccine_controller.list_vaccines),
    methods=["GET"],
)
vaccine_bp.add_url_rule(
    "",
    view_func=role_required("admin")(vaccine_controller.create_vaccine),
    methods=["POST"],
)
vaccine_bp.add_url_rule(
    "/<vaccine_id>",
    view_func=role_required("admin")(vaccine_controller.update_vaccine),
    methods=["PUT"],
)
vaccine_bp.add_url_rule(
    "/<vaccine_id>",
    view_func=role_required("admin")(vaccine_controller.delete_vaccine),
    methods=["DELETE"],
)
