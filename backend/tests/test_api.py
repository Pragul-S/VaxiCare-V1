"""
Comprehensive Automated Integration Tests for VaxiCare Backend

Tests run directly against Flask + PyMongo + real MongoDB using an isolated
test database ('vaxicare_test') that is cleaned before and after the suite.
"""

from datetime import date, timedelta
import io
import os
import shutil
import sys
import tempfile
import pytest

# Ensure backend directory is importable
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
import app.extensions as ext
from app.services.reminder_service import run_reminder_check


@pytest.fixture(scope="module")
def app_ctx():
    """Create a Flask test app connected to an isolated MongoDB test database."""
    test_db_name = "vaxicare_test"
    upload_dir = tempfile.mkdtemp(prefix="vaxicare_test_uploads_")
    app = create_app(
        {
            "TESTING": True,
            "ENABLE_SCHEDULER": False,
            "MONGO_DB_NAME": test_db_name,
            "UPLOAD_FOLDER": upload_dir,
        }
    )
    # Reset and re-initialize clean test DB
    ext.mongo_client.drop_database(test_db_name)

    app = create_app(
        {
            "TESTING": True,
            "ENABLE_SCHEDULER": False,
            "MONGO_DB_NAME": test_db_name,
            "UPLOAD_FOLDER": upload_dir,
        }
    )
    yield app
    ext.mongo_client.drop_database(test_db_name)
    shutil.rmtree(upload_dir, ignore_errors=True)


@pytest.fixture()
def client(app_ctx):
    return app_ctx.test_client()


def _login(client, email, password):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.get_json()
    return res.get_json()["access_token"]


