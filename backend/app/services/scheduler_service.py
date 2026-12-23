"""
APScheduler Background Job Service

Safely starts the APScheduler background reminder job once per process,
guarding against duplicate jobs when Flask's debug reloader is active.
"""

import logging
import os
from app.extensions import scheduler
from app.services.reminder_service import run_reminder_check

logger = logging.getLogger(__name__)


def init_scheduler(app):
    """Configure and start APScheduler safely."""
    if app.config.get("TESTING"):
        return

    if not app.config.get("ENABLE_SCHEDULER", True):
        logger.info("APScheduler disabled via configuration.")
        return

    # Prevent duplicate scheduler in Flask debug reloader parent process
    if app.debug and os.environ.get("WERKZEUG_RUN_MAIN") != "true":
        return

    if scheduler.running:
        return

    interval_minutes = app.config.get("REMINDER_CHECK_INTERVAL_MINUTES", 60)

    scheduler.add_job(
        func=run_reminder_check,
        trigger="interval",
        minutes=interval_minutes,
        args=[app],
        id="vaxicare_daily_reminder_check",
        replace_existing=True,
        max_instances=1,
    )
    scheduler.start()
    logger.info(
        "APScheduler started: reminder check scheduled every %d minute(s).",
        interval_minutes,
    )
