import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import {
  BellIcon,
  BrandLogoIcon,
  CalendarIcon,
  ChildIcon,
  ShieldCheckIcon,
} from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage } from "../services/api";
import { isValidEmail, isValidPhone } from "../utils/validators";

export default function RegisterPage() {
  const { saveSession } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    address: "",
    invitation_code: "",
  });
  const [step, setStep] = useState("register"); // "register" | "verify_otp"
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!form.name.trim()) {
      setError("Full name is required.");
      return;
    }
    if (!isValidEmail(form.email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!isValidPhone(form.phone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/auth/register", {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        address: form.address,
        invitation_code: form.invitation_code.trim() || undefined,
      });

      saveSession(res.data.access_token, res.data.user);

      if (res.data.requires_verification) {
        const hint = res.data?.otp_delivery?.dev_otp || "";
        setDevOtpHint(hint);
        setInfo(
          hint
            ? `Account created! Enter the 6-digit OTP to verify your identity and link your child (Local Dev OTP: ${hint}).`
            : "Account created! Please enter the 6-digit verification OTP sent to your email."
        );
        setStep("verify_otp");
      } else {
        navigate("/parent/dashboard");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    if (!otp.trim()) {
      setError("Please enter the 6-digit verification OTP.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/auth/verify-otp", {
        email: form.email,
        phone: form.phone,
        otp: otp.trim(),
        invitation_code: form.invitation_code.trim() || undefined,
      });
      saveSession(res.data.access_token, res.data.user);
      navigate("/parent/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Invalid or expired OTP."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError("");
    setInfo("");
    try {
      const res = await api.post("/auth/request-otp", {
        email: form.email,
        phone: form.phone,
      });
      const hint = res.data?.otp_delivery?.dev_otp || "";
      setDevOtpHint(hint);
      setInfo(
        hint
          ? `New OTP generated (Local Dev OTP: ${hint}).`
          : "A new 6-digit OTP has been sent to your email."
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to resend OTP."));
    }
  };

  return (
    <div className="auth-split-page">
      <section className="auth-showcase" aria-label="Parent Portal Benefits">
        <div className="auth-showcase-brand">
          <BrandLogoIcon size={40} />
          <span>VaxiCare</span>
        </div>

        <div className="auth-showcase-body">
          <div className="auth-showcase-pill">
            <span className="auth-showcase-pill-dot" />
            <span>Parent Immunization Portal</span>
          </div>

          <h1>Stay Ahead of Every Milestone Vaccine</h1>
          <p>
            Register using the email or mobile number recorded at your hospital
            and verify your identity with OTP or your clinic invitation code to
            securely link your child&apos;s schedule.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <ChildIcon size={18} />
              </span>
              <span>Verified Child Profile Linking</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <BellIcon size={18} />
              </span>
              <span>Timely Vaccination Reminders</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <CalendarIcon size={18} />
              </span>
              <span>Book Clinic Appointments Online</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <ShieldCheckIcon size={18} />
              </span>
              <span>OTP Protected Family Access</span>
            </div>
          </div>
        </div>

        <div className="auth-showcase-footer">
          VaxiCare Healthcare Platform &bull; Trusted Pediatric Care
        </div>
      </section>

      <main className="auth-form-panel">
        <div className="auth-card auth-card-wide">
          <div className="auth-header">
            <div className="auth-header-mobile-brand">
              <BrandLogoIcon size={34} />
              <strong style={{ fontSize: "18px", color: "var(--slate-dark)" }}>
                Vaxi<span style={{ color: "var(--primary)" }}>Care</span>
              </strong>
            </div>
            <h2>
              {step === "register" ? "Parent Registration" : "Verify Parent Identity"}
            </h2>
            <p>
              {step === "register"
                ? "Register with your hospital email or mobile number. Have an invitation link?"
                : "Enter the 6-digit OTP to verify your account and link registered children."}
            </p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {info && <div className="alert alert-info">{info}</div>}

          {step === "register" ? (
            <form onSubmit={handleSubmit}>
              <FormInput
                label="Full Name"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Parent full name"
                required
              />
              <div className="form-grid">
                <FormInput
                  label="Email Address"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="parent@example.com"
                  required
                />
                <FormInput
                  label="Mobile Number"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  required
                />
              </div>
              <div className="form-grid">
                <FormInput
                  label="Hospital Invitation Code (Optional)"
                  name="invitation_code"
                  value={form.invitation_code}
                  onChange={handleChange}
                  placeholder="e.g. VAX-A1B2C3"
                />
                <FormInput
                  label="Address (Optional)"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Residential address"
                />
              </div>
              <div className="form-grid">
                <FormInput
                  label="Password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="At least 6 characters"
                  required
                />
                <FormInput
                  label="Confirm Password"
                  name="confirmPassword"
                  type="password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter password"
                  required
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={submitting}
                className="btn-full"
              >
                {submitting ? "Creating Account..." : "Register & Continue to Verification"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp}>
              <FormInput
                label="6-Digit Verification OTP"
                name="otp"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder={devOtpHint ? `Enter ${devOtpHint}` : "Enter 6-digit OTP"}
                required
              />
              <FormInput
                label="Hospital Invitation Code (Optional)"
                name="invitation_code"
                value={form.invitation_code}
                onChange={handleChange}
                placeholder="e.g. VAX-A1B2C3"
              />
              <div className="btn-row">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                  className="btn-full"
                >
                  {submitting ? "Verifying..." : "Verify & Go to Dashboard"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResendOtp}
                  className="btn-full"
                >
                  Resend OTP
                </Button>
              </div>
            </form>
          )}

          <p
            style={{
              marginTop: "18px",
              textAlign: "center",
              fontSize: "13.5px",
              color: "var(--text-muted)",
            }}
          >
            Have an invitation link or code?{" "}
            <Link to="/verify-invitation" style={{ fontWeight: 600 }}>
              Verify Invitation
            </Link>{" "}
            &bull; Already registered?{" "}
            <Link to="/login" style={{ fontWeight: 600 }}>
              Sign In
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
