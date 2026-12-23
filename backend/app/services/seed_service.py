"""
Database Seed Service

Seeds India's Universal Immunisation Programme (UIP) official schedule into the
vaccines collection and creates an initial hospital + demo users if the database
is completely empty so the application works immediately after setup.
"""

from werkzeug.security import generate_password_hash
from app.utils.date_utils import utc_now


# Verified India Universal Immunisation Programme (UIP) National Schedule for Infants & Children
INDIA_UIP_VACCINES = [
    {
        "vaccine_name": "BCG",
        "dose_number": 1,
        "dose_label": "Birth Dose",
        "recommended_age": "At Birth",
        "age_days": 0,
        "age_months": 0,
        "description": "Protects against Tuberculosis (given intradermally at birth or as early as possible).",
        "sort_order": 1,
    },
    {
        "vaccine_name": "bOPV",
        "dose_number": 0,
        "dose_label": "Zero Dose",
        "recommended_age": "At Birth",
        "age_days": 0,
        "age_months": 0,
        "description": "Bivalent Oral Polio Vaccine birth dose.",
        "sort_order": 2,
    },
    {
        "vaccine_name": "Hepatitis B",
        "dose_number": 0,
        "dose_label": "Birth Dose",
        "recommended_age": "At Birth",
        "age_days": 0,
        "age_months": 0,
        "description": "Hepatitis B birth dose given within 24 hours of birth.",
        "sort_order": 3,
    },
    {
        "vaccine_name": "bOPV",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "6 Weeks",
        "age_days": 42,
        "age_months": 0,
        "description": "Bivalent Oral Polio Vaccine - 1st dose.",
        "sort_order": 4,
    },
    {
        "vaccine_name": "Pentavalent",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "6 Weeks",
        "age_days": 42,
        "age_months": 0,
        "description": "Protects against Diphtheria, Pertussis, Tetanus, Hepatitis B, and Hib.",
        "sort_order": 5,
    },
    {
        "vaccine_name": "fIPV",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "6 Weeks",
        "age_days": 42,
        "age_months": 0,
        "description": "Fractional Inactivated Polio Vaccine - 1st dose.",
        "sort_order": 6,
    },
    {
        "vaccine_name": "RVV",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "6 Weeks",
        "age_days": 42,
        "age_months": 0,
        "description": "Rotavirus Vaccine - protects against severe rotavirus diarrhea.",
        "sort_order": 7,
    },
    {
        "vaccine_name": "PCV",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "6 Weeks",
        "age_days": 42,
        "age_months": 0,
        "description": "Pneumococcal Conjugate Vaccine - 1st dose.",
        "sort_order": 8,
    },
    {
        "vaccine_name": "bOPV",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "10 Weeks",
        "age_days": 70,
        "age_months": 0,
        "description": "Bivalent Oral Polio Vaccine - 2nd dose.",
        "sort_order": 9,
    },
    {
        "vaccine_name": "Pentavalent",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "10 Weeks",
        "age_days": 70,
        "age_months": 0,
        "description": "Protects against Diphtheria, Pertussis, Tetanus, Hepatitis B, and Hib.",
        "sort_order": 10,
    },
    {
        "vaccine_name": "RVV",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "10 Weeks",
        "age_days": 70,
        "age_months": 0,
        "description": "Rotavirus Vaccine - 2nd dose.",
        "sort_order": 11,
    },
    {
        "vaccine_name": "bOPV",
        "dose_number": 3,
        "dose_label": "Dose 3",
        "recommended_age": "14 Weeks",
        "age_days": 98,
        "age_months": 0,
        "description": "Bivalent Oral Polio Vaccine - 3rd dose.",
        "sort_order": 12,
    },
    {
        "vaccine_name": "Pentavalent",
        "dose_number": 3,
        "dose_label": "Dose 3",
        "recommended_age": "14 Weeks",
        "age_days": 98,
        "age_months": 0,
        "description": "Protects against Diphtheria, Pertussis, Tetanus, Hepatitis B, and Hib.",
        "sort_order": 13,
    },
    {
        "vaccine_name": "fIPV",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "14 Weeks",
        "age_days": 98,
        "age_months": 0,
        "description": "Fractional Inactivated Polio Vaccine - 2nd dose.",
        "sort_order": 14,
    },
    {
        "vaccine_name": "RVV",
        "dose_number": 3,
        "dose_label": "Dose 3",
        "recommended_age": "14 Weeks",
        "age_days": 98,
        "age_months": 0,
        "description": "Rotavirus Vaccine - 3rd dose.",
        "sort_order": 15,
    },
    {
        "vaccine_name": "PCV",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "14 Weeks",
        "age_days": 98,
        "age_months": 0,
        "description": "Pneumococcal Conjugate Vaccine - 2nd dose.",
        "sort_order": 16,
    },
    {
        "vaccine_name": "MR",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "9 Months",
        "age_days": 0,
        "age_months": 9,
        "description": "Measles & Rubella Vaccine - 1st dose (9 to 12 months).",
        "sort_order": 17,
    },
    {
        "vaccine_name": "PCV",
        "dose_number": 3,
        "dose_label": "Booster",
        "recommended_age": "9 Months",
        "age_days": 0,
        "age_months": 9,
        "description": "Pneumococcal Conjugate Vaccine - Booster dose.",
        "sort_order": 18,
    },
    {
        "vaccine_name": "fIPV",
        "dose_number": 3,
        "dose_label": "Dose 3",
        "recommended_age": "9 Months",
        "age_days": 0,
        "age_months": 9,
        "description": "Fractional Inactivated Polio Vaccine - 3rd dose.",
        "sort_order": 19,
    },
    {
        "vaccine_name": "Vitamin A",
        "dose_number": 1,
        "dose_label": "Dose 1",
        "recommended_age": "9 Months",
        "age_days": 0,
        "age_months": 9,
        "description": "Vitamin A oral prophylaxis - 1st dose (1 lakh IU).",
        "sort_order": 20,
    },
    {
        "vaccine_name": "MR",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "16 Months",
        "age_days": 0,
        "age_months": 16,
        "description": "Measles & Rubella Vaccine - 2nd dose (16 to 24 months).",
        "sort_order": 21,
    },
    {
        "vaccine_name": "DPT Booster",
        "dose_number": 1,
        "dose_label": "Booster 1",
        "recommended_age": "16 Months",
        "age_days": 0,
        "age_months": 16,
        "description": "Diphtheria, Pertussis, Tetanus - 1st Booster (16 to 24 months).",
        "sort_order": 22,
    },
    {
        "vaccine_name": "bOPV",
        "dose_number": 4,
        "dose_label": "Booster",
        "recommended_age": "16 Months",
        "age_days": 0,
        "age_months": 16,
        "description": "Bivalent Oral Polio Vaccine - Booster dose (16 to 24 months).",
        "sort_order": 23,
    },
    {
        "vaccine_name": "Vitamin A",
        "dose_number": 2,
        "dose_label": "Dose 2",
        "recommended_age": "18 Months",
        "age_days": 0,
        "age_months": 18,
        "description": "Vitamin A oral prophylaxis - 2nd dose (2 lakh IU).",
        "sort_order": 24,
    },
    {
        "vaccine_name": "DPT Booster",
        "dose_number": 2,
        "dose_label": "Booster 2",
        "recommended_age": "5 Years",
        "age_days": 0,
        "age_months": 60,
        "description": "Diphtheria, Pertussis, Tetanus - 2nd Booster (5 to 6 years).",
        "sort_order": 25,
    },
    {
        "vaccine_name": "Td",
        "dose_number": 1,
        "dose_label": "10 Years Dose",
        "recommended_age": "10 Years",
        "age_days": 0,
        "age_months": 120,
        "description": "Tetanus and adult Diphtheria vaccine at 10 years.",
        "sort_order": 26,
    },
    {
        "vaccine_name": "Td",
        "dose_number": 2,
        "dose_label": "16 Years Dose",
        "recommended_age": "16 Years",
        "age_days": 0,
        "age_months": 192,
        "description": "Tetanus and adult Diphtheria vaccine at 16 years.",
        "sort_order": 27,
    },
]


