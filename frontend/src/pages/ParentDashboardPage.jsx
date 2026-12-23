import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import DashboardCard from "../components/DashboardCard";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChildIcon,
  ClockIcon,
  DownloadIcon,
  PlusIcon,
  ShieldCheckIcon,
  SyringeIcon,
} from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate } from "../utils/formatters";

export default function ParentDashboardPage() {
  const { user, saveSession, updateUser } = useAuth();
  const [data, setData] = useState(null);
  const [completedList, setCompletedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // OTP Verification state for unverified parent accounts
  const [otpInput, setOtpInput] = useState("");
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [verifying, setVerifying] = useState(false);

  // Claim additional child modal for verified parents
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimCode, setClaimCode] = useState("");
  const [claimOtp, setClaimOtp] = useState("");

  const loadParentData = () => {
    setLoading(true);
    Promise.all([
      api.get("/reports/dashboard"),
      api.get("/vaccinations", { params: { status: "Completed" } }),
    ])
      .then(([dashRes, compRes]) => {
        setData(dashRes.data);
        setCompletedList((compRes.data?.vaccinations || []).slice(0, 8));
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadParentData();
  }, []);

  const handleRequestOtp = async () => {
    setError("");
    setInfo("");
    try {
      const res = await api.post("/auth/request-otp", {
        email: user?.email,
        phone: user?.phone,
      });
      const devOtp = res.data?.otp_delivery?.dev_otp;
      setInfo(
        devOtp
          ? `Verification OTP generated (Local Dev OTP: ${devOtp}).`
          : "A 6-digit verification OTP has been sent to your registered email."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleVerifyAccount = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!otpInput.trim()) {
      setError("Please enter the 6-digit verification OTP.");
      return;
    }
    setVerifying(true);
    try {
      const res = await api.post("/auth/verify-otp", {
        email: user?.email,
        phone: user?.phone,
        otp: otpInput.trim(),
        invitation_code: inviteCodeInput.trim() || undefined,
      });
      saveSession(res.data.access_token, res.data.user);
      setInfo(res.data.message);
      setOtpInput("");
      setInviteCodeInput("");
      loadParentData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleClaimAdditionalChild = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setVerifying(true);
    try {
      const res = await api.post("/auth/accept-invitation", {
        invitation_code: claimCode.trim(),
        otp: claimOtp.trim(),
      });
      updateUser(res.data.user);
      setInfo(res.data.message);
      setClaimOpen(false);
      setClaimCode("");
      setClaimOtp("");
      loadParentData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleDownloadCsv = async (childId, childCode) => {
    try {
      const res = await api.get(`/vaccinations/child/${childId}/export`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${childCode || "vaccination"}_history.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to download vaccination history."));
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Parent Dashboard">
        <LoadingSpinner text="Loading your child's vaccination records..." />
      </DashboardLayout>
    );
  }

  const isVerified = data?.is_verified !== false && user?.is_verified !== false;
  const summary = data?.summary || {};
  const children = data?.children || [];
  const nextVac = data?.next_vaccination;
  const missedList = data?.missed_list || [];
  const progress = summary.vaccination_progress ?? 0;

  return (
    <DashboardLayout title="Parent Dashboard">
      {error && <div className="alert alert-error">{error}</div>}
      {info && <div className="alert alert-success">{info}</div>}

      {/* Welcoming Parent Header */}
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Family Immunization Portal
          </span>
          <h1 className="page-main-title">
            Welcome, {user?.name || "Parent"}
          </h1>
          <p className="page-subtitle">
            Keep track of your child&apos;s immunization milestones, upcoming due
            dates, and hospital appointments in one place.
          </p>
        </div>

        {isVerified && (
          <div className="page-header-actions">
            <Button variant="outline" onClick={() => setClaimOpen(true)}>
              <PlusIcon size={15} />
              <span>Link Child via Code</span>
            </Button>
            <Link to="/appointments">
              <Button variant="primary">
                <CalendarIcon size={16} />
                <span>Book Appointment</span>
              </Button>
            </Link>
          </div>
        )}
      </section>

      {/* Unverified Parent Gate */}
      {!isVerified ? (
        <div className="panel" style={{ borderLeft: "5px solid var(--accent)" }}>
          <div className="panel-header">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <ShieldCheckIcon size={22} />
              <div>
                <h2 className="panel-title">Verify Your Identity to Link Your Child</h2>
                <p className="panel-subtitle">
                  Your account is currently unverified. Verify with a 6-digit OTP to
                  securely unlock your child&apos;s vaccination records.
                </p>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={handleRequestOtp}>
              Send 6-Digit OTP
            </Button>
          </div>

          <form onSubmit={handleVerifyAccount}>
            <div className="form-grid">
              <FormInput
                label="6-Digit Verification OTP"
                name="otp"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Enter 6-digit OTP"
                required
              />
              <FormInput
                label="Hospital Invitation Code (Optional)"
                name="invitation_code"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="e.g. VAX-A1B2C3"
              />
            </div>
            <Button type="submit" variant="primary" disabled={verifying}>
              {verifying ? "Verifying..." : "Verify Identity & Link Child"}
            </Button>
          </form>
        </div>
      ) : (
        <>
          {/* Prominent Next Vaccination Spotlight */}
          {nextVac ? (
            <div className="next-vax-banner">
              <div>
                <span className="next-vax-badge">Next Recommended Vaccination</span>
                <h2 style={{ fontSize: "20px", fontWeight: 800, color: "var(--slate-dark)" }}>
                  {nextVac.vaccine_name} &mdash; {nextVac.dose_label}
                </h2>
                <p style={{ fontSize: "14px", color: "var(--slate)", marginTop: "4px" }}>
                  Child: <strong>{nextVac.child_name}</strong> &bull; Due Date:{" "}
                  <strong>{formatDate(nextVac.due_date)}</strong> &bull;{" "}
                  <StatusBadge status={nextVac.status} />
                </p>
              </div>
              <div className="btn-row">
                <Link to="/appointments">
                  <Button variant="accent">Schedule Clinic Visit</Button>
                </Link>
                <Link to={`/children/${nextVac.child_id}`}>
                  <Button variant="outline">Child Schedule</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="next-vax-banner clear">
              <div>
                <span
                  className="next-vax-badge"
                  style={{ color: "var(--success-text)", borderColor: "#BBF7D0" }}
                >
                  Immunization Status
                </span>
                <h2 style={{ fontSize: "19px", fontWeight: 700, color: "var(--slate-dark)" }}>
                  All Scheduled Vaccinations Are Up to Date
                </h2>
                <p style={{ fontSize: "13.5px", color: "var(--slate)", marginTop: "4px" }}>
                  No pending or overdue vaccination doses are currently due.
                </p>
              </div>
              <Link to="/parent/schedule">
                <Button variant="outline">View Immunization History</Button>
              </Link>
            </div>
          )}

          {/* Overall Vaccination Progress */}
          <div className="panel" style={{ padding: "18px 24px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
                marginBottom: "10px",
              }}
            >
              <div>
                <strong style={{ fontSize: "15px", color: "var(--slate-dark)" }}>
                  Overall Vaccination Progress
                </strong>
                <span style={{ fontSize: "13px", color: "var(--text-muted)", marginLeft: "10px" }}>
                  {summary.completed_vaccinations ?? 0} of {summary.total_vaccinations ?? 0} scheduled doses completed
                </span>
              </div>
              <span style={{ fontSize: "15px", fontWeight: 800, color: "var(--primary)" }}>
                {progress}% Completed
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {/* Summary Cards */}
          <div className="cards-grid">
            <DashboardCard
              label="Linked Children"
              value={summary.total_children ?? 0}
              tone="blue"
              icon={<ChildIcon size={20} />}
            />
            <DashboardCard
              label="Next Vaccination"
              value={nextVac ? nextVac.vaccine_name : "All Done"}
              subtitle={nextVac ? `Due ${formatDate(nextVac.due_date)}` : "No pending doses"}
              tone="orange"
              icon={<SyringeIcon size={20} />}
            />
            <DashboardCard
              label="Upcoming Schedule"
              value={summary.upcoming_vaccinations ?? 0}
              tone="yellow"
              icon={<ClockIcon size={20} />}
            />
            <DashboardCard
              label="Completed Vaccinations"
              value={summary.completed_vaccinations ?? 0}
              tone="green"
              icon={<CheckCircleIcon size={20} />}
            />
            <DashboardCard
              label="Missed Vaccinations"
              value={summary.missed_vaccinations ?? 0}
              tone="red"
              icon={<AlertTriangleIcon size={20} />}
            />
          </div>

          {/* Child Profile Cards */}
          <div className="panel">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Linked Child Profiles ({children.length})</h3>
                <p className="panel-subtitle">
                  Select a child to inspect their full immunization timeline or download records
                </p>
              </div>
              <Link to="/parent/children">
                <Button size="sm" variant="outline">
                  View All Children
                </Button>
              </Link>
            </div>

            {children.length === 0 ? (
              <div className="empty-state">
                No children are linked to your account yet. If your hospital gave you an
                invitation code, click <strong>Link Child via Code</strong> above.
              </div>
            ) : (
              <div className="child-cards-grid">
                {children.map((c) => {
                  const initials = (c.child_name || "C").slice(0, 1).toUpperCase();
                  return (
                    <div key={c.id} className="child-profile-card">
                      <div className="child-card-top">
                        <div className="child-card-identity">
                          <div className="child-avatar">{initials}</div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: "15.5px", color: "var(--slate-dark)" }}>
                              {c.child_name}
                            </div>
                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                              ID: {c.child_id}
                            </div>
                          </div>
                        </div>
                        <StatusBadge status="Linked" />
                      </div>

                      <div className="child-meta-grid">
                        <div>
                          <span className="child-meta-label">Date of Birth</span>
                          <strong>{formatDate(c.date_of_birth)}</strong>
                        </div>
                        <div>
                          <span className="child-meta-label">Blood Group</span>
                          <strong>{c.blood_group || "N/A"}</strong>
                        </div>
                        <div>
                          <span className="child-meta-label">Hospital</span>
                          <strong>{c.hospital_name || "-"}</strong>
                        </div>
                        <div>
                          <span className="child-meta-label">Pediatrician</span>
                          <strong>{c.doctor_name || "-"}</strong>
                        </div>
                      </div>

                      <div className="btn-row" style={{ marginTop: "auto" }}>
                        <Link to={`/children/${c.id}`} style={{ flex: 1 }}>
                          <Button size="sm" variant="primary" className="btn-full">
                            View Schedule
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownloadCsv(c.id, c.child_id)}
                        >
                          <DownloadIcon size={14} />
                          <span>CSV</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Schedule & Missed Vaccinations */}
          <div className="two-col-grid">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3 className="panel-title">Upcoming Vaccination Schedule</h3>
                  <p className="panel-subtitle">Scheduled and due-today doses</p>
                </div>
                <Link to="/parent/schedule">
                  <Button size="sm" variant="outline">
                    Full Schedule
                  </Button>
                </Link>
              </div>
              <DataTable
                data={data?.upcoming_list || []}
                emptyMessage="No upcoming vaccinations."
                columns={[
                  { key: "child_name", label: "Child" },
                  {
                    label: "Vaccine",
                    render: (r) => `${r.vaccine_name} (${r.dose_label})`,
                  },
                  { key: "due_date", label: "Due Date", render: (r) => formatDate(r.due_date) },
                  { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
                ]}
              />
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3 className="panel-title">Missed Vaccinations</h3>
                  <p className="panel-subtitle">Overdue doses to reschedule promptly</p>
                </div>
                <Link to="/appointments">
                  <Button size="sm" variant="accent">
                    Book Visit
                  </Button>
                </Link>
              </div>
              <DataTable
                data={missedList}
                emptyMessage="Great news! No missed vaccinations."
                columns={[
                  { key: "child_name", label: "Child" },
                  {
                    label: "Vaccine",
                    render: (r) => `${r.vaccine_name} (${r.dose_label})`,
                  },
                  { key: "due_date", label: "Due Date", render: (r) => formatDate(r.due_date) },
                  { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
                ]}
              />
            </div>
          </div>

          {/* Completed Vaccinations & Hospital Details */}
          <div className="two-col-grid">
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title">Completed Vaccinations</h3>
              </div>
              <DataTable
                data={completedList}
                emptyMessage="No completed vaccinations recorded yet."
                columns={[
                  { key: "child_name", label: "Child" },
                  {
                    label: "Vaccine",
                    render: (r) => `${r.vaccine_name} (${r.dose_label})`,
                  },
                  {
                    key: "completed_date",
                    label: "Completed On",
                    render: (r) => formatDate(r.completed_date),
                  },
                  { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
                ]}
              />
            </div>

            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title">Registered Hospital Information</h3>
              </div>
              <DataTable
                data={data?.hospitals || []}
                emptyMessage="No hospital details available yet."
                columns={[
                  { key: "name", label: "Hospital" },
                  { key: "phone", label: "Phone" },
                  { key: "address", label: "Address" },
                  { key: "district", label: "District" },
                ]}
              />
            </div>
          </div>
        </>
      )}

      {claimOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 className="modal-title">Link Child Using Hospital Invitation</h3>
            <p style={{ fontSize: "13.5px", color: "var(--text-muted)", marginBottom: "14px" }}>
              Enter the invitation code and 6-digit OTP provided by your hospital staff.
            </p>
            <form onSubmit={handleClaimAdditionalChild}>
              <FormInput
                label="Invitation Code"
                name="claim_code"
                value={claimCode}
                onChange={(e) => setClaimCode(e.target.value)}
                placeholder="e.g. VAX-A1B2C3"
                required
              />
              <FormInput
                label="6-Digit OTP"
                name="claim_otp"
                value={claimOtp}
                onChange={(e) => setClaimOtp(e.target.value)}
                placeholder="Enter 6-digit OTP"
                required
              />
              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <Button variant="outline" onClick={() => setClaimOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={verifying}>
                  {verifying ? "Linking..." : "Verify & Link Child"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
