import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "../components/Button";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import { DownloadIcon } from "../components/Icons";
import InvitationModal from "../components/InvitationModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate, formatDateTime } from "../utils/formatters";

export default function ChildDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = user?.role === "staff" || user?.role === "admin";

  const [child, setChild] = useState(null);
  const [vaccinations, setVaccinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const [inviteModalData, setInviteModalData] = useState(null);
  const [linkingAction, setLinkingAction] = useState(false);

  const [completeModal, setCompleteModal] = useState(null);
  const [completeForm, setCompleteForm] = useState({
    completed_date: new Date().toISOString().split("T")[0],
    hospital: "",
    doctor: "",
    remarks: "",
  });

  const loadChild = () => {
    setLoading(true);
    api
      .get(`/children/${id}`)
      .then((res) => {
        setChild(res.data.child);
        setVaccinations(res.data.vaccinations || []);
        setEditForm({
          child_name: res.data.child.child_name || "",
          gender: res.data.child.gender || "Male",
          blood_group: res.data.child.blood_group || "",
          parent_name: res.data.child.parent_name || "",
          parent_phone: res.data.child.parent_phone || "",
          parent_email: res.data.child.parent_email || "",
          address: res.data.child.address || "",
          district: res.data.child.district || "",
          state: res.data.child.state || "",
          pin_code: res.data.child.pin_code || "",
          doctor_name: res.data.child.doctor_name || "",
          nurse_name: res.data.child.nurse_name || "",
          medical_notes: res.data.child.medical_notes || "",
        });
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadChild();
  }, [id]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await api.put(`/children/${id}`, editForm);
      setSuccess("Child details updated successfully.");
      setEditing(false);
      loadChild();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResendInvitation = async () => {
    setLinkingAction(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.post(`/children/${id}/resend-invitation`);
      setInviteModalData({
        invitation: res.data.invitation,
        linkStatus: res.data.link_status,
      });
      loadChild();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to resend invitation."));
    } finally {
      setLinkingAction(false);
    }
  };

  const handleLinkVerifiedParent = async () => {
    setLinkingAction(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.post(`/children/${id}/link-parent`, {
        parent_email: child?.parent_email,
        parent_phone: child?.parent_phone,
      });
      setSuccess(res.data.message);
      loadChild();
    } catch (err) {
      setError(getErrorMessage(err, "Could not link parent account."));
    } finally {
      setLinkingAction(false);
    }
  };

  const openCompleteModal = (vac) => {
    setCompleteModal(vac);
    setCompleteForm({
      completed_date: new Date().toISOString().split("T")[0],
      hospital: vac.hospital || child?.hospital_name || "",
      doctor: vac.doctor || child?.doctor_name || "",
      remarks: "",
    });
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    if (!completeModal) return;
    setSaving(true);
    setError("");
    try {
      await api.put(`/vaccinations/${completeModal.id}/complete`, completeForm);
      setSuccess(`${completeModal.vaccine_name} marked as Completed.`);
      setCompleteModal(null);
      loadChild();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const res = await api.get(`/vaccinations/child/${id}/export`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${child?.child_id || "child"}_history.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDownloadUpload = async (filePath, label) => {
    if (!filePath) return;
    setError("");
    try {
      const cleanPath = String(filePath).replace(/^\/+/, "");
      const res = await api.get(`/uploads/${cleanPath}`, {
        responseType: "blob",
      });
      const ext = cleanPath.includes(".") ? cleanPath.split(".").pop() : "bin";
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `${child?.child_id || "child"}_${label}.${ext}`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to download uploaded document."));
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Child Profile & Schedule">
        <LoadingSpinner text="Loading child details..." />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Child Profile & Schedule">
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {child && (
        <>
          <section className="page-header-bar">
            <div className="page-header-meta">
              <span className="page-eyebrow">
                <span className="page-eyebrow-dot" />
                Patient ID: {child.child_id}
              </span>
              <div className="btn-row">
                <h1 className="page-main-title">{child.child_name}</h1>
                <StatusBadge status={child.link_status || "Pending"} />
              </div>
              <p className="page-subtitle">
                DOB: {formatDate(child.date_of_birth)} &bull; Gender: {child.gender} &bull; Blood
                Group: {child.blood_group || "N/A"} &bull; Progress: {child.completed_doses}/
                {child.total_doses} doses completed
              </p>
            </div>
            <div className="page-header-actions">
              <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
                Back
              </Button>
              <Button size="sm" variant="slate" onClick={handleDownloadCsv}>
                <DownloadIcon size={15} />
                <span>Download CSV History</span>
              </Button>
              {child.child_photo && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownloadUpload(child.child_photo, "photo")}
                >
                  <DownloadIcon size={15} />
                  <span>Child Photo</span>
                </Button>
              )}
              {child.birth_certificate && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleDownloadUpload(child.birth_certificate, "birth_certificate")
                  }
                >
                  <DownloadIcon size={15} />
                  <span>Birth Certificate</span>
                </Button>
              )}
              {canEdit && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setEditing((v) => !v)}
                >
                  {editing ? "Close Edit" : "Edit Child Details"}
                </Button>
              )}
            </div>
          </section>

          {canEdit && child.link_status !== "Linked" && (
            <div className="panel" style={{ borderLeft: "4px solid var(--accent)" }}>
              <div className="panel-header" style={{ marginBottom: "10px", paddingBottom: "10px" }}>
                <div>
                  <h3 className="panel-title">Parent Account Linking Required</h3>
                  <p className="panel-subtitle">
                    Status: <StatusBadge status={child.link_status || "Pending"} />
                    {child.active_invitation?.invitation_code && (
                      <span>
                        {" "}
                        &bull; Active Code:{" "}
                        <strong>{child.active_invitation.invitation_code}</strong> (Expires{" "}
                        {formatDateTime(child.active_invitation.expires_at)})
                      </span>
                    )}
                  </p>
                </div>
                <div className="btn-row">
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={linkingAction}
                    onClick={handleResendInvitation}
                  >
                    {linkingAction ? "Sending..." : "Resend Invitation"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={linkingAction}
                    onClick={handleLinkVerifiedParent}
                  >
                    Link Verified Parent
                  </Button>
                </div>
              </div>
              <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                For security, VaxiCare never links a child to an unverified parent account.
                The parent must verify their identity via OTP or invitation code first.
              </p>
            </div>
          )}

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">
                {editing ? "Edit Child & Guardian Details" : "Clinical & Family Information"}
              </h2>
            </div>

            {!editing ? (
              <div className="detail-info-grid">
                <div className="detail-info-item">
                  <span className="detail-info-label">Primary Parent</span>
                  <span className="detail-info-value">{child.parent_name}</span>
                </div>
                <div className="detail-info-item">
                  <span className="detail-info-label">Father / Mother</span>
                  <span className="detail-info-value">
                    {child.father_name} / {child.mother_name}
                  </span>
                </div>
                <div className="detail-info-item">
                  <span className="detail-info-label">Contact</span>
                  <span className="detail-info-value">
                    {child.parent_phone} ({child.parent_email})
                  </span>
                </div>
                <div className="detail-info-item">
                  <span className="detail-info-label">Address</span>
                  <span className="detail-info-value">
                    {child.address}, {child.district}, {child.state} - {child.pin_code}
                  </span>
                </div>
                <div className="detail-info-item">
                  <span className="detail-info-label">Hospital</span>
                  <span className="detail-info-value">{child.hospital_name}</span>
                </div>
                <div className="detail-info-item">
                  <span className="detail-info-label">Doctor / Nurse</span>
                  <span className="detail-info-value">
                    {child.doctor_name} / {child.nurse_name}
                  </span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveEdit}>
                <div className="form-grid-3">
                  <FormInput
                    label="Child Name"
                    name="child_name"
                    value={editForm.child_name}
                    onChange={(e) => setEditForm({ ...editForm, child_name: e.target.value })}
                    required
                  />
                  <FormInput
                    label="Parent Name"
                    name="parent_name"
                    value={editForm.parent_name}
                    onChange={(e) => setEditForm({ ...editForm, parent_name: e.target.value })}
                    required
                  />
                  <FormInput
                    label="Parent Phone"
                    name="parent_phone"
                    value={editForm.parent_phone}
                    onChange={(e) => setEditForm({ ...editForm, parent_phone: e.target.value })}
                    required
                  />
                  <FormInput
                    label="Parent Email"
                    name="parent_email"
                    value={editForm.parent_email}
                    onChange={(e) => setEditForm({ ...editForm, parent_email: e.target.value })}
                    required
                  />
                  <FormInput
                    label="Doctor Name"
                    name="doctor_name"
                    value={editForm.doctor_name}
                    onChange={(e) => setEditForm({ ...editForm, doctor_name: e.target.value })}
                    required
                  />
                  <FormInput
                    label="Medical Notes"
                    name="medical_notes"
                    value={editForm.medical_notes}
                    onChange={(e) => setEditForm({ ...editForm, medical_notes: e.target.value })}
                  />
                </div>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            )}
          </div>
        </>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Immunization Schedule &amp; History</h3>
            <p className="panel-subtitle">Complete dose-by-dose vaccination timeline</p>
          </div>
        </div>
        <DataTable
          data={vaccinations}
          columns={[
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
            { key: "hospital", label: "Hospital" },
            { key: "doctor", label: "Doctor" },
            { key: "remarks", label: "Remarks" },
            ...(canEdit
              ? [
                  {
                    label: "Action",
                    render: (r) =>
                      r.status !== "Completed" ? (
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => openCompleteModal(r)}
                        >
                          Mark Completed
                        </Button>
                      ) : (
                        <span style={{ color: "var(--success-text)", fontWeight: 600, fontSize: "12px" }}>
                          Administered
                        </span>
                      ),
                  },
                ]
              : []),
          ]}
        />
      </div>

      {completeModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 className="modal-title">
              Complete Vaccination: {completeModal.vaccine_name} ({completeModal.dose_label})
            </h3>
            <form onSubmit={handleCompleteSubmit}>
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
                placeholder="Batch number, reaction notes, or follow-up advice"
              />
              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <Button variant="outline" onClick={() => setCompleteModal(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="success" disabled={saving}>
                  {saving ? "Saving..." : "Confirm Completion"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvitationModal
        invitation={inviteModalData?.invitation}
        linkStatus={inviteModalData?.linkStatus}
        onClose={() => setInviteModalData(null)}
      />
    </DashboardLayout>
  );
}
