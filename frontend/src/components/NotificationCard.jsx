import Button from "./Button";
import { formatDateTime } from "../utils/formatters";
import { AlertTriangleIcon, BellIcon, CheckCircleIcon, ClockIcon } from "./Icons";

/**
 * NotificationCard displays an individual reminder or alert with status icon and actions.
 */
export default function NotificationCard({
  notification,
  onMarkRead,
  onDelete,
}) {
  const isUnread = !notification.is_read;
  const titleLower = String(notification.title || "").toLowerCase();

  let iconTone = "";
  let IconComp = BellIcon;
  if (titleLower.includes("overdue") || titleLower.includes("missed") || titleLower.includes("cancel")) {
    iconTone = "alert";
    IconComp = AlertTriangleIcon;
  } else if (titleLower.includes("due today") || titleLower.includes("reminder")) {
    iconTone = "warning";
    IconComp = ClockIcon;
  } else if (titleLower.includes("completed") || titleLower.includes("confirmed")) {
    iconTone = "success";
    IconComp = CheckCircleIcon;
  }

  return (
    <div className={`notif-card ${isUnread ? "unread" : ""}`}>
      <div className="notif-card-main">
        <div className={`notif-icon-box ${iconTone}`}>
          <IconComp size={19} />
        </div>
        <div>
          <div className="btn-row" style={{ marginBottom: "4px" }}>
            <span className="notif-card-title">{notification.title}</span>
            {isUnread ? (
              <span className="badge badge-upcoming">Unread</span>
            ) : (
              <span className="badge badge-slate">Read</span>
            )}
          </div>
          <p className="notif-card-msg">{notification.message}</p>
          <span className="notif-card-date">
            {formatDateTime(notification.created_at)}
          </span>
        </div>
      </div>

      <div className="btn-row">
        {isUnread && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMarkRead(notification.id)}
          >
            Mark as Read
          </Button>
        )}
        <Button
          variant="danger"
          size="sm"
          onClick={() => onDelete(notification.id)}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}
