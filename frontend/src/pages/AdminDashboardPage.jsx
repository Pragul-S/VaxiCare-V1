import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import DashboardCard from "../components/DashboardCard";
import DataTable from "../components/DataTable";
import {
  ActivityIcon,
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChildIcon,
  HospitalIcon,
  SyringeIcon,
  UserIcon,
} from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate } from "../utils/formatters";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  useEffect(() => {
    Promise.all([
      api.get("/reports/dashboard"),
      api.get("/hospitals", { params: { include_inactive: true } }),
    ])
      .then(([dashRes, hospRes]) => {
        setData(dashRes.data);
        setHospitals(hospRes.data?.hospitals || []);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Administrator Dashboard">
        <LoadingSpinner text="Loading system statistics..." />
      </DashboardLayout>
    );
  }

  const s = data?.summary || {};

  return (
    <DashboardLayout title="Administrator Dashboard">
      {error && <div className="alert alert-error">{error}</div>}

      {/* Admin Header */}
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Healthcare Network Administration
          </span>
          <h1 className="page-main-title">
            Welcome, {user?.name || "Administrator"}
          </h1>
          <p className="page-subtitle">
            Monitor hospital network coverage, immunization completion rates,
            registered families, and clinical staff activity.
          </p>
        </div>

        <div className="page-header-actions">
          <span className="date-chip">
            <CalendarIcon size={16} />
            <span>{todayFormatted}</span>
          </span>
          <Link to="/reports">
            <Button variant="primary">View Full Reports</Button>
          </Link>
        </div>
      </section>

      {/* Admin KPI Cards */}
      <div className="cards-grid">
        <DashboardCard
          label="Total Hospitals"
          value={s.total_hospitals ?? 0}
          tone="blue"
          icon={<HospitalIcon size={20} />}
        />
        <DashboardCard
          label="Total Children"
          value={s.total_children ?? 0}
          tone="slate"
          icon={<ChildIcon size={20} />}
        />
        <DashboardCard
          label="Total Parents"
          value={s.total_parents ?? 0}
          tone="blue"
          icon={<UserIcon size={20} />}
        />
        <DashboardCard
          label="Total Staff"
          value={s.total_staff ?? 0}
          tone="slate"
          icon={<UserIcon size={20} />}
        />
        <DashboardCard
          label="Total Vaccinations"
          value={s.total_vaccinations ?? 0}
          tone="orange"
          icon={<SyringeIcon size={20} />}
        />
        <DashboardCard
          label="Vaccination Completion Rate"
          value={`${s.completion_rate ?? 0}%`}
          tone="green"
          icon={<CheckCircleIcon size={20} />}
        />
        <DashboardCard
          label="Missed Vaccinations"
          value={s.missed_vaccinations ?? 0}
          tone="red"
          icon={<AlertTriangleIcon size={20} />}
        />
      </div>

      {/* Quick Admin Actions */}
      <div className="panel">
        <div className="panel-header" style={{ marginBottom: 0, paddingBottom: 0, borderBottom: "none" }}>
          <div>
            <h3 className="panel-title">System Management Shortcuts</h3>
            <p className="panel-subtitle">Direct access to hospitals, users, vaccine schedules, and records</p>
          </div>
          <div className="btn-row">
            <Link to="/admin/hospitals">
              <Button variant="primary" size="sm">Manage Hospitals</Button>
            </Link>
            <Link to="/admin/users">
              <Button variant="slate" size="sm">Manage Users</Button>
            </Link>
            <Link to="/admin/vaccines">
              <Button variant="outline" size="sm">Manage Vaccines</Button>
            </Link>
            <Link to="/staff/children">
              <Button variant="outline" size="sm">All Children</Button>
            </Link>
            <Link to="/staff/vaccinations">
              <Button variant="outline" size="sm">All Vaccinations</Button>
            </Link>
            <Link to="/appointments">
              <Button variant="outline" size="sm">Appointments</Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="two-col-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Recent Activities &mdash; Completed Doses</h3>
              <p className="panel-subtitle">Latest verified vaccinations across hospitals</p>
            </div>
            <ActivityIcon size={19} />
          </div>
          <DataTable
            data={data?.recent_activities || []}
            emptyMessage="No completed vaccinations yet."
            columns={[
              { key: "child_name", label: "Child" },
              {
                label: "Vaccine",
                render: (r) => `${r.vaccine_name} (${r.dose_label})`,
              },
              {
                key: "completed_date",
                label: "Date",
                render: (r) => formatDate(r.completed_date),
              },
              { key: "hospital", label: "Hospital" },
            ]}
          />
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Recently Registered Children</h3>
              <p className="panel-subtitle">Newest pediatric records enrolled</p>
            </div>
            <Link to="/staff/children">
              <Button size="sm" variant="outline">View Directory</Button>
            </Link>
          </div>
          <DataTable
            data={data?.recent_children || []}
            emptyMessage="No children registered yet."
            columns={[
              { key: "child_id", label: "Child ID" },
              {
                key: "child_name",
                label: "Name",
                render: (r) => (
                  <Link to={`/children/${r.id}`} style={{ fontWeight: 600 }}>
                    {r.child_name}
                  </Link>
                ),
              },
              { key: "hospital_name", label: "Hospital" },
              { key: "date_of_birth", label: "DOB", render: (r) => formatDate(r.date_of_birth) },
            ]}
          />
        </div>
      </div>

      {/* Hospital Statistics */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Hospital Network Statistics ({hospitals.length})</h3>
            <p className="panel-subtitle">
              Registered healthcare facilities, contact details, and daily appointment slot capacity
            </p>
          </div>
          <Link to="/admin/hospitals">
            <Button size="sm" variant="primary">Configure Hospitals</Button>
          </Link>
        </div>
        <DataTable
          data={hospitals}
          emptyMessage="No hospitals registered yet."
          columns={[
            { key: "name", label: "Hospital Name" },
            { key: "registration_number", label: "Reg. No" },
            { key: "district", label: "District" },
            { key: "state", label: "State" },
            { key: "phone", label: "Phone" },
            {
              label: "Daily Slots",
              render: (r) => (r.available_slots || []).length,
            },
            {
              label: "Status",
              render: (r) => (
                <span className={`badge ${r.is_active !== false ? "badge-active" : "badge-inactive"}`}>
                  {r.is_active !== false ? "Active" : "Inactive"}
                </span>
              ),
            },
          ]}
        />
      </div>
    </DashboardLayout>
  );
}
