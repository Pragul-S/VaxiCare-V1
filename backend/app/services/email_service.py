"""
Email Notification Service

Uses Flask-Mail to send reminder and appointment emails.
If email credentials are not configured in .env, the function gracefully skips
sending and returns False so in-app notifications still work normally.
"""

import logging
from flask import current_app
from flask_mail import Message
from app.extensions import mail

logger = logging.getLogger(__name__)


def is_mail_configured():
    """Return True if SMTP username and password are provided."""
    username = current_app.config.get("MAIL_USERNAME")
    password = current_app.config.get("MAIL_PASSWORD")
    return bool(username and password)


def send_email(recipient_email, subject, body_text):
    """
    Send a plain-text email notification safely.
    Returns (success: bool, message: str).
    """
    if not recipient_email:
        return False, "No recipient email provided."

    if not is_mail_configured():
        logger.info("Email credentials not configured; skipping email to %s", recipient_email)
        return False, "Email credentials not configured; in-app notification created."

    try:
        msg = Message(
            subject=subject,
            recipients=[recipient_email],
            body=body_text,
            sender=current_app.config.get("MAIL_DEFAULT_SENDER"),
        )
        mail.send(msg)
        return True, "Email sent successfully."
    except Exception as exc:
        logger.warning("Failed to send email to %s: %s", recipient_email, str(exc))
        return False, f"Email delivery failed: {str(exc)}"
