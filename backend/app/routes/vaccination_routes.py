"""Vaccination Schedule & Completion Routes (/api/vaccinations)."""

from flask import Blueprint
from app.controllers import vaccination_controller
from app.middleware.auth_middleware import role_required

vaccination_bp = Blueprint("vaccinations", __name__, url_prefix="/api/vaccinations")

vaccination_bp.add_url_rule(
    "",
    view_func=role_required("admin", "staff", "parent")(vaccination_controller.list_vaccinations),
    methods=["GET"],
)
vaccination_bp.add_url_rule(
    "/<vaccination_id>/complete",
    view_func=role_required("admin", "staff")(vaccination_controller.complete_vaccination),
    methods=["PUT"],
)
vaccination_bp.add_url_rule(
    "/child/<child_id>/history",
    view_func=role_required("admin", "staff", "parent")(vaccination_controller.get_vaccination_history),
    methods=["GET"],
)
vaccination_bp.add_url_rule(
    "/child/<child_id>/export",
    view_func=role_required("admin", "staff", "parent")(vaccination_controller.export_child_history_csv),
    methods=["GET"],
)
