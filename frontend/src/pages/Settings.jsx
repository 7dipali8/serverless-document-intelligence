import { useCallback, useEffect, useState } from "react";
import { Activity, Moon, RefreshCw, ShieldCheck, Sun } from "lucide-react";
import { checkApiHealth } from "../api/client";
import { listDocuments } from "../api/documents";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { formatTimestamp } from "../utils/documentUtils";
import { Button } from "../components/common/Button";

export function SettingsPage() {
  const { authHeader, username } = useAuth();
  const { theme, setTheme, preferences, updatePreferences } = useTheme();

  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [historyStatus, setHistoryStatus] = useState("checking");
  const [checking, setChecking] = useState(false);

  const runDiagnostics = useCallback(async () => {
    setChecking(true);
    setHealthError("");
    try {
      const h = await checkApiHealth();
      setHealth(h);
    } catch (err) {
      setHealth(null);
      setHealthError(err?.message || "Service is currently unreachable.");
    }

    try {
      await listDocuments(authHeader);
      setHistoryStatus("available");
    } catch (err) {
      if (err?.status === 503) {
        setHistoryStatus("restricted");
      } else {
        setHistoryStatus("unavailable");
      }
    } finally {
      setChecking(false);
    }
  }, [authHeader]);

  useEffect(() => {
    runDiagnostics();
  }, [runDiagnostics]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Settings</h2>
          <p className="page-description">
            Customize your DocIntel Cloud workspace appearance, table density, and
            refresh behavior.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={runDiagnostics} disabled={checking}>
            <RefreshCw size={15} className={checking ? "spin" : ""} />
            Check Service Status
          </Button>
        </div>
      </div>

      <div className="equal-two-col">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Appearance & Display</h3>
              <p className="card-subtitle">Personal interface preferences</p>
            </div>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 650, marginBottom: 8 }}>Theme</div>
              <div style={{ display: "flex", gap: 10 }}>
                <Button
                  variant={theme === "light" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setTheme("light")}
                >
                  <Sun size={14} />
                  Light Mode
                </Button>
                <Button
                  variant={theme === "dark" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setTheme("dark")}
                >
                  <Moon size={14} />
                  Dark Mode
                </Button>
              </div>
            </div>

            <div>
              <label
                htmlFor="pref-page-size"
                style={{ display: "block", fontSize: 13, fontWeight: 650, marginBottom: 6 }}
              >
                Document Table Rows per Page
              </label>
              <select
                id="pref-page-size"
                className="select"
                value={preferences.pageSize}
                onChange={(e) =>
                  updatePreferences({ pageSize: Number(e.target.value) })
                }
              >
                <option value={10}>10 rows</option>
                <option value={25}>25 rows</option>
                <option value={50}>50 rows</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pref-poll-interval"
                style={{ display: "block", fontSize: 13, fontWeight: 650, marginBottom: 6 }}
              >
                Processing Activity Refresh Interval
              </label>
              <select
                id="pref-poll-interval"
                className="select"
                value={preferences.autoRefreshIntervalMs}
                onChange={(e) =>
                  updatePreferences({
                    autoRefreshIntervalMs: Number(e.target.value),
                  })
                }
              >
                <option value={5000}>5 seconds</option>
                <option value={10000}>10 seconds</option>
                <option value={30000}>30 seconds</option>
              </select>
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(preferences.compactTables)}
                onChange={(e) =>
                  updatePreferences({ compactTables: e.target.checked })
                }
              />
              <span>Use compact table row density</span>
            </label>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Activity size={16} />
                Workspace Service Status
              </h3>
              <p className="card-subtitle">
                Current availability of DocIntel Cloud capabilities
              </p>
            </div>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "10px 12px",
                borderRadius: 8,
                background: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-color)",
              }}
            >
              <span style={{ fontWeight: 600 }}>Document Upload & Processing</span>
              {health ? (
                <span className="badge badge-success">Online</span>
              ) : (
                <span className="badge badge-danger">Unavailable</span>
              )}
            </div>

            {health && (
              <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                Last verified: {formatTimestamp(health.timestamp)}
              </div>
            )}

            {healthError && (
              <div className="alert alert-danger" style={{ padding: "8px 12px" }}>
                {healthError}
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "10px 12px",
                borderRadius: 8,
                background: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-color)",
              }}
            >
              <span style={{ fontWeight: 600 }}>Personal Document History</span>
              {historyStatus === "available" ? (
                <span className="badge badge-success">Available</span>
              ) : historyStatus === "restricted" ? (
                <span className="badge badge-warning">Temporarily Restricted</span>
              ) : (
                <span className="badge badge-neutral">Checking</span>
              )}
            </div>

            <div
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                background: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-color)",
                fontSize: 12.5,
              }}
            >
              <div style={{ fontWeight: 650, marginBottom: 4, display: "flex", gap: 6, alignItems: "center" }}>
                <ShieldCheck size={14} />
                Account Summary
              </div>
              <div style={{ color: "var(--text-secondary)" }}>
                Signed in as <strong>{username}</strong> • Credentials are held in
                memory only for your active browser session.
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
