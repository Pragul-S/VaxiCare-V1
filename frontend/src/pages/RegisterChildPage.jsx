import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import { ChildIcon } from "../components/Icons";
import InvitationModal from "../components/InvitationModal";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import {
  isValidEmail,
  isValidPastOrTodayDate,
  isValidPhone,
  isValidPinCode,
} from "../utils/validators";

export default function RegisterChildPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [hospitals, setHospitals] = useState([]);
  const [form, setForm] = useState({
    child_name: "",
    date_of_birth: "",
    gender: "Male",
    blood_group: "",
    birth_weight: "",
    parent_name: "",
    father_name: "",
    mother_name: "",
    parent_phone: "",
    parent_email: "",
    address: "",
    district: "",
    state: "",
    pin_code: "",
    hospital_id: "",
    hospital_name: user?.hospital_name || "",
    doctor_name: "",
    nurse_name: user?.name || "",
    medical_notes: "",
  });
  const [childPhoto, setChildPhoto] = useState(null);
  const [birthCertificate, setBirthCertificate] = useState(null);
  const [parentCheck, setParentCheck] = useState(null);
  const [checkingParent, setCheckingParent] = useState(false);
  const [requireVerification, setRequireVerification] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get("/hospitals")
      .then((res) => {
        const list = res.data?.hospitals || [];
        setHospitals(list);
        if (list.length > 0 && !form.hospital_id) {
          const matched = list.find((h) => h.id === user?.hospital_id) || list[0];
          setForm((prev) => ({
            ...prev,
            hospital_id: matched.id,
            hospital_name: matched.name,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const checkParentAccount = (emailVal, phoneVal) => {
    if (!isValidEmail(emailVal) && !isValidPhone(phoneVal)) {
      setParentCheck(null);
      return;
    }
    setCheckingParent(true);
    api
      .post("/children/check-parent", {
        parent_email: emailVal,
        parent_phone: phoneVal,
      })
      .then((res) => setParentCheck(res.data))
      .catch(() => setParentCheck(null))
      .finally(() => setCheckingParent(false));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      checkParentAccount(form.parent_email, form.parent_phone);
    }, 400);
    return () => clearTimeout(timer);
  }, [form.parent_email, form.parent_phone]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "hospital_id") {
      const selected = hospitals.find((h) => h.id === value);
      setForm((prev) => ({
        ...prev,
        hospital_id: value,
        hospital_name: selected ? selected.name : prev.hospital_name,
      }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const validateForm = () => {
    if (!form.child_name.trim()) return "Child name is required.";
    if (!isValidPastOrTodayDate(form.date_of_birth)) {
      return "Please enter a valid date of birth (not in the future).";
    }
    if (!form.parent_name.trim() || !form.father_name.trim() || !form.mother_name.trim()) {
      return "Parent, Father, and Mother names are required.";
    }
    if (!isValidPhone(form.parent_phone)) {
      return "Please enter a valid 10-digit parent mobile number.";
    }
    if (!isValidEmail(form.parent_email)) {
      return "Please enter a valid parent email address.";
    }
    if (!form.address.trim() || !form.district.trim() || !form.state.trim()) {
      return "Address, District, and State are required.";
    }
    if (!isValidPinCode(form.pin_code)) {
      return "Please enter a valid 6-digit PIN code.";
    }
    if (!form.hospital_name.trim() || !form.doctor_name.trim() || !form.nurse_name.trim()) {
      return "Hospital, Doctor, and Nurse names are required.";
    }
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (val !== null && val !== undefined) {
          payload.append(key, val);
        }
      });
      if (requireVerification) {
        payload.append("require_verification", "true");
      }
      if (childPhoto) payload.append("child_photo", childPhoto);
      if (birthCertificate) payload.append("birth_certificate", birthCertificate);

      const res = await api.post("/children", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setSuccess(`${res.data.message} Child ID: ${res.data.child.child_id}.`);
      if (res.data.invitation) {
        setCreatedResult({
          childId: res.data.child.id,
          linkStatus: res.data.link_status,
          invitation: res.data.invitation,
        });
      } else {
        setTimeout(() => {
          navigate(`/children/${res.data.child.id}`);
        }, 1200);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to register child."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Register Child">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Pediatric Patient Enrollment
          </span>
          <h1 className="page-main-title">New Child Registration</h1>
          <p className="page-subtitle">
            Registering a child generates their UIP schedule and either links to a
            verified parent account or issues a secure time-limited parent invitation.
          </p>
        </div>
        <div className="page-header-actions">
          <Button variant="outline" onClick={() => navigate("/staff/children")}>
            <ChildIcon size={16} />
            <span>View Child Directory</span>
          </Button>
        </div>
      </section>

      <div className="panel">
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleSubmit}>
          <h3 className="form-section-title" style={{ marginTop: 0 }}>
            1. Child Information
          </h3>
          <div className="form-grid-3">
            <FormInput
              label="Child Name"
              name="child_name"
              value={form.child_name}
              onChange={handleChange}
              placeholder="Full name"
              required
            />
            <FormInput
              label="Date of Birth"
              name="date_of_birth"
              type="date"
              max={new Date().toISOString().split("T")[0]}
              value={form.date_of_birth}
              onChange={handleChange}
              required
            />
            <FormInput
              label="Gender"
              name="gender"
              as="select"
              value={form.gender}
              onChange={handleChange}
              required
              options={[
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
                { value: "Other", label: "Other" },
              ]}
            />
            <FormInput
              label="Blood Group"
              name="blood_group"
              as="select"
              value={form.blood_group}
              onChange={handleChange}
              options={[
                { value: "", label: "Select Blood Group" },
                { value: "A+", label: "A+" },
                { value: "A-", label: "A-" },
                { value: "B+", label: "B+" },
                { value: "B-", label: "B-" },
                { value: "O+", label: "O+" },
                { value: "O-", label: "O-" },
                { value: "AB+", label: "AB+" },
                { value: "AB-", label: "AB-" },
              ]}
            />
            <FormInput
              label="Birth Weight (kg)"
              name="birth_weight"
              type="number"
              step="0.1"
              min="0.5"
              max="10"
              value={form.birth_weight}
              onChange={handleChange}
              placeholder="e.g., 3.1"
            />
            <div className="form-group">
              <label className="form-label" htmlFor="child_photo">
                Child Photo (Optional)
              </label>
              <input
                id="child_photo"
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                className="form-control"
                onChange={(e) => setChildPhoto(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          <h3 className="form-section-title">2. Parent &amp; Address Information</h3>
          <div className="form-grid-3">
            <FormInput
              label="Primary Parent / Guardian Name"
              name="parent_name"
              value={form.parent_name}
              onChange={handleChange}
              required
            />
            <FormInput
              label="Father Name"
              name="father_name"
              value={form.father_name}
              onChange={handleChange}
              required
            />
            <FormInput
              label="Mother Name"
              name="mother_name"
              value={form.mother_name}
              onChange={handleChange}
              required
            />
            <FormInput
              label="Mobile Number"
              name="parent_phone"
              value={form.parent_phone}
              onChange={handleChange}
              placeholder="10-digit mobile number"
              required
            />
            <FormInput
              label="Email Address"
              name="parent_email"
              type="email"
              value={form.parent_email}
              onChange={handleChange}
              placeholder="parent@example.com"
              required
            />
            <FormInput
              label="PIN Code"
              name="pin_code"
              value={form.pin_code}
              onChange={handleChange}
              placeholder="6-digit PIN"
              required
            />
            <FormInput
              label="Address"
              name="address"
              value={form.address}
              onChange={handleChange}
              required
            />
            <FormInput
              label="District"
              name="district"
              value={form.district}
              onChange={handleChange}
              required
            />
            <FormInput
              label="State"
              name="state"
              value={form.state}
              onChange={handleChange}
              required
            />
          </div>

          {/* Live Parent Account Verification Status */}
          {(checkingParent || parentCheck) && (
            <div
              className={`alert ${
                parentCheck?.status === "verified"
                  ? "alert-success"
                  : parentCheck?.status === "unverified"
                  ? "alert-warning"
                  : "alert-info"
              }`}
              style={{ marginTop: "4px" }}
            >
              {checkingParent ? (
                <span>Checking existing parent accounts...</span>
              ) : (
                <div>
                  <strong>
                    {parentCheck.status === "verified"
                      ? `Verified Parent Account Found: ${parentCheck.parent?.name}`
                      : parentCheck.status === "unverified"
                      ? `Unverified Parent Account Found: ${parentCheck.parent?.name}`
                      : "No Existing Parent Account"}
                  </strong>
                  <div style={{ fontSize: "13px", marginTop: "4px" }}>
                    {parentCheck.message}
                    {parentCheck.parent && (
                      <span>
                        {" "}
                        ({parentCheck.parent.masked_email} / {parentCheck.parent.masked_phone})
                      </span>
                    )}
                  </div>
                  {parentCheck.status === "verified" && parentCheck.exact_both_match && (
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        marginTop: "8px",
                        fontSize: "13px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={requireVerification}
                        onChange={(e) => setRequireVerification(e.target.checked)}
                      />
                      <span>Require parent OTP confirmation before linking this child</span>
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          <h3 className="form-section-title">3. Hospital &amp; Clinical Details</h3>
          <div className="form-grid-3">
            {hospitals.length > 0 ? (
              <FormInput
                label="Hospital Name"
                name="hospital_id"
                as="select"
                value={form.hospital_id}
                onChange={handleChange}
                required
                options={hospitals.map((h) => ({
                  value: h.id,
                  label: h.name,
                }))}
              />
            ) : (
              <FormInput
                label="Hospital Name"
                name="hospital_name"
                value={form.hospital_name}
                onChange={handleChange}
                required
              />
            )}
            <FormInput
              label="Doctor Name"
              name="doctor_name"
              value={form.doctor_name}
              onChange={handleChange}
              placeholder="Dr. ..."
              required
            />
            <FormInput
              label="Nurse Name"
              name="nurse_name"
              value={form.nurse_name}
              onChange={handleChange}
              required
            />
          </div>

          <h3 className="form-section-title">4. Additional Information</h3>
          <div className="form-grid">
            <FormInput
              label="Medical Notes"
              name="medical_notes"
              as="textarea"
              value={form.medical_notes}
              onChange={handleChange}
              placeholder="Allergies, birth remarks, or special instructions"
            />
            <div className="form-group">
              <label className="form-label" htmlFor="birth_certificate">
                Birth Certificate (Optional PDF/Image)
              </label>
              <input
                id="birth_certificate"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                className="form-control"
                onChange={(e) => setBirthCertificate(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          <div className="btn-row" style={{ marginTop: "12px" }}>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Registering Child..." : "Register Child & Generate Schedule"}
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate("/staff/children")}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>

      <InvitationModal
        invitation={createdResult?.invitation}
        linkStatus={createdResult?.linkStatus}
        onClose={() => {
          const cid = createdResult?.childId;
          setCreatedResult(null);
          if (cid) navigate(`/children/${cid}`);
        }}
        primaryActionLabel="Open Child Schedule"
        onPrimaryAction={() => {
          const cid = createdResult?.childId;
          setCreatedResult(null);
          if (cid) navigate(`/children/${cid}`);
        }}
      />
    </DashboardLayout>
  );
}
