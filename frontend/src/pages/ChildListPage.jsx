import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import ConfirmationModal from "../components/ConfirmationModal";
import DataTable from "../components/DataTable";
import { PlusIcon, SearchIcon } from "../components/Icons";
import InvitationModal from "../components/InvitationModal";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate } from "../utils/formatters";

export default function ChildListPage() {
  const { user } = useAuth();
  const canManage = user?.role === "staff" || user?.role === "admin";

  const [children, setChildren] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [linkFilter, setLinkFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [inviteModalData, setInviteModalData] = useState(null);
  const [resendingId, setResendingId] = useState("");

  const fetchChildren = () => {
    setLoading(true);
    setError("");
    api
      .get("/children", {
        params: {
          search,
          status: statusFilter,
          link_status: linkFilter,
          sort: sortOrder,
          page,
          limit: 10,
        },
      })
      .then((res) => {
        setChildren(res.data?.children || []);
        setPagination(res.data?.pagination || { page: 1, total_pages: 1, total: 0 });
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchChildren();
  }, [search, statusFilter, linkFilter, sortOrder, page]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/children/${deleteTarget.id}`);
      setSuccess(`Deleted record for ${deleteTarget.child_name}.`);
      setDeleteTarget(null);
      fetchChildren();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete child."));
    } finally {
      setDeleting(false);
    }
  };

  const handleResendInvitation = async (childRow) => {
    setResendingId(childRow.id);
    setError("");
    try {
      const res = await api.post(`/children/${childRow.id}/resend-invitation`);
      setInviteModalData({
        invitation: res.data.invitation,
        linkStatus: res.data.link_status,
      });
      fetchChildren();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to resend invitation."));
    } finally {
      setResendingId("");
    }
  };

  return (
    <DashboardLayout title={canManage ? "Child Directory" : "My Children"}>
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            {canManage ? "Pediatric Patient Registry" : "Family Profiles"}
          </span>
          <h1 className="page-main-title">
            {canManage ? "Registered Children" : "My Children"} ({pagination.total})
          </h1>
          <p className="page-subtitle">
            {canManage
              ? "Search registered children, monitor immunization & parent linking status, and resend invitations."
              : "View your securely linked children, upcoming doses, and complete immunization history."}
          </p>
        </div>

        {canManage && (
          <div className="page-header-actions">
            <Link to="/staff/register-child">
              <Button variant="primary">
                <PlusIcon size={16} />
                <span>Register Child</span>
              </Button>
            </Link>
          </div>
        )}
      </section>

      <div className="panel">
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <div className="toolbar">
          <div className="toolbar-group">
            <div className="search-input-wrap">
              <span className="search-input-icon">
                <SearchIcon size={16} />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search by Child Name or ID..."
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
              />
            </div>

            <select
              className="form-control"
              style={{ width: "auto" }}
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
            >
              <option value="All">All Vaccine Statuses</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Due Today">Due Today</option>
              <option value="Overdue">Overdue</option>
              <option value="Completed">Completed</option>
            </select>

            {canManage && (
              <select
                className="form-control"
                style={{ width: "auto" }}
                value={linkFilter}
                onChange={(e) => {
                  setPage(1);
                  setLinkFilter(e.target.value);
                }}
              >
                <option value="All">All Link Statuses</option>
                <option value="Linked">Linked</option>
                <option value="Pending">Pending</option>
                <option value="Verification Required">Verification Required</option>
              </select>
            )}

            <select
              className="form-control"
              style={{ width: "auto" }}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="desc">DOB: Newest First</option>
              <option value="asc">DOB: Oldest First</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading children..." />
        ) : (
          <>
            <DataTable
              data={children}
              emptyMessage="No matching children found."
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
                {
                  key: "date_of_birth",
                  label: "Date of Birth",
                  render: (r) => formatDate(r.date_of_birth),
                },
                { key: "parent_name", label: "Parent Name" },
                { key: "parent_phone", label: "Parent Phone" },
                ...(canManage
                  ? [
                      {
                        label: "Parent Linking",
                        render: (r) => (
                          <StatusBadge status={r.link_status || "Pending"} />
                        ),
                      },
                    ]
                  : []),
                {
                  label: "Next Vaccination",
                  render: (r) =>
                    r.next_vaccination
                      ? `${r.next_vaccination.vaccine_name} (${formatDate(
                          r.next_vaccination.due_date
                        )})`
                      : "All Completed",
                },
                {
                  label: "Vaccination Status",
                  render: (r) => <StatusBadge status={r.vaccination_status} />,
                },
                {
                  label: "Actions",
                  render: (r) => (
                    <div className="btn-row">
                      <Link to={`/children/${r.id}`}>
                        <Button size="sm" variant="outline">
                          {canManage ? "View / Edit" : "View Schedule"}
                        </Button>
                      </Link>
                      {canManage && r.link_status !== "Linked" && (
                        <Button
                          size="sm"
                          variant="accent"
                          disabled={resendingId === r.id}
                          onClick={() => handleResendInvitation(r)}
                        >
                          {resendingId === r.id ? "Sending..." : "Resend Invite"}
                        </Button>
                      )}
                      {canManage && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteTarget(r)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />

            <div className="pagination">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span style={{ fontSize: "13px", color: "var(--text-muted)", fontWeight: 600 }}>
                Page {pagination.page} of {pagination.total_pages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </div>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Child Record"
        message={`Are you sure you want to delete ${deleteTarget?.child_name} (${deleteTarget?.child_id})? This will also delete their scheduled vaccination records and appointments.`}
        confirmText="Delete Child"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />

      <InvitationModal
        invitation={inviteModalData?.invitation}
        linkStatus={inviteModalData?.linkStatus}
        onClose={() => setInviteModalData(null)}
      />
    </DashboardLayout>
  );
}
