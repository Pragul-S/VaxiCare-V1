"""
Flask Extensions Module

Centralizes initialization of Flask extensions (PyMongo client, JWTManager,
Flask-Mail, CORS, and APScheduler) so they can be imported cleanly across modules.
"""

from apscheduler.schedulers.background import BackgroundScheduler
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_mail import Mail
from pymongo import MongoClient

# Global extension instances
cors = CORS()
jwt = JWTManager()
mail = Mail()
scheduler = BackgroundScheduler(daemon=True)

# MongoDB client and database handle (initialized in init_db)
mongo_client = None
db = None


def init_db(app):
    """Initialize PyMongo client and select the configured MongoDB database."""
    global mongo_client, db
    mongo_uri = app.config["MONGO_URI"]
    db_name = app.config["MONGO_DB_NAME"]

    mongo_client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
    db = mongo_client[db_name]
    return db


def get_db():
    """Return the active PyMongo database handle."""
    if db is None:
        raise RuntimeError("Database has not been initialized. Call init_db(app) first.")
    return db
