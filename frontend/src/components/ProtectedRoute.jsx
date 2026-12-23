import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingSpinner from "./LoadingSpinner";

/**
 * Guards frontend routes by authentication state and allowed user roles.
 */
export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner text="Checking session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    const home =
      user?.role === "admin"
        ? "/admin/dashboard"
        : user?.role === "staff"
        ? "/staff/dashboard"
        : "/parent/dashboard";
    return <Navigate to={home} replace />;
  }

  return children;
}
