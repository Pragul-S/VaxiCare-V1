import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import DashboardCard from "../components/DashboardCard";
import DataTable from "../components/DataTable";
import {
  AlertTriangleIcon,
  BellIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChildIcon,
  ClockIcon,
  PlusIcon,
  SyringeIcon,
} from "../components/Icons";
import InvitationModal from "../components/InvitationModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate, formatDateTime } from "../utils/formatters";

export default function StaffDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inviteModalData, setInviteModalData] = useState(null);
  const [resendingId, setResendingId] = useState("");

  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const loadDashboard = () => {
    Promise.all([api.get("/reports/dashboard"), api.get("/notifications")])
      .then(([dashRes, notifRes]) => {
        setData(dashRes.data);
        setNotifications((notifRes.data?.notifications || []).slice(0, 5));
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleResendInvitation = async (childRow) => {
    setResendingId(childRow.id);
    setError("");
    try {
      const res = await api.post(`/children/${childRow.id}/resend-invitation`);
      setInviteModalData({
        invitation: res.data.invitation,
        linkStatus: res.data.link_status,
      });
      loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to resend invitation."));
    } finally {
      setResendingId("");
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Hospital Staff Dashboard">
        <LoadingSpinner text="Loading clinical dashboard metrics..." />
      </DashboardLayout>
    );
  }

  const summary = data?.summary || {};

  return (
    <DashboardLayout title="Hospital Staff Dashboard">
      {error && <div className="alert alert-error">{error}</div>}

      {/* Top Welcome & Action Header */}
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Clinical Operations Overview
          </span>
          <h1 className="page-main-title">
            Welcome back, {user?.name || "Care Team"}
          </h1>
          <p className="page-subtitle">
            Monitor daily immunizations, parent-child linking status, missed
            follow-ups, and register new pediatric patients.
          </p>
        </div>

        <div className="page-header-actions">
          <span className="date-chip">
            <CalendarIcon size={16} />
            <span>{todayFormatted}</span>
          </span>
          <Link to="/staff/register-child">
            <Button variant="primary">
              <PlusIcon size={16} />
              <span>Register Child</span>
            </Button>
          </Link>
        </div>
      </section>

      {/* 5 Core Metric Cards */}
      <div className="cards-grid">
        <DashboardCard
          label="Total Children"
          value={summary.total_children ?? 0}
          subtitle={`${summary.linked_children ?? 0} linked · ${(summary.pending_links ?? 0) + (summary.verification_required_links ?? 0)} pending`}
          tone="blue"
          icon={<ChildIcon size={20} />}
        />
        <DashboardCard
          label="Due Today"
          value={summary.due_today ?? 0}
          subtitle="Scheduled for today"
          tone="yellow"
          icon={<ClockIcon size={20} />}
        />
        <DashboardCard
          label="Upcoming Vaccinations"
          value={summary.upcoming ?? 0}
          subtitle="Scheduled doses"
          tone="orange"
          icon={<SyringeIcon size={20} />}
        />
        <DashboardCard
          label="Completed Vaccinations"
          value={summary.completed ?? 0}
          subtitle="Successfully administered"
          tone="green"
          icon={<CheckCircleIcon size={20} />}
        />
        <DashboardCard
          label="Missed Vaccinations"
          value={summary.missed ?? 0}
          subtitle="Require follow-up"
          tone="red"
          icon={<AlertTriangleIcon size={20} />}
        />
      </div>

      {/* Parent-Child Linking Status Panel */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Recent Registered Children &amp; Parent Linking Status</h3>
            <p className="panel-subtitle">
              Linked: <strong>{summary.linked_children ?? 0}</strong> &bull; Pending
              Invitation: <strong>{summary.pending_links ?? 0}</strong> &bull; Verification
              Required: <strong>{summary.verification_required_links ?? 0}</strong>
            </p>
          </div>
          <Link to="/staff/children">
            <Button size="sm" variant="outline">
              All Children
            </Button>
          </Link>
        </div>
        <DataTable
          data={data?.recent_children || []}
          emptyMessage="No children registered yet."
          columns={[
            { key: "child_id", label: "Child ID" },
            {
              key: "child_name",
              label: "Child Name",
              render: (r) => (
                <Link to={`/children/${r.id}`} style={{ fontWeight: 600 }}>
                  {r.child_name}
                </Link>
              ),
            },
            { key: "date_of_birth", label: "DOB", render: (r) => formatDate(r.date_of_birth) },
            { key: "parent_name", label: "Parent" },
            { key: "parent_phone", label: "Parent Phone" },
            {
              label: "Parent Linking",
              render: (r) => <StatusBadge status={r.link_status || "Pending"} />,
            },
            {
              label: "Action",
              render: (r) =>
                r.link_status === "Linked" ? (
                  <Link to={`/children/${r.id}`}>
                    <Button size="sm" variant="outline">
                      View Profile
                    </Button>
                  </Link>
                ) : (
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={resendingId === r.id}
                    onClick={() => handleResendInvitation(r)}
                  >
                    {resendingId === r.id ? "Sending..." : "Resend Invite"}
                  </Button>
                ),
            },
          ]}
        />
      </div>

      {/* Today's & Missed Follow-ups */}
      <div className="two-col-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Today&apos;s Vaccinations</h3>
              <p className="panel-subtitle">Doses scheduled for administration today</p>
            </div>
            <Link to="/staff/vaccinations">
              <Button size="sm" variant="outline">
                Manage All
              </Button>
            </Link>
          </div>
          <DataTable
            data={data?.todays_vaccinations || []}
            emptyMessage="No vaccinations due today."
            columns={[
              {
                key: "child_name",
                label: "Child",
                render: (r) => (
                  <Link to={`/children/${r.child_id}`} style={{ fontWeight: 600 }}>
                    {r.child_name}
                  </Link>
                ),
              },
              {
                label: "Vaccine",
                render: (row) => `${row.vaccine_name} (${row.dose_label})`,
              },
              { key: "due_date", label: "Due Date", render: (r) => formatDate(r.due_date) },
              { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Missed Vaccination Follow-ups</h3>
              <p className="panel-subtitle">Overdue doses requiring parent outreach</p>
            </div>
            <Link to="/staff/vaccinations/missed">
              <Button size="sm" variant="accent">
                View Missed
              </Button>
            </Link>
          </div>
          <DataTable
            data={data?.missed_alerts || []}
            emptyMessage="No missed vaccinations."
            columns={[
              {
                key: "child_name",
                label: "Child",
                render: (r) => (
                  <Link to={`/children/${r.child_id}`} style={{ fontWeight: 600 }}>
                    {r.child_name}
                  </Link>
                ),
              },
              {
                label: "Vaccine",
                render: (row) => `${row.vaccine_name} (${row.dose_label})`,
              },
              { key: "due_date", label: "Due Date", render: (r) => formatDate(r.due_date) },
              { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        </div>
      </div>

      {/* Upcoming & Recent Notifications */}
      <div className="two-col-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Upcoming Vaccinations</h3>
              <p className="panel-subtitle">Next scheduled doses across registered children</p>
            </div>
            <Link to="/staff/vaccinations/upcoming">
              <Button size="sm" variant="outline">
                View Upcoming
              </Button>
            </Link>
          </div>
          <DataTable
            data={data?.upcoming_reminders || []}
            emptyMessage="No upcoming vaccinations."
            columns={[
              {
                key: "child_name",
                label: "Child",
                render: (r) => (
                  <Link to={`/children/${r.child_id}`} style={{ fontWeight: 600 }}>
                    {r.child_name}
                  </Link>
                ),
              },
              {
                label: "Vaccine",
                render: (row) => `${row.vaccine_name} (${row.dose_label})`,
              },
              { key: "due_date", label: "Due Date", render: (r) => formatDate(r.due_date) },
              { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Recent Notifications</h3>
              <p className="panel-subtitle">Latest system reminders and alerts</p>
            </div>
            <Link to="/notifications">
              <Button size="sm" variant="outline">
                View All
              </Button>
            </Link>
          </div>
          {notifications.length === 0 ? (
            <div className="empty-state">No recent notifications.</div>
          ) : (
            <div>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`notif-card ${!n.is_read ? "unread" : ""}`}
                  style={{ marginBottom: "10px", padding: "12px 14px" }}
                >
                  <div className="notif-card-main">
                    <div className="notif-icon-box" style={{ width: "34px", height: "34px" }}>
                      <BellIcon size={16} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "13.5px", color: "var(--slate-dark)" }}>
                        {n.title}
                      </div>
                      <p style={{ fontSize: "12.5px", color: "var(--slate)", margin: "2px 0 4px" }}>
                        {n.message}
                      </p>
                      <span className="notif-card-date">
                        {formatDateTime(n.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Completed Activities */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Recent Completed Activities</h3>
            <p className="panel-subtitle">Recently administered vaccinations</p>
          </div>
          <Link to="/reports">
            <Button size="sm" variant="outline">
              Reports
            </Button>
          </Link>
        </div>
        <DataTable
          data={data?.recent_activities || []}
          emptyMessage="No vaccinations completed yet."
          columns={[
            { key: "child_name", label: "Child" },
            {
              label: "Vaccine",
              render: (row) => `${row.vaccine_name} (${row.dose_label})`,
            },
            {
              key: "completed_date",
              label: "Completed",
              render: (r) => formatDate(r.completed_date),
            },
            { key: "doctor", label: "Doctor" },
            { key: "hospital", label: "Hospital" },
          ]}
        />
      </div>

      <InvitationModal
        invitation={inviteModalData?.invitation}
        linkStatus={inviteModalData?.linkStatus}
        onClose={() => setInviteModalData(null)}
      />
    </DashboardLayout>
  );
}
