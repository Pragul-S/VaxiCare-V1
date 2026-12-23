"""
Application Configuration Module

Loads configuration settings from environment variables with sensible defaults
so the application is easy to set up for local development and production.
"""

import os
from datetime import timedelta
from dotenv import load_dotenv

# Load variables from .env file if present
load_dotenv()


class Config:
    """Base configuration class used by the Flask application."""

    # Core Flask & Security Keys
    SECRET_KEY = os.getenv(
        "SECRET_KEY", "vaxicare-dev-secret-key-at-least-32-bytes-long"
    )
    JWT_SECRET_KEY = os.getenv(
        "JWT_SECRET_KEY", "vaxicare-dev-jwt-secret-key-at-least-32-bytes"
    )
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=12)

    # MongoDB Settings (supports both local MongoDB and MongoDB Atlas SRV URIs)
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/vaxicare").strip()
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "vaxicare").strip()

    # CORS & Frontend URL Settings (strip trailing slashes for exact browser Origin matching)
    CORS_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
    FRONTEND_URL = os.getenv("FRONTEND_URL", "").strip().rstrip("/")

    # Flask-Mail Settings (optional for email alerts)
    MAIL_SERVER = os.getenv("MAIL_SERVER", "smtp.gmail.com")
    MAIL_PORT = int(os.getenv("MAIL_PORT", 587))
    MAIL_USE_TLS = os.getenv("MAIL_USE_TLS", "true").lower() == "true"
    MAIL_USERNAME = os.getenv("MAIL_USERNAME", "")
    MAIL_PASSWORD = os.getenv("MAIL_PASSWORD", "")
    MAIL_DEFAULT_SENDER = os.getenv("MAIL_DEFAULT_SENDER", "noreply@vaxicare.local")

    # File Upload Settings
    BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    UPLOAD_FOLDER = os.path.join(BASE_DIR, os.getenv("UPLOAD_FOLDER", "uploads"))
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH_MB", 5)) * 1024 * 1024
    ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
    ALLOWED_DOC_EXTENSIONS = {"pdf", "png", "jpg", "jpeg"}

    # Scheduler Settings
    ENABLE_SCHEDULER = os.getenv("ENABLE_SCHEDULER", "true").lower() == "true"
    REMINDER_CHECK_INTERVAL_MINUTES = int(
        os.getenv("REMINDER_CHECK_INTERVAL_MINUTES", 60)
    )
