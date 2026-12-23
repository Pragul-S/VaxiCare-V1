"""
CSV Export Utility

Generates clean CSV strings for vaccination reports and parent vaccination history
downloads using Python's built-in csv module.
"""

import csv
import io


def generate_csv(headers, rows):
    """
    Generate a CSV string from a list of header names and a list of row sequences.
    """
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(headers)
    for row in rows:
        writer.writerow(row)
    return output.getvalue()
