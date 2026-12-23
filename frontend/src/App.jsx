import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AppointmentsPage from "./pages/AppointmentsPage";
import ChildDetailPage from "./pages/ChildDetailPage";
import ChildListPage from "./pages/ChildListPage";
import LoginPage from "./pages/LoginPage";
import ManageHospitalsPage from "./pages/ManageHospitalsPage";
import ManageUsersPage from "./pages/ManageUsersPage";
import ManageVaccinesPage from "./pages/ManageVaccinesPage";
import NotificationsPage from "./pages/NotificationsPage";
import ParentDashboardPage from "./pages/ParentDashboardPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterChildPage from "./pages/RegisterChildPage";
import RegisterPage from "./pages/RegisterPage";
import ReportsPage from "./pages/ReportsPage";
import StaffDashboardPage from "./pages/StaffDashboardPage";
import VaccinationManagementPage from "./pages/VaccinationManagementPage";
import VerifyInvitationPage from "./pages/VerifyInvitationPage";

function HomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role === "admin") return <Navigate to="/admin/dashboard" replace />;
  if (user?.role === "staff") return <Navigate to="/staff/dashboard" replace />;
  return <Navigate to="/parent/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-invitation" element={<VerifyInvitationPage />} />

          {/* Hospital Staff Routes */}
          <Route
            path="/staff/dashboard"
            element={
              <ProtectedRoute allowedRoles={["staff"]}>
                <StaffDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/register-child"
            element={
              <ProtectedRoute allowedRoles={["staff", "admin"]}>
                <RegisterChildPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/children"
            element={
              <ProtectedRoute allowedRoles={["staff", "admin"]}>
                <ChildListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/vaccinations"
            element={
              <ProtectedRoute allowedRoles={["staff", "admin"]}>
                <VaccinationManagementPage defaultStatus="All" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/vaccinations/upcoming"
            element={
              <ProtectedRoute allowedRoles={["staff", "admin"]}>
                <VaccinationManagementPage defaultStatus="Upcoming" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/vaccinations/missed"
            element={
              <ProtectedRoute allowedRoles={["staff", "admin"]}>
                <VaccinationManagementPage defaultStatus="Overdue" />
              </ProtectedRoute>
            }
          />

          {/* Parent Routes */}
          <Route
            path="/parent/dashboard"
            element={
              <ProtectedRoute allowedRoles={["parent"]}>
                <ParentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/parent/children"
            element={
              <ProtectedRoute allowedRoles={["parent"]}>
                <ChildListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/parent/schedule"
            element={
              <ProtectedRoute allowedRoles={["parent"]}>
                <VaccinationManagementPage defaultStatus="All" />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/hospitals"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <ManageHospitalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <ManageUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vaccines"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <ManageVaccinesPage />
              </ProtectedRoute>
            }
          />

          {/* Shared Protected Routes */}
          <Route
            path="/children/:id"
            element={
              <ProtectedRoute allowedRoles={["admin", "staff", "parent"]}>
                <ChildDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/appointments"
            element={
              <ProtectedRoute allowedRoles={["admin", "staff", "parent"]}>
                <AppointmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={["admin", "staff", "parent"]}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowedRoles={["admin", "staff"]}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={["admin", "staff", "parent"]}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
