"""
MongoDB Document Serialization Helpers

Converts BSON ObjectIds and datetime objects into JSON-serializable types
and strips sensitive fields like password_hash before sending responses.
"""

from datetime import date, datetime
from bson import ObjectId


def serialize_value(val):
    """Recursively convert ObjectId and date/datetime values to JSON-safe strings."""
    if isinstance(val, ObjectId):
        return str(val)
    if isinstance(val, datetime):
        return val.isoformat()
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    if isinstance(val, list):
        return [serialize_value(item) for item in val]
    if isinstance(val, dict):
        return {k: serialize_value(v) for k, v in val.items()}
    return val


def serialize_doc(doc, exclude_fields=None):
    """Serialize a MongoDB document, renaming _id to id (string) as well."""
    if doc is None:
        return None
    exclude = set(exclude_fields or [])
    result = {}
    for key, value in doc.items():
        if key in exclude:
            continue
        if key == "_id":
            result["id"] = str(value)
        else:
            result[key] = serialize_value(value)
    return result


def serialize_list(docs, exclude_fields=None):
    """Serialize a list of MongoDB documents."""
    return [serialize_doc(doc, exclude_fields=exclude_fields) for doc in docs]
