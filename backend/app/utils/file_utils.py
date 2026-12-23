"""
File Upload Helpers

Validates uploaded file extensions, saves files safely with unique names,
and resolves requested upload paths safely against directory traversal.
"""

import os
import posixpath
import uuid
from werkzeug.utils import secure_filename


def is_allowed_file(filename, allowed_extensions):
    """Check if filename has an allowed extension."""
    if not filename or "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[1].lower()
    return ext in allowed_extensions


def save_uploaded_file(file_storage, upload_folder, subfolder, allowed_extensions):
    """
    Validate and save an uploaded file into upload_folder/subfolder.
    Returns the relative path (e.g. 'photos/abc.jpg') or raises ValueError.
    """
    if not file_storage or not file_storage.filename:
        return None

    if not is_allowed_file(file_storage.filename, allowed_extensions):
        allowed = ", ".join(sorted(allowed_extensions))
        raise ValueError(f"Unsupported file type. Allowed extensions: {allowed}")

    original_name = secure_filename(file_storage.filename)
    ext = original_name.rsplit(".", 1)[1].lower()
    unique_name = f"{uuid.uuid4().hex}.{ext}"

    target_dir = os.path.join(upload_folder, subfolder)
    os.makedirs(target_dir, exist_ok=True)

    full_path = os.path.join(target_dir, unique_name)
    file_storage.save(full_path)

    return f"{subfolder}/{unique_name}"


def resolve_safe_upload_path(upload_folder, requested_path):
    """
    Validate and resolve a relative upload path safely within upload_folder.
    Rejects null bytes, backslashes, absolute paths, hidden files, and '..' traversal.
    Returns (normalized_rel_path, real_upload_dir, real_target_path) or (None, None, None).
    """
    if not requested_path or "\x00" in requested_path or "\\" in requested_path:
        return None, None, None

    if requested_path.startswith("/") or ":" in requested_path:
        return None, None, None

    raw_parts = requested_path.split("/")
    if any(part in ("", ".", "..") or part.startswith(".") for part in raw_parts):
        return None, None, None

    normalized = posixpath.normpath("/".join(raw_parts))
    if normalized.startswith(".") or normalized.startswith("/"):
        return None, None, None

    real_upload_dir = os.path.realpath(upload_folder)
    real_target = os.path.realpath(os.path.join(real_upload_dir, *normalized.split("/")))

    try:
        common = os.path.commonpath([real_upload_dir, real_target])
    except ValueError:
        return None, None, None

    if common != real_upload_dir or real_target == real_upload_dir:
        return None, None, None

    return normalized, real_upload_dir, real_target
