import { useEffect, useState } from "react";
import Button from "../components/Button";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import { SearchIcon } from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";

const EMPTY_FORM = {
  name: "",
  registration_number: "",
  email: "",
  phone: "",
  address: "",
  district: "",
  state: "",
  pin_code: "",
  available_slots: "09:00 AM, 10:00 AM, 11:00 AM, 12:00 PM, 02:00 PM, 03:00 PM, 04:00 PM",
};

export default function ManageHospitalsPage() {
  const [hospitals, setHospitals] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadHospitals = () => {
    setLoading(true);
    api
      .get("/hospitals", { params: { include_inactive: true } })
      .then((res) => setHospitals(res.data?.hospitals || []))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadHospitals();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    const payload = {
      ...form,
      available_slots: form.available_slots
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (editingId) {
        const res = await api.put(`/hospitals/${editingId}`, payload);
        setSuccess(res.data.message);
      } else {
        const res = await api.post("/hospitals", payload);
        setSuccess(res.data.message);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      loadHospitals();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (hosp) => {
    setEditingId(hosp.id);
    setForm({
      name: hosp.name || "",
      registration_number: hosp.registration_number || "",
      email: hosp.email || "",
      phone: hosp.phone || "",
      address: hosp.address || "",
      district: hosp.district || "",
      state: hosp.state || "",
      pin_code: hosp.pin_code || "",
      available_slots: (hosp.available_slots || []).join(", "),
    });
  };

  const filteredHospitals = hospitals.filter((h) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (h.name || "").toLowerCase().includes(q) ||
      (h.district || "").toLowerCase().includes(q) ||
      (h.registration_number || "").toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout title="Manage Hospitals">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Healthcare Network Directory
          </span>
          <h1 className="page-main-title">Manage Hospitals</h1>
          <p className="page-subtitle">
            Register immunization centers, update clinic contact details, and
            configure daily appointment slots.
          </p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            {editingId ? "Edit Hospital" : "Add New Hospital"}
          </h2>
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
              label="Hospital Name"
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <FormInput
              label="Registration Number"
              name="registration_number"
              value={form.registration_number}
              onChange={(e) =>
                setForm({ ...form, registration_number: e.target.value })
              }
            />
            <FormInput
              label="Phone Number"
              name="phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              required
            />
            <FormInput
              label="Email"
              name="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FormInput
              label="Address"
              name="address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              required
            />
            <FormInput
              label="District"
              name="district"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              required
            />
            <FormInput
              label="State"
              name="state"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              required
            />
            <FormInput
              label="PIN Code"
              name="pin_code"
              value={form.pin_code}
              onChange={(e) => setForm({ ...form, pin_code: e.target.value })}
              required
            />
            <FormInput
              label="Appointment Slots (comma-separated)"
              name="available_slots"
              value={form.available_slots}
              onChange={(e) =>
                setForm({ ...form, available_slots: e.target.value })
              }
            />
          </div>

          <Button type="submit" variant="primary" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId
              ? "Update Hospital"
              : "Add Hospital"}
          </Button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            Registered Hospitals ({filteredHospitals.length})
          </h3>
          <div className="search-input-wrap" style={{ maxWidth: "280px" }}>
            <span className="search-input-icon">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Search hospital or district..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        {loading ? (
          <LoadingSpinner text="Loading hospitals..." />
        ) : (
          <DataTable
            data={filteredHospitals}
            columns={[
              { key: "name", label: "Hospital Name" },
              { key: "registration_number", label: "Reg. No" },
              { key: "phone", label: "Phone" },
              { key: "district", label: "District" },
              { key: "state", label: "State" },
              {
                label: "Actions",
                render: (r) => (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => startEdit(r)}
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
