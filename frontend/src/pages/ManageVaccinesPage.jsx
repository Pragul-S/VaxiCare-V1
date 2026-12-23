import { useEffect, useState } from "react";
import Button from "../components/Button";
import ConfirmationModal from "../components/ConfirmationModal";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import { SearchIcon } from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";

const EMPTY_FORM = {
  vaccine_name: "",
  dose_number: 1,
  dose_label: "Dose 1",
  recommended_age: "",
  age_days: 0,
  age_months: 0,
  sort_order: 30,
  description: "",
};

export default function ManageVaccinesPage() {
  const [vaccines, setVaccines] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadVaccines = () => {
    setLoading(true);
    api
      .get("/vaccines", { params: { include_inactive: true } })
      .then((res) => setVaccines(res.data?.vaccines || []))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadVaccines();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      if (editingId) {
        const res = await api.put(`/vaccines/${editingId}`, form);
        setSuccess(res.data.message);
      } else {
        const res = await api.post("/vaccines", form);
        setSuccess(res.data.message);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      loadVaccines();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (v) => {
    setEditingId(v.id);
    setForm({
      vaccine_name: v.vaccine_name || "",
      dose_number: v.dose_number ?? 1,
      dose_label: v.dose_label || "",
      recommended_age: v.recommended_age || "",
      age_days: v.age_days ?? 0,
      age_months: v.age_months ?? 0,
      sort_order: v.sort_order ?? 1,
      description: v.description || "",
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/vaccines/${deleteTarget.id}`);
      setSuccess("Vaccine removed from schedule.");
      setDeleteTarget(null);
      loadVaccines();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const filteredVaccines = vaccines.filter((v) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (v.vaccine_name || "").toLowerCase().includes(q) ||
      (v.recommended_age || "").toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout title="Manage Vaccine Schedule">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            National UIP Master Schedule
          </span>
          <h1 className="page-main-title">Manage Vaccines</h1>
          <p className="page-subtitle">
            Pre-configured with India&apos;s Universal Immunisation Programme (UIP)
            schedule for automatic child milestone calculation.
          </p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              {editingId ? "Edit Vaccine Dose" : "Add Vaccine to Master Schedule"}
            </h2>
          </div>
          {editingId && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
            >
              Cancel Edit
            </Button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid-3">
            <FormInput
              label="Vaccine Name"
              name="vaccine_name"
              value={form.vaccine_name}
              onChange={(e) =>
                setForm({ ...form, vaccine_name: e.target.value })
              }
              required
            />
            <FormInput
              label="Dose Number"
              name="dose_number"
              type="number"
              min="0"
              value={form.dose_number}
              onChange={(e) =>
                setForm({ ...form, dose_number: e.target.value })
              }
              required
            />
            <FormInput
              label="Dose Label"
              name="dose_label"
              value={form.dose_label}
              onChange={(e) => setForm({ ...form, dose_label: e.target.value })}
              placeholder="e.g., Dose 1 or Booster"
              required
            />
            <FormInput
              label="Recommended Age Label"
              name="recommended_age"
              value={form.recommended_age}
              onChange={(e) =>
                setForm({ ...form, recommended_age: e.target.value })
              }
              placeholder="e.g., 6 Weeks or 9 Months"
              required
            />
            <FormInput
              label="Age in Days (if < 9 months)"
              name="age_days"
              type="number"
              min="0"
              value={form.age_days}
              onChange={(e) => setForm({ ...form, age_days: e.target.value })}
            />
            <FormInput
              label="Age in Months (overrides days if > 0)"
              name="age_months"
              type="number"
              min="0"
              value={form.age_months}
              onChange={(e) => setForm({ ...form, age_months: e.target.value })}
            />
            <FormInput
              label="Sort Order"
              name="sort_order"
              type="number"
              min="1"
              value={form.sort_order}
              onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
            />
            <FormInput
              label="Description"
              name="description"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId
              ? "Update Vaccine"
              : "Add Vaccine"}
          </Button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            National Immunization Schedule ({filteredVaccines.length})
          </h3>
          <div className="search-input-wrap" style={{ maxWidth: "260px" }}>
            <span className="search-input-icon">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Search vaccine or age..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        {loading ? (
          <LoadingSpinner text="Loading vaccines..." />
        ) : (
          <DataTable
            data={filteredVaccines}
            columns={[
              { key: "sort_order", label: "#" },
              { key: "vaccine_name", label: "Vaccine" },
              { key: "dose_label", label: "Dose" },
              { key: "recommended_age", label: "Recommended Age" },
              { key: "age_days", label: "Days" },
              { key: "age_months", label: "Months" },
              { key: "description", label: "Description" },
              {
                label: "Actions",
                render: (r) => (
                  <div className="btn-row">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(r)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setDeleteTarget(r)}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Vaccine Entry"
        message={`Remove ${deleteTarget?.vaccine_name} (${deleteTarget?.dose_label}) from the master schedule?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
