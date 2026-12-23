"""
Date & Immunization Calculation Helpers

Provides safe calendar math (e.g., adding months without crashing on month ends)
and UTC timestamp helpers.
"""

import calendar
from datetime import date, datetime, timedelta, timezone


def utc_now():
    """Return current timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def today_date():
    """Return current local date."""
    return date.today()


def add_months(source_date, months):
    """
    Add a number of calendar months to a date object safely.
    For example, Jan 31 + 1 month becomes Feb 28 (or Feb 29 in a leap year).
    """
    month_index = source_date.month - 1 + months
    year = source_date.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]
    day = min(source_date.day, last_day)
    return date(year, month, day)


def calculate_due_date(dob, age_days=None, age_months=None):
    """
    Calculate vaccination due date from child's date of birth.
    Uses exact calendar months if age_months > 0, otherwise adds age_days.
    """
    if age_months is not None and int(age_months) > 0:
        return add_months(dob, int(age_months))
    days = int(age_days) if age_days is not None else 0
    return dob + timedelta(days=days)


def date_to_str(d):
    """Convert date or datetime to YYYY-MM-DD string."""
    if d is None:
        return None
    if isinstance(d, datetime):
        return d.strftime("%Y-%m-%d")
    if isinstance(d, date):
        return d.strftime("%Y-%m-%d")
    return str(d)
