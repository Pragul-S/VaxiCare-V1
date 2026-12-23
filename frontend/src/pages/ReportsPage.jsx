import { useEffect, useState } from "react";
import Button from "../components/Button";
import DashboardCard from "../components/DashboardCard";
import DataTable from "../components/DataTable";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChildIcon,
  ClockIcon,
  DownloadIcon,
} from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";

export default function ReportsPage() {
  const [report, setReport] = useState(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchReport = () => {
    setLoading(true);
    setError("");
    api
      .get("/reports/summary", {
        params: {
          date_from: dateFrom,
          date_to: dateTo,
          status,
        },
      })
      .then((res) => setReport(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchReport();
  }, [dateFrom, dateTo, status]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get("/reports/export", {
        params: { date_from: dateFrom, date_to: dateTo, status },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "vaxicare_vaccination_report.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to export CSV report."));
    }
  };

  const totals = report?.totals || {};

  return (
    <DashboardLayout title="Vaccination Reports">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Immunization Analytics &amp; Exports
          </span>
          <h1 className="page-main-title">Vaccination Reports</h1>
          <p className="page-subtitle">
            Analyze monthly and vaccine-wise immunization coverage and export
            filtered CSV reports for clinical audits.
          </p>
        </div>

        <div className="page-header-actions">
          <Button variant="primary" onClick={handleExportCsv}>
            <DownloadIcon size={16} />
            <span>Export CSV Report</span>
          </Button>
        </div>
      </section>

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Filter Report Criteria</h2>
          {(dateFrom || dateTo || status !== "All") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setStatus("All");
              }}
            >
              Reset Filters
            </Button>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="report-from">
              From Due Date
            </label>
            <input
              id="report-from"
              type="date"
              className="form-control"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="report-to">
              To Due Date
            </label>
            <input
              id="report-to"
              type="date"
              className="form-control"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="report-status">
              Vaccination Status
            </label>
            <select
              id="report-status"
              className="form-control"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Due Today">Due Today</option>
              <option value="Overdue">Overdue (Missed)</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner text="Generating report statistics..." />
      ) : (
        <>
          <div className="cards-grid">
            <DashboardCard
              label="Total Registered Children"
              value={totals.total_children ?? 0}
              tone="blue"
              icon={<ChildIcon size={20} />}
            />
            <DashboardCard
              label="Completed Vaccinations"
              value={totals.completed_vaccinations ?? 0}
              tone="green"
              icon={<CheckCircleIcon size={20} />}
            />
            <DashboardCard
              label="Upcoming Vaccinations"
              value={totals.upcoming_vaccinations ?? 0}
              tone="orange"
              icon={<ClockIcon size={20} />}
            />
            <DashboardCard
              label="Missed Vaccinations"
              value={totals.missed_vaccinations ?? 0}
              tone="red"
              icon={<AlertTriangleIcon size={20} />}
            />
          </div>

          <div className="two-col-grid">
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title">Monthly Vaccination Statistics</h3>
              </div>
              <DataTable
                data={report?.monthly_statistics || []}
                rowKey={(r) => r.month}
                emptyMessage="No monthly data for selected filters."
                columns={[
                  { key: "month", label: "Month (YYYY-MM)" },
                  { key: "total", label: "Total" },
                  { key: "completed", label: "Completed" },
                  { key: "upcoming", label: "Upcoming" },
                  { key: "missed", label: "Missed" },
                ]}
              />
            </div>

            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title">Vaccine-wise Statistics</h3>
              </div>
              <DataTable
                data={report?.vaccine_statistics || []}
                rowKey={(r) => r.vaccine_name}
                emptyMessage="No vaccine statistics for selected filters."
                columns={[
                  { key: "vaccine_name", label: "Vaccine" },
                  { key: "total", label: "Total" },
                  { key: "completed", label: "Completed" },
                  { key: "upcoming", label: "Upcoming" },
                  { key: "missed", label: "Missed" },
                ]}
              />
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