def _auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_health_and_seeded_data(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["database"] == "connected"

    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")
    vax_res = client.get("/api/vaccines", headers=_auth_header(staff_token))
    assert vax_res.status_code == 200
    vaccines = vax_res.get_json()["vaccines"]
    assert len(vaccines) == 27
    names = {v["vaccine_name"] for v in vaccines}
    assert {"BCG", "bOPV", "Hepatitis B", "Pentavalent", "fIPV", "RVV", "PCV", "MR", "DPT Booster", "Td", "Vitamin A"}.issubset(names)


def test_rbac_and_auth_flows(client):
    # Invalid password rejected
    bad = client.post("/api/auth/login", json={"email": "staff@vaxicare.com", "password": "wrong"})
    assert bad.status_code == 401

    # Unauthenticated request rejected
    unauth = client.get("/api/children")
    assert unauth.status_code == 401

    # Parent registration + OTP verification
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Rohan Kapoor",
            "email": "rohan.parent@example.com",
            "phone": "9876501234",
            "password": "Password123",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.get_json()
    assert reg_data["requires_verification"] is True
    dev_otp = reg_data["otp_delivery"]["dev_otp"]

    ver = client.post(
        "/api/auth/verify-otp",
        json={"email": "rohan.parent@example.com", "otp": dev_otp},
    )
    assert ver.status_code == 200, ver.get_json()
    parent_token = ver.get_json()["access_token"]
    assert ver.get_json()["user"]["is_verified"] is True

    # Parent cannot register a child or access admin users
    assert (
        client.post(
            "/api/children",
            headers=_auth_header(parent_token),
            json={"child_name": "Test"},
        ).status_code
        == 403
    )
    assert (
        client.get("/api/users", headers=_auth_header(parent_token)).status_code == 403
    )

    # Staff cannot access admin user creation
    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")
    assert (
        client.get("/api/users", headers=_auth_header(staff_token)).status_code == 403
    )


def test_child_registration_schedule_calculation_and_crud(client):
    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")
    parent_token = _login(client, "rohan.parent@example.com", "Password123")
    other_parent_token = _login(client, "parent@vaxicare.com", "Parent@123")

    # Register a child born 41 days ago so 6-week (42 days) doses are due in 1 day!
    dob_dt = date.today() - timedelta(days=41)
    dob_str = dob_dt.strftime("%Y-%m-%d")

    payload = {
        "child_name": "Aarav Kapoor",
        "date_of_birth": dob_str,
        "gender": "Male",
        "blood_group": "O+",
        "birth_weight": 3.2,
        "parent_name": "Rohan Kapoor",
        "father_name": "Rohan Kapoor",
        "mother_name": "Meera Kapoor",
        "parent_phone": "9876501234",
        "parent_email": "rohan.parent@example.com",
        "address": "45 Park Lane",
        "district": "Bengaluru Urban",
        "state": "Karnataka",
        "pin_code": "560002",
        "hospital_name": "City Care Children's Hospital",
        "doctor_name": "Dr. Arvind Rao",
        "nurse_name": "Nurse Priya Sharma",
        "medical_notes": "Healthy newborn",
    }

    res = client.post("/api/children", json=payload, headers=_auth_header(staff_token))
    assert res.status_code == 201, res.get_json()
    child = res.get_json()["child"]
    assert child["child_id"].startswith("VAX-")
    assert res.get_json()["scheduled_doses"] == 27

    child_oid = child["id"]

    # Linked parent can see the child; unrelated parent cannot
    p_res = client.get(f"/api/children/{child_oid}", headers=_auth_header(parent_token))
    assert p_res.status_code == 200
    vaccinations = p_res.get_json()["vaccinations"]
    assert len(vaccinations) == 27

    # Verify automatic schedule due dates: BCG (At Birth = DOB), Pentavalent-1 (6 Weeks = DOB + 42 days)
    bcg = next(v for v in vaccinations if v["vaccine_name"] == "BCG")
    penta1 = next(
        v for v in vaccinations if v["vaccine_name"] == "Pentavalent" and v["dose_number"] == 1
    )
    assert bcg["due_date"] == dob_str
    assert bcg["status"] == "Overdue"
    assert penta1["due_date"] == (dob_dt + timedelta(days=42)).strftime("%Y-%m-%d")
    assert penta1["status"] == "Upcoming"

    # Unrelated parent gets 403
    assert (
        client.get(
            f"/api/children/{child_oid}", headers=_auth_header(other_parent_token)
        ).status_code
        == 403
    )

    # Parent cannot mark vaccination complete
    assert (
        client.put(
            f"/api/vaccinations/{bcg['id']}/complete",
            headers=_auth_header(parent_token),
            json={"completed_date": date.today().strftime("%Y-%m-%d")},
        ).status_code
        == 403
    )

    # Staff marks BCG as Completed
    comp = client.put(
        f"/api/vaccinations/{bcg['id']}/complete",
        headers=_auth_header(staff_token),
        json={
            "completed_date": date.today().strftime("%Y-%m-%d"),
            "doctor": "Dr. Arvind Rao",
            "remarks": "Given on left upper arm",
        },
    )
    assert comp.status_code == 200
    assert comp.get_json()["vaccination"]["status"] == "Completed"

    # Verify status remains Completed even after dashboard/child sync runs
    after_sync = client.get(f"/api/children/{child_oid}", headers=_auth_header(parent_token))
    assert after_sync.status_code == 200
    bcg_after = next(v for v in after_sync.get_json()["vaccinations"] if v["vaccine_name"] == "BCG")
    assert bcg_after["status"] == "Completed"
    assert after_sync.get_json()["child"]["completed_doses"] == 1

    # Staff updates child info
    upd = client.put(
        f"/api/children/{child_oid}",
        headers=_auth_header(staff_token),
        json={"medical_notes": "Updated medical note"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["child"]["medical_notes"] == "Updated medical note"

    # Search, filter, sort, pagination
    lst = client.get(
        "/api/children?search=Aarav&sort=desc&page=1&limit=5",
        headers=_auth_header(staff_token),
    )
    assert lst.status_code == 200
    assert lst.get_json()["pagination"]["total"] >= 1


def test_reminders_and_no_duplicates(app_ctx, client):
    # Run reminder check: Aarav has overdue birth doses & 6-week doses due in 1 day
    first_run = run_reminder_check(app_ctx)
    assert first_run["notifications_created"] > 0

    # Running a second time must create 0 duplicate reminders
    second_run = run_reminder_check(app_ctx)
    assert second_run["notifications_created"] == 0

    parent_token = _login(client, "rohan.parent@example.com", "Password123")
    n_res = client.get("/api/notifications", headers=_auth_header(parent_token))
    assert n_res.status_code == 200
    notifs = n_res.get_json()["notifications"]
    assert len(notifs) > 0
    assert any(
        "Your child's vaccination is due soon. Please contact your hospital to schedule an appointment."
        in n["message"]
        for n in notifs
    )

    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")
    sn_res = client.get("/api/notifications", headers=_auth_header(staff_token))
    assert sn_res.status_code == 200
    assert any(
        "Vaccination follow-up required. Please contact the parent." in n["message"]
        for n in sn_res.get_json()["notifications"]
    )


def test_appointments_and_duplicate_slot_prevention(client):
    parent_token = _login(client, "rohan.parent@example.com", "Password123")
    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")

    child = client.get("/api/children", headers=_auth_header(parent_token)).get_json()["children"][0]
    hospital = client.get("/api/hospitals", headers=_auth_header(parent_token)).get_json()["hospitals"][0]

    appt_date = (date.today() + timedelta(days=2)).strftime("%Y-%m-%d")

    # Book first appointment
    book = client.post(
        "/api/appointments",
        headers=_auth_header(parent_token),
        json={
            "child_id": child["id"],
            "hospital_id": hospital["id"],
            "appointment_date": appt_date,
            "appointment_time": "10:00 AM",
            "vaccine_name": "Pentavalent Dose 1",
        },
    )
    assert book.status_code == 201
    appt_id = book.get_json()["appointment"]["id"]

    # Duplicate booking for same hospital + date + time must fail with 409
    dup = client.post(
        "/api/appointments",
        headers=_auth_header(parent_token),
        json={
            "child_id": child["id"],
            "hospital_id": hospital["id"],
            "appointment_date": appt_date,
            "appointment_time": "10:00 AM",
        },
    )
    assert dup.status_code == 409

    # Staff confirms appointment
    conf = client.put(
        f"/api/appointments/{appt_id}/confirm", headers=_auth_header(staff_token)
    )
    assert conf.status_code == 200
    assert conf.get_json()["appointment"]["status"] == "Confirmed"

    # Staff completes appointment
    comp = client.put(
        f"/api/appointments/{appt_id}/complete", headers=_auth_header(staff_token)
    )
    assert comp.status_code == 200
    assert comp.get_json()["appointment"]["status"] == "Completed"


def test_reports_csv_and_admin_endpoints(client):
    admin_token = _login(client, "admin@vaxicare.com", "Admin@123")
    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")

    # Admin dashboard
    ad = client.get("/api/reports/dashboard", headers=_auth_header(admin_token))
    assert ad.status_code == 200
    assert ad.get_json()["summary"]["total_children"] >= 1

    # Reports summary & CSV export
    rep = client.get("/api/reports/summary", headers=_auth_header(staff_token))
    assert rep.status_code == 200
    assert len(rep.get_json()["vaccine_statistics"]) > 0

    csv_res = client.get("/api/reports/export", headers=_auth_header(staff_token))
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type
    assert "Vaccine Name" in csv_res.get_data(as_text=True)

    # Admin adds a hospital
    hosp = client.post(
        "/api/hospitals",
        headers=_auth_header(admin_token),
        json={
            "name": "Sunrise Pediatric Center",
            "phone": "9876511111",
            "address": "100 Ring Road",
            "district": "Mysuru",
            "state": "Karnataka",
            "pin_code": "570001",
        },
    )
    assert hosp.status_code == 201


def test_parent_child_linking_workflow(client):
    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")
    other_parent_token = _login(client, "parent@vaxicare.com", "Parent@123")
    dob_str = (date.today() - timedelta(days=20)).strftime("%Y-%m-%d")

    # 1. Check parent account before registering child
    chk1 = client.post(
        "/api/children/check-parent",
        headers=_auth_header(staff_token),
        json={"parent_email": "kavya.parent@example.com", "parent_phone": "9812345670"},
    )
    assert chk1.status_code == 200
    assert chk1.get_json()["status"] == "not_found"

    # 2. Nurse registers Child 1 when no parent account exists -> Pending + Invitation
    reg_child1 = client.post(
        "/api/children",
        headers=_auth_header(staff_token),
        json={
            "child_name": "Diya Nair",
            "date_of_birth": dob_str,
            "gender": "Female",
            "parent_name": "Kavya Nair",
            "father_name": "Vikram Nair",
            "mother_name": "Kavya Nair",
            "parent_phone": "9812345670",
            "parent_email": "kavya.parent@example.com",
            "address": "12 Lake View",
            "district": "Bengaluru Urban",
            "state": "Karnataka",
            "pin_code": "560003",
            "hospital_name": "City Care Children's Hospital",
            "doctor_name": "Dr. Meena Rao",
            "nurse_name": "Nurse Priya Sharma",
        },
    )
    assert reg_child1.status_code == 201, reg_child1.get_json()
    c1_data = reg_child1.get_json()
    assert c1_data["link_status"] == "Pending"
    assert c1_data["child"]["parent_id"] is None
    assert c1_data["invitation"]["invitation_code"].startswith("VAX-")
    c1_id = c1_data["child"]["id"]
    first_token = c1_data["invitation"]["invitation_token"]

    # Public invitation details lookup works cleanly with masked info
    inv_details = client.get(f"/api/auth/invitation-details?token={first_token}")
    assert inv_details.status_code == 200
    assert inv_details.get_json()["invitation"]["child_name"] == "Diya Nair"

    # 3. Parent registers WITHOUT verifying OTP yet -> unverified; child moves to Verification Required
    p_reg = client.post(
        "/api/auth/register",
        json={
            "name": "Kavya Nair",
            "email": "kavya.parent@example.com",
            "phone": "9812345670",
            "password": "Kavya@123",
        },
    )
    assert p_reg.status_code == 201
    assert p_reg.get_json()["requires_verification"] is True
    assert p_reg.get_json()["user"]["is_verified"] is False
    unverified_token = p_reg.get_json()["access_token"]

    # Unverified parent sees 0 children and gets 403 on direct child access
    assert client.get("/api/children", headers=_auth_header(unverified_token)).get_json()["children"] == []
    assert client.get(f"/api/children/{c1_id}", headers=_auth_header(unverified_token)).status_code == 403
    unverified_dash = client.get("/api/reports/dashboard", headers=_auth_header(unverified_token)).get_json()
    assert unverified_dash["is_verified"] is False
    assert unverified_dash["children"] == []

    # 4. Staff checks parent -> unverified; staff CANNOT link child to unverified parent
    chk2 = client.post(
        "/api/children/check-parent",
        headers=_auth_header(staff_token),
        json={"parent_email": "kavya.parent@example.com", "parent_phone": "9812345670"},
    )
    assert chk2.get_json()["status"] == "unverified"

    bad_link = client.post(
        f"/api/children/{c1_id}/link-parent",
        headers=_auth_header(staff_token),
        json={"parent_email": "kavya.parent@example.com"},
    )
    assert bad_link.status_code == 400

    # 5. Staff resends invitation -> Verification Required + fresh code/OTP
    resend = client.post(
        f"/api/children/{c1_id}/resend-invitation",
        headers=_auth_header(staff_token),
    )
    assert resend.status_code == 200
    assert resend.get_json()["link_status"] == "Verification Required"
    new_code = resend.get_json()["invitation"]["invitation_code"]
    new_otp = resend.get_json()["invitation"]["dev_otp"]

    # Wrong OTP fails
    bad_verify = client.post(
        "/api/auth/verify-otp",
        json={"email": "kavya.parent@example.com", "invitation_code": new_code, "otp": "000000"},
    )
    assert bad_verify.status_code == 400

    # 6. Parent verifies with valid invitation code + OTP -> verified & linked
    ok_verify = client.post(
        "/api/auth/verify-otp",
        json={"email": "kavya.parent@example.com", "invitation_code": new_code, "otp": new_otp},
    )
    assert ok_verify.status_code == 200, ok_verify.get_json()
    assert ok_verify.get_json()["user"]["is_verified"] is True
    assert ok_verify.get_json()["linked_children_count"] == 1

    # 7. Parent logs in -> sees Diya in dashboard & child list; unrelated parent cannot access
    kavya_token = _login(client, "kavya.parent@example.com", "Kavya@123")
    p_dash = client.get("/api/reports/dashboard", headers=_auth_header(kavya_token)).get_json()
    assert p_dash["is_verified"] is True
    assert len(p_dash["children"]) == 1
    assert p_dash["children"][0]["child_name"] == "Diya Nair"
    assert client.get(f"/api/children/{c1_id}", headers=_auth_header(other_parent_token)).status_code == 403

    # 8. Nurse registers Child 2 for the same verified parent -> linked & multiple children supported
    reg_child2 = client.post(
        "/api/children",
        headers=_auth_header(staff_token),
        json={
            "child_name": "Arjun Nair",
            "date_of_birth": dob_str,
            "gender": "Male",
            "parent_name": "Kavya Nair",
            "father_name": "Vikram Nair",
            "mother_name": "Kavya Nair",
            "parent_phone": "9812345670",
            "parent_email": "kavya.parent@example.com",
            "address": "12 Lake View",
            "district": "Bengaluru Urban",
            "state": "Karnataka",
            "pin_code": "560003",
            "hospital_name": "City Care Children's Hospital",
            "doctor_name": "Dr. Meena Rao",
            "nurse_name": "Nurse Priya Sharma",
        },
    )
    assert reg_child2.status_code == 201
    assert reg_child2.get_json()["link_status"] == "Linked"

    p_dash_multi = client.get("/api/reports/dashboard", headers=_auth_header(kavya_token)).get_json()
    assert p_dash_multi["summary"]["total_children"] == 2
    assert {c["child_name"] for c in p_dash_multi["children"]} == {"Diya Nair", "Arjun Nair"}


def test_uploads_authentication_authorization_and_path_traversal(client):
    staff_token = _login(client, "staff@vaxicare.com", "Staff@123")
    admin_token = _login(client, "admin@vaxicare.com", "Admin@123")
    owner_parent_token = _login(client, "rohan.parent@example.com", "Password123")
    other_parent_token = _login(client, "parent@vaxicare.com", "Parent@123")

    # Create an unverified parent account to verify they cannot access uploads
    unverified_reg = client.post(
        "/api/auth/register",
        json={
            "name": "Unverified Parent",
            "email": "unverified.upload@example.com",
            "phone": "9811122233",
            "password": "Password123",
        },
    )
    assert unverified_reg.status_code == 201
    unverified_token = unverified_reg.get_json()["access_token"]

    dob_str = (date.today() - timedelta(days=10)).strftime("%Y-%m-%d")
    form_data = {
        "child_name": "Tara Kapoor",
        "date_of_birth": dob_str,
        "gender": "Female",
        "parent_name": "Rohan Kapoor",
        "father_name": "Rohan Kapoor",
        "mother_name": "Meera Kapoor",
        "parent_phone": "9876501234",
        "parent_email": "rohan.parent@example.com",
        "address": "45 Park Lane",
        "district": "Bengaluru Urban",
        "state": "Karnataka",
        "pin_code": "560002",
        "hospital_name": "City Care Children's Hospital",
        "doctor_name": "Dr. Arvind Rao",
        "nurse_name": "Nurse Priya Sharma",
        "child_photo": (io.BytesIO(b"fake-jpg-bytes"), "baby.jpg"),
        "birth_certificate": (io.BytesIO(b"%PDF-1.4 sample"), "cert.pdf"),
    }

    reg_res = client.post(
        "/api/children",
        data=form_data,
        content_type="multipart/form-data",
        headers=_auth_header(staff_token),
    )
    assert reg_res.status_code == 201, reg_res.get_json()
    child = reg_res.get_json()["child"]
    photo_path = child["child_photo"]
    cert_path = child["birth_certificate"]
    assert photo_path.startswith("photos/")
    assert cert_path.startswith("certificates/")

    # 1. Unauthenticated requests must receive 401
    assert client.get(f"/api/uploads/{photo_path}").status_code == 401
    assert client.get(f"/api/uploads/{cert_path}").status_code == 401

    # 2. Invalid JWT token must receive 401
    assert (
        client.get(
            f"/api/uploads/{photo_path}",
            headers={"Authorization": "Bearer invalid.jwt.token"},
        ).status_code
        == 401
    )

    # 3. Path traversal and hidden dotfile requests must be rejected (403)
    for bad_path in [
        "../.env",
        "photos/../../.env",
        "..\\app\\config.py",
        ".gitkeep",
    ]:
        resp = client.get(f"/api/uploads/{bad_path}", headers=_auth_header(staff_token))
        assert resp.status_code == 403, (bad_path, resp.status_code, resp.get_json())

    # 4. Unrelated parent and unverified parent must receive 403
    assert (
        client.get(
            f"/api/uploads/{photo_path}", headers=_auth_header(other_parent_token)
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/uploads/{cert_path}", headers=_auth_header(other_parent_token)
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/uploads/{photo_path}", headers=_auth_header(unverified_token)
        ).status_code
        == 403
    )

    # 5. Linked verified parent can download their own child's files (200)
    owner_photo = client.get(
        f"/api/uploads/{photo_path}", headers=_auth_header(owner_parent_token)
    )
    assert owner_photo.status_code == 200
    assert owner_photo.data == b"fake-jpg-bytes"

    owner_cert = client.get(
        f"/api/uploads/{cert_path}", headers=_auth_header(owner_parent_token)
    )
    assert owner_cert.status_code == 200
    assert owner_cert.data == b"%PDF-1.4 sample"

    # 6. Staff and Admin can access uploaded files (200) and get 404 on missing files
    staff_doc = client.get(
        f"/api/uploads/{cert_path}", headers=_auth_header(staff_token)
    )
    assert staff_doc.status_code == 200
    assert staff_doc.data == b"%PDF-1.4 sample"

    admin_doc = client.get(
        f"/api/uploads/{photo_path}", headers=_auth_header(admin_token)
    )
    assert admin_doc.status_code == 200
    assert admin_doc.data == b"fake-jpg-bytes"

    assert (
        client.get(
            "/api/uploads/photos/does-not-exist.jpg", headers=_auth_header(staff_token)
        ).status_code
        == 404
    )
