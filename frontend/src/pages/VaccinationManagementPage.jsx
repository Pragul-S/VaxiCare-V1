import { useEffect, useState } from "react";
import Button from "../components/Button";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import { SearchIcon } from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate } from "../utils/formatters";

export default function VaccinationManagementPage({ defaultStatus = "All" }) {
  const { user } = useAuth();
  const canComplete = user?.role === "staff" || user?.role === "admin";

  const [vaccinations, setVaccinations] = useState([]);
  const [statusTab, setStatusTab] = useState(defaultStatus);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedVac, setSelectedVac] = useState(null);
  const [completeForm, setCompleteForm] = useState({
    completed_date: new Date().toISOString().split("T")[0],
    hospital: "",
    doctor: "",
    remarks: "",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setStatusTab(defaultStatus);
  }, [defaultStatus]);

  const fetchVaccinations = () => {
    setLoading(true);
    setError("");
    api
      .get("/vaccinations", {
        params: {
          status: statusTab,
          search,
        },
      })
      .then((res) => setVaccinations(res.data?.vaccinations || []))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchVaccinations();
  }, [statusTab, search]);

  const openModal = (vac) => {
    setSelectedVac(vac);
    setCompleteForm({
      completed_date: new Date().toISOString().split("T")[0],
      hospital: vac.hospital || user?.hospital_name || "",
      doctor: vac.doctor || "",
      remarks: "",
    });
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    if (!selectedVac) return;
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await api.put(`/vaccinations/${selectedVac.id}/complete`, completeForm);
      setSuccess(
        `Completed ${selectedVac.vaccine_name} (${selectedVac.dose_label}) for ${selectedVac.child_name}.`
      );
      setSelectedVac(null);
      fetchVaccinations();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = ["All", "Due Today", "Upcoming", "Overdue", "Completed"];

  return (
    <DashboardLayout title="Vaccination Management">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Immunization Schedule Tracker
          </span>
          <h1 className="page-main-title">Vaccination Schedule &amp; History</h1>
          <p className="page-subtitle">
            {canComplete
              ? "Filter due, upcoming, overdue, and completed doses and record administration details."
              : "Track every scheduled, due, and completed vaccine dose for your linked children."}
          </p>
        </div>
      </section>

      <div className="panel">
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <div className="toolbar">
          <div className="tabs-row" style={{ marginBottom: 0 }}>
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                className={`tab-btn ${statusTab === tab ? "active" : ""}`}
                onClick={() => setStatusTab(tab)}
              >
                {tab === "Overdue" ? "Missed / Overdue" : tab}
              </button>
            ))}
          </div>

          <div className="search-input-wrap" style={{ maxWidth: "280px" }}>
            <span className="search-input-icon">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Search child or vaccine..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading vaccination schedule..." />
        ) : (
          <DataTable
            data={vaccinations}
            emptyMessage="No vaccination records match this filter."
            columns={[
              { key: "child_code", label: "Child ID" },
              { key: "child_name", label: "Child Name" },
              { key: "vaccine_name", label: "Vaccine" },
              { key: "dose_label", label: "Dose" },
              { key: "recommended_age", label: "Recommended Age" },
              {
                key: "due_date",
                label: "Due Date",
                render: (r) => formatDate(r.due_date),
              },
              {
                label: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "completed_date",
                label: "Completed Date",
                render: (r) => formatDate(r.completed_date),
              },
              { key: "remarks", label: "Remarks" },
              ...(canComplete
                ? [
                    {
                      label: "Action",
                      render: (r) =>
                        r.status !== "Completed" ? (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => openModal(r)}
                          >
                            Mark Completed
                          </Button>
                        ) : (
                          <span style={{ color: "var(--success-text)", fontSize: "12px", fontWeight: 600 }}>
                            Done
                          </span>
                        ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </div>

      {selectedVac && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 className="modal-title">
              Record Vaccination: {selectedVac.vaccine_name} ({selectedVac.dose_label})
            </h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "14px" }}>
              Child: <strong>{selectedVac.child_name}</strong> ({selectedVac.child_code})
            </p>
            <form onSubmit={handleComplete}>
              <FormInput
                label="Actual Vaccination Date"
                name="completed_date"
                type="date"
                max={new Date().toISOString().split("T")[0]}
                value={completeForm.completed_date}
                onChange={(e) =>
                  setCompleteForm({ ...completeForm, completed_date: e.target.value })
                }
                required
              />
              <FormInput
                label="Hospital"
                name="hospital"
                value={completeForm.hospital}
                onChange={(e) =>
                  setCompleteForm({ ...completeForm, hospital: e.target.value })
                }
                required
              />
              <FormInput
                label="Doctor Name"
                name="doctor"
                value={completeForm.doctor}
                onChange={(e) =>
                  setCompleteForm({ ...completeForm, doctor: e.target.value })
                }
                required
              />
              <FormInput
                label="Doctor Remarks"
                name="remarks"
                as="textarea"
                value={completeForm.remarks}
                onChange={(e) =>
                  setCompleteForm({ ...completeForm, remarks: e.target.value })
                }
                placeholder="Any clinical remarks..."
              />
              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <Button variant="outline" onClick={() => setSelectedVac(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="success" disabled={submitting}>
                  {submitting ? "Saving..." : "Mark Completed"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
