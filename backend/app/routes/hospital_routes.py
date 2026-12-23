"""Hospital Management Routes (/api/hospitals)."""

from flask import Blueprint
from app.controllers import hospital_controller
from app.middleware.auth_middleware import role_required

hospital_bp = Blueprint("hospitals", __name__, url_prefix="/api/hospitals")

hospital_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(hospital_controller.list_hospitals),
    methods=["GET"],
)
hospital_bp.add_url_rule(
    "",
    view_func=role_required("admin")(hospital_controller.create_hospital),
    methods=["POST"],
)
hospital_bp.add_url_rule(
    "/<hospital_id>",
    view_func=role_required("admin")(hospital_controller.update_hospital),
    methods=["PUT"],
)
