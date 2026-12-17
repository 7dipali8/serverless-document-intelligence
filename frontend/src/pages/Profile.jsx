import { useState } from "react";
import { CheckCircle2, LogOut, ShieldCheck, UserCircle2 } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { formatTimestamp } from "../utils/documentUtils";
import { Button } from "../components/common/Button";

export function ProfilePage() {
  const { user, username, updateUserName, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || username || "");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const initials = (user?.full_name || username || "U").slice(0, 2).toUpperCase();

  const handleSave = async (e) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");

    if (fullName.trim().length < 2) {
      setErrorMessage("Full name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      await updateUserName(fullName.trim());
      setStatusMessage("Profile updated.");
    } catch (err) {
      setErrorMessage(err?.message || "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">User Profile</h2>
          <p className="page-description">
            Manage your DocIntel Cloud account identity and personal workspace session.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="danger" onClick={logout}>
            <LogOut size={15} />
            Sign Out
          </Button>
        </div>
      </div>

      <div className="equal-two-col">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <UserCircle2 size={17} />
              Account Identity
            </h3>
            <span className="badge badge-success">Authenticated</span>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "var(--accent)",
                  color: "#ffffff",
                  fontSize: 18,
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {initials}
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>
                  {user?.full_name || username}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                  {user?.email || "Authenticated workspace account"}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: "12px 14px",
                borderRadius: 8,
                background: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-color)",
                fontSize: 13,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ color: "var(--text-muted)" }}>Account ID</span>
                <code style={{ fontSize: 12 }}>{user?.user_id || "—"}</code>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ color: "var(--text-muted)" }}>Email Address</span>
                <strong>{user?.email || "—"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ color: "var(--text-muted)" }}>Member Since</span>
                <span>{formatTimestamp(user?.created_at)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ color: "var(--text-muted)" }}>Workspace Isolation</span>
                <span className="badge badge-info">Private by Default</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <ShieldCheck size={17} />
              Profile Details
            </h3>
          </div>
          <div className="card-body">
            <form
              onSubmit={handleSave}
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              <div>
                <label
                  htmlFor="profile-display-name"
                  style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}
                >
                  Full Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  disabled={saving}
                />
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}
                >
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  className="input"
                  value={user?.email || ""}
                  disabled
                />
              </div>

              {statusMessage && (
                <div className="alert alert-success" style={{ padding: "8px 12px" }}>
                  <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="alert alert-danger" style={{ padding: "8px 12px" }}>
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Profile"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
