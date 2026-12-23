import { useEffect, useState } from "react";
import Button from "../components/Button";
import ConfirmationModal from "../components/ConfirmationModal";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import { SearchIcon } from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { getRoleLabel } from "../utils/formatters";

export default function ManageUsersPage() {
  const [users, setUsers] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "staff",
    hospital_id: "",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      api.get("/users", { params: { role: roleFilter } }),
      api.get("/hospitals"),
    ])
      .then(([uRes, hRes]) => {
        setUsers(uRes.data?.users || []);
        const hospList = hRes.data?.hospitals || [];
        setHospitals(hospList);
        if (!form.hospital_id && hospList[0]) {
          setForm((prev) => ({ ...prev, hospital_id: hospList[0].id }));
        }
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [roleFilter]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await api.post("/users", form);
      setSuccess(res.data.message);
      setForm({
        name: "",
        email: "",
        phone: "",
        password: "",
        role: "staff",
        hospital_id: hospitals[0]?.id || "",
      });
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (userRow) => {
    try {
      await api.put(`/users/${userRow.id}`, {
        is_active: !userRow.is_active,
      });
      setSuccess(
        `${userRow.name} is now ${!userRow.is_active ? "Active" : "Inactive"}.`
      );
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      setSuccess(`Deleted user ${deleteTarget.name}.`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (u.name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout title="Manage Users">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Access &amp; Role Administration
          </span>
          <h1 className="page-main-title">Manage Users</h1>
          <p className="page-subtitle">
            Provision hospital staff, parent, and administrator accounts and
            manage account activation status.
          </p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Create Staff or Parent Account</h2>
        </div>

        <form onSubmit={handleCreateUser}>
          <div className="form-grid-3">
            <FormInput
              label="Full Name"
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <FormInput
              label="Email"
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
            <FormInput
              label="Password"
              name="password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <FormInput
              label="Role"
              name="role"
              as="select"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              options={[
                { value: "staff", label: "Hospital Staff / Nurse" },
                { value: "parent", label: "Parent" },
                { value: "admin", label: "Administrator" },
              ]}
            />
            {form.role === "staff" && (
              <FormInput
                label="Assign Hospital"
                name="hospital_id"
                as="select"
                value={form.hospital_id}
                onChange={(e) =>
                  setForm({ ...form, hospital_id: e.target.value })
                }
                options={hospitals.map((h) => ({ value: h.id, label: h.name }))}
              />
            )}
          </div>

          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Creating..." : "Create Account"}
          </Button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">All Accounts ({filteredUsers.length})</h3>
          <div className="toolbar-group" style={{ justifyContent: "flex-end" }}>
            <div className="search-input-wrap" style={{ maxWidth: "240px" }}>
              <span className="search-input-icon">
                <SearchIcon size={16} />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search name, email, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="form-control"
              style={{ width: "auto" }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              <option value="staff">Hospital Staff</option>
              <option value="parent">Parents</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading users..." />
        ) : (
          <DataTable
            data={filteredUsers}
            columns={[
              { key: "name", label: "Name" },
              { key: "email", label: "Email" },
              { key: "phone", label: "Phone" },
              { label: "Role", render: (r) => getRoleLabel(r.role) },
              { key: "hospital_name", label: "Hospital" },
              {
                label: "Status",
                render: (r) => (
                  <span
                    className={`badge ${
                      r.is_active ? "badge-completed" : "badge-cancelled"
                    }`}
                  >
                    {r.is_active ? "Active" : "Inactive"}
                  </span>
                ),
              },
              {
                label: "Actions",
                render: (r) => (
                  <div className="btn-row">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleActive(r)}
                    >
                      {r.is_active ? "Deactivate" : "Activate"}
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
        title="Delete User Account"
        message={`Delete account for ${deleteTarget?.name} (${deleteTarget?.email})?`}
        confirmText="Delete User"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
