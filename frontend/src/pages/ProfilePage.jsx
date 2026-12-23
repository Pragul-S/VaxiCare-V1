import { useState } from "react";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import { LogoutIcon, UserIcon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { getRoleLabel } from "../utils/formatters";
import { isValidEmail, isValidPhone } from "../utils/validators";

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    address: user?.address || "",
    district: user?.district || "",
    state: user?.state || "",
  });
  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });

  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");

    if (!profileForm.name.trim()) {
      setProfileErr("Name is required.");
      return;
    }
    if (!isValidEmail(profileForm.email)) {
      setProfileErr("Please enter a valid email address.");
      return;
    }
    if (!isValidPhone(profileForm.phone)) {
      setProfileErr("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.put("/auth/profile", profileForm);
      updateUser(res.data.user);
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwMsg("");
    setPwErr("");

    if (pwForm.new_password.length < 6) {
      setPwErr("New password must be at least 6 characters.");
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwErr("New passwords do not match.");
      return;
    }

    setSavingPw(true);
    try {
      const res = await api.put("/auth/change-password", {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwMsg(res.data.message);
      setPwForm({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      setPwErr(getErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <DashboardLayout title="My Profile">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Account Settings
          </span>
          <h1 className="page-main-title">My Profile &amp; Security</h1>
          <p className="page-subtitle">
            Role: <strong>{getRoleLabel(user?.role)}</strong>
            {user?.hospital_name ? ` • Assigned Hospital: ${user.hospital_name}` : ""}
          </p>
        </div>

        <div className="page-header-actions">
          <Button variant="danger" size="sm" onClick={logout}>
            <LogoutIcon size={15} />
            <span>Logout</span>
          </Button>
        </div>
      </section>

      <div className="two-col-grid">
        <div className="panel">
          <div className="panel-header">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <UserIcon size={19} />
              <h2 className="panel-title">Account Information</h2>
            </div>
          </div>

          {profileErr && <div className="alert alert-error">{profileErr}</div>}
          {profileMsg && <div className="alert alert-success">{profileMsg}</div>}

          <form onSubmit={handleProfileSubmit}>
            <FormInput
              label="Full Name"
              name="name"
              value={profileForm.name}
              onChange={(e) =>
                setProfileForm({ ...profileForm, name: e.target.value })
              }
              required
            />
            <FormInput
              label="Email Address"
              name="email"
              type="email"
              value={profileForm.email}
              onChange={(e) =>
                setProfileForm({ ...profileForm, email: e.target.value })
              }
              required
            />
            <FormInput
              label="Phone Number"
              name="phone"
              value={profileForm.phone}
              onChange={(e) =>
                setProfileForm({ ...profileForm, phone: e.target.value })
              }
              required
            />
            <FormInput
              label="Address"
              name="address"
              value={profileForm.address}
              onChange={(e) =>
                setProfileForm({ ...profileForm, address: e.target.value })
              }
            />
            <div className="form-grid">
              <FormInput
                label="District"
                name="district"
                value={profileForm.district}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, district: e.target.value })
                }
              />
              <FormInput
                label="State"
                name="state"
                value={profileForm.state}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, state: e.target.value })
                }
              />
            </div>

            <Button type="submit" variant="primary" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Update Profile"}
            </Button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Change Password</h2>
          </div>

          {pwErr && <div className="alert alert-error">{pwErr}</div>}
          {pwMsg && <div className="alert alert-success">{pwMsg}</div>}

          <form onSubmit={handlePasswordSubmit}>
            <FormInput
              label="Current Password"
              name="current_password"
              type="password"
              value={pwForm.current_password}
              onChange={(e) =>
                setPwForm({ ...pwForm, current_password: e.target.value })
              }
              required
            />
            <FormInput
              label="New Password"
              name="new_password"
              type="password"
              value={pwForm.new_password}
              onChange={(e) =>
                setPwForm({ ...pwForm, new_password: e.target.value })
              }
              required
            />
            <FormInput
              label="Confirm New Password"
              name="confirm_password"
              type="password"
              value={pwForm.confirm_password}
              onChange={(e) =>
                setPwForm({ ...pwForm, confirm_password: e.target.value })
              }
              required
            />
            <Button type="submit" variant="slate" disabled={savingPw}>
              {savingPw ? "Updating..." : "Change Password"}
            </Button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
