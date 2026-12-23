import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getRoleLabel } from "../utils/formatters";
import {
  BellIcon,
  BrandLogoIcon,
  ChevronDownIcon,
  CloseIcon,
  LogoutIcon,
  MenuIcon,
  UserIcon,
} from "./Icons";

/**
 * Sticky Horizontal Top Navigation Bar with role-based links, notification indicator,
 * profile dropdown, and top slide-down mobile drawer.
 */
export default function Navbar({ unreadCount = 0 }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const role = user?.role;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const initials = (user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const homePath =
    role === "admin"
      ? "/admin/dashboard"
      : role === "staff"
      ? "/staff/dashboard"
      : "/parent/dashboard";

  const staffLinks = [
    { to: "/staff/dashboard", label: "Dashboard" },
    {
      to: "/staff/children",
      label: "Children",
      matchPrefixes: ["/staff/children", "/staff/register-child", "/children/"],
    },
    {
      to: "/staff/vaccinations",
      label: "Vaccinations",
      matchPrefixes: ["/staff/vaccinations"],
    },
    { to: "/appointments", label: "Appointments" },
    { to: "/notifications", label: "Notifications", badge: unreadCount },
    { to: "/reports", label: "Reports" },
  ];

  const parentLinks = [
    { to: "/parent/dashboard", label: "Dashboard" },
    {
      to: "/parent/children",
      label: "My Children",
      matchPrefixes: ["/parent/children", "/children/"],
    },
    { to: "/parent/schedule", label: "Vaccination Schedule" },
    { to: "/appointments", label: "Appointments" },
    { to: "/notifications", label: "Notifications", badge: unreadCount },
    { to: "/profile", label: "Profile" },
  ];

  const adminLinks = [
    { to: "/admin/dashboard", label: "Dashboard" },
    { to: "/admin/hospitals", label: "Hospitals" },
    { to: "/admin/users", label: "Users" },
    { to: "/admin/vaccines", label: "Vaccines" },
    { to: "/reports", label: "Reports" },
    { to: "/notifications", label: "Notifications", badge: unreadCount },
  ];

  const navLinks =
    role === "admin"
      ? adminLinks
      : role === "staff"
      ? staffLinks
      : parentLinks;

  const isLinkActive = (item, routerActive) => {
    if (routerActive) return true;
    if (!item.matchPrefixes) return false;
    return item.matchPrefixes.some((prefix) =>
      location.pathname.startsWith(prefix)
    );
  };

  // Close menus on route change
  useEffect(() => {
    setMobileOpen(false);
    setDropdownOpen(false);
  }, [location.pathname]);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <header className="top-navbar">
      <div className="navbar-inner">
        {/* LEFT: VaxiCare Logo & Brand Name */}
        <Link to={homePath} className="navbar-brand">
          <BrandLogoIcon size={38} />
          <div className="brand-text">
            <span className="brand-name">
              Vaxi<span>Care</span>
            </span>
            <span className="brand-tagline">Child Immunization Portal</span>
          </div>
        </Link>

        {/* CENTER: Horizontal Role-Based Navigation */}
        <nav className="navbar-center" aria-label="Main Navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `top-nav-link ${isLinkActive(item, isActive) ? "active" : ""}`
              }
            >
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="nav-pill-count">{item.badge}</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* RIGHT: Notification Bell, User Profile Dropdown & Mobile Toggle */}
        <div className="navbar-right">
          <Link
            to="/notifications"
            className="nav-bell-btn"
            aria-label={`Notifications (${unreadCount} unread)`}
            title="Notifications"
          >
            <BellIcon size={19} />
            {unreadCount > 0 && (
              <span className="bell-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>

          <div className="profile-menu-wrap" ref={dropdownRef}>
            <button
              type="button"
              className="profile-trigger"
              aria-haspopup="menu"
              aria-expanded={dropdownOpen}
              onClick={() => setDropdownOpen((prev) => !prev)}
            >
              <div className="user-avatar">{initials || "U"}</div>
              <div className="user-meta">
                <strong>{user?.name || "User"}</strong>
                <span>{getRoleLabel(user?.role)}</span>
              </div>
              <span className="profile-chevron">
                <ChevronDownIcon size={15} />
              </span>
            </button>

            {dropdownOpen && (
              <div className="profile-dropdown" role="menu">
                <div className="profile-dropdown-header">
                  <strong>{user?.name}</strong>
                  <span>{user?.email}</span>
                  <span className="profile-role-pill">
                    {getRoleLabel(user?.role)}
                  </span>
                </div>

                <Link
                  to="/profile"
                  className="dropdown-item"
                  role="menuitem"
                  onClick={() => setDropdownOpen(false)}
                >
                  <UserIcon size={16} />
                  <span>My Profile</span>
                </Link>

                <Link
                  to="/notifications"
                  className="dropdown-item"
                  role="menuitem"
                  onClick={() => setDropdownOpen(false)}
                >
                  <BellIcon size={16} />
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="nav-pill-count" style={{ marginLeft: "auto" }}>
                      {unreadCount}
                    </span>
                  )}
                </Link>

                <div className="dropdown-divider" />

                <button
                  type="button"
                  className="dropdown-item dropdown-item-danger"
                  role="menuitem"
                  onClick={() => {
                    setDropdownOpen(false);
                    logout();
                  }}
                >
                  <LogoutIcon size={16} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>

      {/* MOBILE: Top Slide-Down Navigation Panel */}
      <div className={`mobile-nav-drawer ${mobileOpen ? "open" : ""}`}>
        <nav className="mobile-nav-links" aria-label="Mobile Navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `mobile-nav-link ${isLinkActive(item, isActive) ? "active" : ""}`
              }
            >
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="nav-pill-count">{item.badge}</span>
              )}
            </NavLink>
          ))}
          <NavLink
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? "active" : ""}`
            }
          >
            <span>My Profile</span>
          </NavLink>
        </nav>

        <div className="mobile-nav-user">
          <div>
            <strong style={{ fontSize: "13.5px", display: "block" }}>
              {user?.name}
            </strong>
            <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              {getRoleLabel(user?.role)}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              setMobileOpen(false);
              logout();
            }}
          >
            <LogoutIcon size={15} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