def seed_initial_data(db):
    """
    Ensure default UIP vaccines, one initial hospital, and initial starter
    accounts exist when the database is initialized for the first time.
    """
    now = utc_now()

    # 1. Seed India UIP Vaccine Schedule if vaccines collection is empty
    if db.vaccines.count_documents({}) == 0:
        docs = [
            {**v, "is_active": True, "created_at": now, "updated_at": now}
            for v in INDIA_UIP_VACCINES
        ]
        db.vaccines.insert_many(docs)

    # 2. Seed initial hospital if hospitals collection is empty
    hospital = db.hospitals.find_one()
    if not hospital:
        res = db.hospitals.insert_one(
            {
                "name": "City Care Children's Hospital",
                "registration_number": "HOSP-VC-001",
                "email": "contact@citycarehospital.local",
                "phone": "9876543210",
                "address": "12 Health Avenue, MG Road",
                "district": "Bengaluru Urban",
                "state": "Karnataka",
                "pin_code": "560001",
                "available_slots": [
                    "09:00 AM",
                    "10:00 AM",
                    "11:00 AM",
                    "12:00 PM",
                    "02:00 PM",
                    "03:00 PM",
                    "04:00 PM",
                ],
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        )
        hospital_id = res.inserted_id
        hospital_name = "City Care Children's Hospital"
    else:
        hospital_id = hospital["_id"]
        hospital_name = hospital["name"]

    # 3. Seed starter Admin, Staff, and Parent accounts only if users collection is empty
    if db.users.count_documents({}) == 0:
        db.users.insert_many(
            [
                {
                    "name": "System Administrator",
                    "email": "admin@vaxicare.com",
                    "phone": "9000000001",
                    "password_hash": generate_password_hash("Admin@123"),
                    "role": "admin",
                    "hospital_id": None,
                    "hospital_name": "",
                    "is_active": True,
                    "is_verified": True,
                    "created_at": now,
                    "updated_at": now,
                },
                {
                    "name": "Nurse Priya Sharma",
                    "email": "staff@vaxicare.com",
                    "phone": "9000000002",
                    "password_hash": generate_password_hash("Staff@123"),
                    "role": "staff",
                    "hospital_id": hospital_id,
                    "hospital_name": hospital_name,
                    "is_active": True,
                    "is_verified": True,
                    "created_at": now,
                    "updated_at": now,
                },
                {
                    "name": "Ananya Verma",
                    "email": "parent@vaxicare.com",
                    "phone": "9000000003",
                    "password_hash": generate_password_hash("Parent@123"),
                    "role": "parent",
                    "hospital_id": None,
                    "hospital_name": "",
                    "is_active": True,
                    "is_verified": True,
                    "created_at": now,
                    "updated_at": now,
                },
            ]
        )
