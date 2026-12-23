"""
Flask Extensions Module

Centralizes initialization of Flask extensions (PyMongo client, JWTManager,
Flask-Mail, CORS, and APScheduler) so they can be imported cleanly across modules.
"""

import logging
from apscheduler.schedulers.background import BackgroundScheduler
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_mail import Mail
from pymongo import MongoClient
from pymongo.errors import ConfigurationError, PyMongoError

try:
    import certifi
except ImportError:  # pragma: no cover - optional unless TLS/Atlas needs CA bundle
    certifi = None

logger = logging.getLogger(__name__)

# Global extension instances
cors = CORS()
jwt = JWTManager()
mail = Mail()
scheduler = BackgroundScheduler(daemon=True)

# MongoDB client and database handle (initialized in init_db)
mongo_client = None
db = None


def init_db(app):
    """
    Initialize PyMongo client and select the configured MongoDB database.
    Supports both local MongoDB URIs and MongoDB Atlas (mongodb+srv://) URIs.
    """
    global mongo_client, db
    mongo_uri = (app.config.get("MONGO_URI") or "").strip()
    db_name = (app.config.get("MONGO_DB_NAME") or "").strip()

    if not mongo_uri:
        raise RuntimeError("MONGO_URI environment variable is not configured.")

    client_kwargs = {
        "serverSelectionTimeoutMS": 10000,
        "connectTimeoutMS": 10000,
    }
    lower_uri = mongo_uri.lower()
    if certifi and (
        lower_uri.startswith("mongodb+srv://") or "tls=true" in lower_uri or "ssl=true" in lower_uri
    ):
        client_kwargs["tlsCAFile"] = certifi.where()

    try:
        mongo_client = MongoClient(mongo_uri, **client_kwargs)
        if db_name:
            db = mongo_client[db_name]
        else:
            try:
                db = mongo_client.get_default_database()
            except ConfigurationError:
                db = mongo_client["vaxicare"]

        # Verify connectivity early so misconfigured Atlas URIs or IP rules surface clearly
        mongo_client.admin.command("ping")
        return db
    except PyMongoError as exc:
        logger.error(
            "Unable to connect to MongoDB. Verify MONGO_URI, credentials, and MongoDB Atlas Network Access: %s",
            exc,
        )
        raise


def get_db():
    """Return the active PyMongo database handle."""
    if db is None:
        raise RuntimeError("Database has not been initialized. Call init_db(app) first.")
    return db
