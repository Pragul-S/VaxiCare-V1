"""
VaxiCare Flask Application Factory

Creates and configures the Flask app, initializes MongoDB, JWT, Mail, CORS,
registers all API Blueprints, sets up error handlers, seeds initial data,
and starts the background reminder scheduler.
"""

import os
from flask import Flask, jsonify, send_from_directory
from app.config import Config
from app.extensions import cors, init_db, jwt, mail
from app.models.indexes import ensure_indexes
from app.routes.appointment_routes import appointment_bp
from app.routes.auth_routes import auth_bp
from app.routes.child_routes import child_bp
from app.routes.hospital_routes import hospital_bp
from app.routes.notification_routes import notification_bp
from app.routes.report_routes import report_bp
from app.routes.user_routes import user_bp
from app.routes.vaccine_routes import vaccine_bp
from app.routes.vaccination_routes import vaccination_bp
from app.services.scheduler_service import init_scheduler
from app.services.seed_service import seed_initial_data


def create_app(config_overrides=None):
    """Application factory pattern for creating the VaxiCare Flask app."""
    app = Flask(__name__)
    app.config.from_object(Config)

    if config_overrides:
        app.config.update(config_overrides)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    # Initialize Flask extensions
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )
    jwt.init_app(app)
    mail.init_app(app)

    # Initialize MongoDB connection, indexes, and starter seed data
    db = init_db(app)
    ensure_indexes(db)
    seed_initial_data(db)

    # Register API Blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(hospital_bp)
    app.register_blueprint(child_bp)
    app.register_blueprint(vaccine_bp)
    app.register_blueprint(vaccination_bp)
    app.register_blueprint(appointment_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(report_bp)

    # Root endpoint for quick Render service verification
    @app.route("/", methods=["GET"])
    def index():
        return jsonify(
            {
                "service": "VaxiCare Backend API",
                "status": "ok",
                "health": "/api/health",
            }
        ), 200

    # Health check endpoint
    @app.route("/api/health", methods=["GET"])
    def health_check():
        try:
            db.command("ping")
            db_status = "connected"
            status_code = 200
        except Exception:
            db_status = "disconnected"
            status_code = 503
        return jsonify({"status": "ok" if status_code == 200 else "degraded", "database": db_status}), status_code

    # Safe uploaded file serving endpoint
    @app.route("/api/uploads/<path:filename>", methods=["GET"])
    def serve_upload(filename):
        full_path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
        if not os.path.isfile(full_path):
            return jsonify({"error": "Uploaded file not found."}), 404
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

    # Consistent JWT error handlers
    @jwt.expired_token_loader
    def expired_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session expired. Please log in again."}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(_error):
        return jsonify({"error": "Invalid authentication token. Please log in again."}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(_error):
        return jsonify({"error": "Authentication token is required."}), 401

    # Standard HTTP error handlers
    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Requested resource was not found."}), 404

    @app.errorhandler(413)
    def file_too_large(_err):
        return jsonify({"error": "Uploaded file is too large (max 5 MB)."}), 413

    @app.errorhandler(500)
    def internal_error(_err):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    # Start APScheduler safely
    init_scheduler(app)

    return app
