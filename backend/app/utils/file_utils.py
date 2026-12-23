"""
File Upload Helpers

Validates uploaded file extensions and saves files safely with unique names
so malicious filenames cannot overwrite server files.
"""

import os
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
