import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import {
  BellIcon,
  BrandLogoIcon,
  CalendarIcon,
  ChildIcon,
  ShieldCheckIcon,
} from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage } from "../services/api";
import { formatDateTime } from "../utils/formatters";
import { isValidEmail, isValidPhone } from "../utils/validators";

export default function VerifyInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, saveSession } = useAuth();

  const initialToken = searchParams.get("token") || "";
  const initialCode = searchParams.get("code") || "";

  const [lookupCode, setLookupCode] = useState(initialCode);
  const [token, setToken] = useState(initialToken);
  const [invitation, setInvitation] = useState(null);
  const [loadingInvite, setLoadingInvite] = useState(Boolean(initialToken || initialCode));

  const [otp, setOtp] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadInvitation = (tok, cd) => {
    if (!tok && !cd) return;
    setLoadingInvite(true);
    setError("");
    api
      .get("/auth/invitation-details", {
        params: tok ? { token: tok } : { code: cd },
      })
      .then((res) => {
        const inv = res.data?.invitation;
        setInvitation(inv);
        setForm((prev) => ({
          ...prev,
          name: prev.name || inv.parent_name || "",
          email: prev.email || inv.parent_email || "",
          phone: prev.phone || inv.parent_phone || "",
        }));
      })
      .catch((err) => {
        setInvitation(null);
        setError(getErrorMessage(err, "Invalid or expired invitation."));
      })
      .finally(() => setLoadingInvite(false));
  };

  useEffect(() => {
    if (initialToken || initialCode) {
      loadInvitation(initialToken, initialCode);
    }
  }, [initialToken, initialCode]);

  const handleLookup = (e) => {
    e.preventDefault();
    if (!lookupCode.trim()) {
      setError("Please enter your invitation code.");
      return;
    }
    setToken("");
    loadInvitation("", lookupCode.trim().toUpperCase());
  };

  const handleVerifyExisting = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!otp.trim()) {
      setError("Please enter the 6-digit verification OTP.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/auth/verify-otp", {
        email: form.email || invitation?.parent_email || user?.email,
        phone: form.phone || invitation?.parent_phone || user?.phone,
        otp: otp.trim(),
        invitation_token: token || undefined,
        invitation_code: invitation?.invitation_code || lookupCode || undefined,
      });
      saveSession(res.data.access_token, res.data.user);
      navigate("/parent/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Verification failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterAndVerify = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!form.name.trim()) return setError("Full name is required.");
    if (!isValidEmail(form.email)) return setError("Please enter a valid email address.");
    if (!isValidPhone(form.phone)) return setError("Please enter a valid 10-digit mobile number.");
    if (form.password.length < 6) return setError("Password must be at least 6 characters.");
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    if (!otp.trim()) return setError("Please enter the 6-digit verification OTP.");

    setSubmitting(true);
    try {
      const res = await api.post("/auth/register", {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        otp: otp.trim(),
        invitation_token: token || undefined,
        invitation_code: invitation?.invitation_code || lookupCode || undefined,
      });
      saveSession(res.data.access_token, res.data.user);
      navigate("/parent/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Registration and verification failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestFreshOtp = async () => {
    setError("");
    setInfo("");
    try {
      const res = await api.post("/auth/request-otp", {
        email: form.email || invitation?.parent_email || user?.email,
        phone: form.phone || invitation?.parent_phone || user?.phone,
      });
      const devOtp = res.data?.otp_delivery?.dev_otp;
      setInfo(
        devOtp
          ? `A fresh 6-digit OTP was generated (Local Dev OTP: ${devOtp}).`
          : "A fresh 6-digit OTP has been sent to your registered email."
      );
    } catch (err) {
      setError(getErrorMessage(err, "Could not resend OTP."));
    }
  };

  return (
    <div className="auth-split-page">
      <section className="auth-showcase" aria-label="Secure Parent Linking">
        <div className="auth-showcase-brand">
          <BrandLogoIcon size={40} />
          <span>VaxiCare</span>
        </div>

        <div className="auth-showcase-body">
          <div className="auth-showcase-pill">
            <span className="auth-showcase-pill-dot" />
            <span>Verified Parent-Child Linking</span>
          </div>

          <h1>Verify Your Identity to Access Your Child&apos;s Records</h1>
          <p>
            For your family&apos;s privacy, VaxiCare only connects child medical
            and vaccination schedules after verifying your invitation and 6-digit
            OTP.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <ShieldCheckIcon size={18} />
              </span>
              <span>Time-Limited Hospital Invitations</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <ChildIcon size={18} />
              </span>
              <span>Secure Multi-Child Linking</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <BellIcon size={18} />
              </span>
              <span>Automated Due-Date Alerts</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <CalendarIcon size={18} />
              </span>
              <span>Instant Clinic Booking</span>
            </div>
          </div>
        </div>

        <div className="auth-showcase-footer">
          VaxiCare Healthcare Platform &bull; Privacy-First Immunization Access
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
            <h2>Parent Invitation Verification</h2>
            <p>
              Enter your hospital invitation code and 6-digit verification OTP to
              securely link your child.
            </p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {info && <div className="alert alert-info">{info}</div>}

          {!invitation && !loadingInvite && (
            <form onSubmit={handleLookup} style={{ marginBottom: "18px" }}>
              <FormInput
                label="Invitation Code"
                name="invitation_code"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="e.g. VAX-A1B2C3"
                required
              />
              <Button type="submit" variant="primary" className="btn-full">
                Verify Invitation Code
              </Button>
            </form>
          )}

          {loadingInvite && <LoadingSpinner text="Checking invitation..." />}

          {invitation && (
            <>
              <div className="invite-box">
                <div className="invite-row">
                  <strong style={{ color: "var(--slate-dark)" }}>
                    {invitation.child_name} ({invitation.child_code})
                  </strong>
                  <span className="invite-code-pill">
                    {invitation.invitation_code}
                  </span>
                </div>
                <div style={{ fontSize: "13px", color: "var(--slate)" }}>
                  Hospital: <strong>{invitation.hospital_name || "Registered Clinic"}</strong>
                  <br />
                  Contact: <strong>{invitation.masked_email}</strong> /{" "}
                  <strong>{invitation.masked_phone}</strong>
                  {invitation.expires_at && (
                    <>
                      <br />
                      Expires: <strong>{formatDateTime(invitation.expires_at)}</strong>
                    </>
                  )}
                </div>
              </div>

              {invitation.existing_account ? (
                <form onSubmit={handleVerifyExisting}>
                  <FormInput
                    label="Registered Parent Email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                  <FormInput
                    label="6-Digit Verification OTP"
                    name="otp"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    required
                  />
                  <div className="btn-row">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={submitting}
                      className="btn-full"
                    >
                      {submitting ? "Verifying..." : "Verify & Link Child"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleRequestFreshOtp}
                      className="btn-full"
                    >
                      Send Fresh OTP to Account
                    </Button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegisterAndVerify}>
                  <FormInput
                    label="Parent Full Name"
                    name="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                  <div className="form-grid">
                    <FormInput
                      label="Email Address"
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      required
                    />
                    <FormInput
                      label="Mobile Number"
                      name="phone"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-grid">
                    <FormInput
                      label="Create Password"
                      name="password"
                      type="password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="At least 6 characters"
                      required
                    />
                    <FormInput
                      label="Confirm Password"
                      name="confirmPassword"
                      type="password"
                      value={form.confirmPassword}
                      onChange={(e) =>
                        setForm({ ...form, confirmPassword: e.target.value })
                      }
                      required
                    />
                  </div>
                  <FormInput
                    label="6-Digit Invitation OTP"
                    name="otp"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP from clinic/email"
                    required
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={submitting}
                    className="btn-full"
                  >
                    {submitting
                      ? "Creating & Linking..."
                      : "Create Verified Account & Link Child"}
                  </Button>
                </form>
              )}
            </>
          )}

          <p
            style={{
              marginTop: "18px",
              textAlign: "center",
              fontSize: "13.5px",
              color: "var(--text-muted)",
            }}
          >
            Back to{" "}
            <Link to="/login" style={{ fontWeight: 600 }}>
              Sign In
            </Link>{" "}
            or{" "}
            <Link to="/register" style={{ fontWeight: 600 }}>
              Parent Registration
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
