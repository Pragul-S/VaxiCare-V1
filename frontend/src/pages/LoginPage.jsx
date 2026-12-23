import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import {
  BellIcon,
  BrandLogoIcon,
  CalendarIcon,
  HospitalIcon,
  ShieldCheckIcon,
} from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import api, { getErrorMessage } from "../services/api";

export default function LoginPage() {
  const { saveSession } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const redirectByRole = (role) => {
    if (role === "admin") navigate("/admin/dashboard");
    else if (role === "staff") navigate("/staff/dashboard");
    else navigate("/parent/dashboard");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/auth/login", { email, password });
      saveSession(res.data.access_token, res.data.user);
      redirectByRole(res.data.user.role);
    } catch (err) {
      setError(getErrorMessage(err, "Login failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError("");
  };

  return (
    <div className="auth-split-page">
      {/* LEFT: Healthcare Showcase Panel */}
      <section className="auth-showcase" aria-label="VaxiCare Platform Overview">
        <div className="auth-showcase-brand">
          <BrandLogoIcon size={40} />
          <span>VaxiCare</span>
        </div>

        <div className="auth-showcase-body">
          <div className="auth-showcase-pill">
            <span className="auth-showcase-pill-dot" />
            <span>Pediatric Immunization &amp; Hospital Care</span>
          </div>

          <h1>Protecting Every Child Through Timely Immunization</h1>
          <p>
            A trusted clinical platform connecting hospitals, pediatric care teams,
            and parents with automated UIP vaccination schedules, smart reminders,
            and seamless appointment booking.
          </p>

          {/* Clean Healthcare Vector Illustration */}
          <div className="auth-illustration-card">
            <svg
              viewBox="0 0 460 150"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{ width: "100%", height: "auto", display: "block" }}
              aria-hidden="true"
            >
              <rect x="6" y="10" width="208" height="130" rx="12" fill="rgba(255,255,255,0.96)" />
              <circle cx="38" cy="42" r="16" fill="#EEF3FD" />
              <path d="M38 33L47 37V43.5C47 49 43.2 53.3 38 55C32.8 53.3 29 49 29 43.5V37L38 33Z" fill="#2256CF" />
              <rect x="64" y="31" width="96" height="9" rx="4.5" fill="#3A4558" />
              <rect x="64" y="46" width="66" height="7" rx="3.5" fill="#94A3B8" />
              <rect x="24" y="72" width="172" height="22" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <circle cx="38" cy="83" r="5" fill="#22C55E" />
              <rect x="50" y="79" width="88" height="8" rx="4" fill="#3A4558" />
              <rect x="150" y="78" width="36" height="10" rx="5" fill="#DCFCE7" />
              <rect x="24" y="102" width="172" height="22" rx="6" fill="#FFF2EC" stroke="#FED7C3" />
              <circle cx="38" cy="113" r="5" fill="#EC4E00" />
              <rect x="50" y="109" width="96" height="8" rx="4" fill="#3A4558" />
              <rect x="154" y="108" width="32" height="10" rx="5" fill="#EC4E00" />

              <rect x="234" y="20" width="220" height="110" rx="12" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.3)" />
              <circle cx="268" cy="54" r="18" fill="#EC4E00" />
              <path d="M268 45V63M259 54H277" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
              <rect x="298" y="42" width="130" height="10" rx="5" fill="#FFFFFF" />
              <rect x="298" y="59" width="94" height="8" rx="4" fill="rgba(255,255,255,0.75)" />
              <rect x="252" y="88" width="184" height="10" rx="5" fill="rgba(255,255,255,0.25)" />
              <rect x="252" y="88" width="142" height="10" rx="5" fill="#22C55E" />
              <rect x="252" y="107" width="84" height="7" rx="3.5" fill="rgba(255,255,255,0.8)" />
            </svg>
          </div>

          <div className="auth-features">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <ShieldCheckIcon size={18} />
              </span>
              <span>Automated UIP Schedule Generation</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <BellIcon size={18} />
              </span>
              <span>Due-Date &amp; Missed Dose Alerts</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <CalendarIcon size={18} />
              </span>
              <span>Real-Time Hospital Slot Booking</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <HospitalIcon size={18} />
              </span>
              <span>Role-Based Clinical Dashboards</span>
            </div>
          </div>
        </div>

        <div className="auth-showcase-footer">
          VaxiCare Healthcare Platform &bull; Secure Clinical Immunization Records
        </div>
      </section>

      {/* RIGHT: Login Card */}
      <main className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-header">
            <div className="auth-header-mobile-brand">
              <BrandLogoIcon size={34} />
              <strong style={{ fontSize: "18px", color: "var(--slate-dark)" }}>
                Vaxi<span style={{ color: "var(--primary)" }}>Care</span>
              </strong>
            </div>
            <h2>Welcome Back</h2>
            <p>Sign in to access your VaxiCare healthcare portal</p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <FormInput
              label="Email Address"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@hospital.com"
              required
            />
            <FormInput
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />

            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="btn-full"
            >
              {submitting ? "Signing in..." : "Sign In to VaxiCare"}
            </Button>
          </form>

          <p
            style={{
              marginTop: "18px",
              textAlign: "center",
              fontSize: "13.5px",
              color: "var(--text-muted)",
            }}
          >
            New Parent?{" "}
            <Link to="/register" style={{ fontWeight: 600 }}>
              Create a Parent Account
            </Link>
          </p>

          <div className="demo-box">
            <div className="demo-box-title">
              <span>Demo Portal Accounts</span>
              <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 500 }}>
                Click to autofill
              </span>
            </div>
            <div className="demo-account-row">
              <button
                type="button"
                onClick={() => fillDemo("admin@vaxicare.com", "Admin@123")}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--primary)",
                  cursor: "pointer",
                  font: "inherit",
                  padding: 0,
                  textAlign: "left",
                }}
              >
                Admin: admin@vaxicare.com / Admin@123
              </button>
            </div>
            <div className="demo-account-row">
              <button
                type="button"
                onClick={() => fillDemo("staff@vaxicare.com", "Staff@123")}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--primary)",
                  cursor: "pointer",
                  font: "inherit",
                  padding: 0,
                  textAlign: "left",
                }}
              >
                Staff: staff@vaxicare.com / Staff@123
              </button>
            </div>
            <div className="demo-account-row">
              <button
                type="button"
                onClick={() => fillDemo("parent@vaxicare.com", "Parent@123")}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--primary)",
                  cursor: "pointer",
                  font: "inherit",
                  padding: 0,
                  textAlign: "left",
                }}
              >
                Parent: parent@vaxicare.com / Parent@123
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
