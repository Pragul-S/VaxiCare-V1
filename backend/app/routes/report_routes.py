"""Reports & Dashboard Routes (/api/reports)."""

from flask import Blueprint
from app.controllers import report_controller
from app.middleware.auth_middleware import role_required

report_bp = Blueprint("reports", __name__, url_prefix="/api/reports")

report_bp.add_url_rule(
    "/dashboard",
    view_func=role_required("admin", "staff", "parent")(report_controller.get_dashboard_data),
    methods=["GET"],
)
report_bp.add_url_rule(
    "/summary",
    view_func=role_required("admin", "staff")(report_controller.get_reports_summary),
    methods=["GET"],
)
report_bp.add_url_rule(
    "/export",
    view_func=role_required("admin", "staff")(report_controller.export_reports_csv),
    methods=["GET"],
)
