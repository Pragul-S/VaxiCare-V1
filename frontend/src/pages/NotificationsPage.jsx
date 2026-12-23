import { useEffect, useState } from "react";
import Button from "../components/Button";
import { BellIcon } from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import NotificationCard from "../components/NotificationCard";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";

export default function NotificationsPage() {
  const { user } = useAuth();
  const isStaffOrAdmin = user?.role === "staff" || user?.role === "admin";

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [runningReminders, setRunningReminders] = useState(false);

  const loadNotifications = () => {
    setLoading(true);
    api
      .get("/notifications")
      .then((res) => {
        setNotifications(res.data?.notifications || []);
        setUnreadCount(res.data?.unread_count || 0);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      loadNotifications();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put("/notifications/read-all");
      loadNotifications();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      loadNotifications();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRunReminders = async () => {
    setRunningReminders(true);
    setError("");
    setInfo("");
    try {
      const res = await api.post("/notifications/run-reminders");
      setInfo(
        `Reminder check finished: ${res.data.notifications_created} new notification(s) created.`
      );
      loadNotifications();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRunningReminders(false);
    }
  };

  return (
    <DashboardLayout title="Notifications">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Alerts &amp; Vaccination Reminders
          </span>
          <h1 className="page-main-title">
            Notifications ({unreadCount} Unread)
          </h1>
          <p className="page-subtitle">
            Stay updated with upcoming due dates, overdue alerts, and clinic
            appointment updates.
          </p>
        </div>

        <div className="page-header-actions">
          {isStaffOrAdmin && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleRunReminders}
              disabled={runningReminders}
            >
              <BellIcon size={15} />
              <span>{runningReminders ? "Checking..." : "Run Reminder Check Now"}</span>
            </Button>
          )}
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              Mark All as Read
            </Button>
          )}
        </div>
      </section>

      <div className="panel">
        {error && <div className="alert alert-error">{error}</div>}
        {info && <div className="alert alert-success">{info}</div>}

        {loading ? (
          <LoadingSpinner text="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            No notifications yet. Upcoming, due-today, overdue, and appointment
            alerts will appear here.
          </div>
        ) : (
          notifications.map((n) => (
            <NotificationCard
              key={n.id}
              notification={n}
              onMarkRead={handleMarkRead}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>
    </DashboardLayout>
  );
}
