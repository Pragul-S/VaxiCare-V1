"""
Authentication & Role-Based Authorization Middleware

Provides decorators that verify JWT tokens, confirm the user still exists and is active,
and enforce role permissions on API endpoints.
"""

from functools import wraps
from flask import jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from app.extensions import get_db
from app.utils.validators import to_object_id


def get_current_user():
    """Fetch the current authenticated user document from MongoDB."""
    user_id = get_jwt_identity()
    oid = to_object_id(user_id)
    if not oid:
        return None
    db = get_db()
    return db.users.find_one({"_id": oid})


def role_required(*allowed_roles):
    """
    Decorator that protects a route with JWT authentication and checks
    whether the authenticated user has one of the allowed roles.
    """

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = get_current_user()
            if not user:
                return jsonify({"error": "User account not found."}), 401
            if not user.get("is_active", True):
                return jsonify({"error": "Your account has been deactivated."}), 403
            if allowed_roles and user.get("role") not in allowed_roles:
                return jsonify({"error": "Access denied. Insufficient permissions."}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
