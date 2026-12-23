import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import api from "../services/api";

/**
 * Shared responsive top-navigation application shell (no left sidebar).
 */
export default function DashboardLayout({ title, children }) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get("/notifications")
      .then((res) => {
        if (active) setUnreadCount(res.data?.unread_count || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [title]);

  return (
    <div className="app-shell">
      <Navbar unreadCount={unreadCount} />
      <main className="page-content">
        <div className="content-container">{children}</div>
      </main>
      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            <strong>VaxiCare</strong> &mdash; Smart Child Vaccination Reminder &amp; Management System
          </span>
          <span>Universal Immunisation Programme (UIP) Schedule Compliant</span>
        </div>
      </footer>
    </div>
  );
}
