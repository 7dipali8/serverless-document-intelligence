import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Sun,
} from "lucide-react";
import { checkApiHealth } from "../api/client";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { Button } from "../components/common/Button";
import { Loader } from "../components/common/Loader";

export function LoginPage() {
  const location = useLocation();
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState(location.state?.registeredEmail || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [serviceStatus, setServiceStatus] = useState({
    state: "checking",
    label: "Checking DocIntel Cloud service status...",
  });

  useEffect(() => {
    const controller = new AbortController();
    checkApiHealth(controller.signal)
      .then(() => {
        setServiceStatus({
          state: "online",
          label: "DocIntel Cloud Services Online",
        });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setServiceStatus({
          state: "offline",
          label: "DocIntel Cloud Service Currently Unavailable",
        });
      });

    return () => controller.abort();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(
        err?.message || "Unable to sign in. Please verify your email and password."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="brand-icon" aria-hidden="true">
              <Cloud size={18} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                Sign in to DocIntel Cloud
              </h1>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                Intelligent Document Workspace
              </div>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>

        <div
          className={`badge ${
            serviceStatus.state === "online"
              ? "badge-success"
              : serviceStatus.state === "checking"
              ? "badge-info"
              : "badge-warning"
          }`}
          style={{ width: "fit-content", maxWidth: "100%", whiteSpace: "normal" }}
        >
          <Activity size={13} style={{ flexShrink: 0 }} />
          <span>{serviceStatus.label}</span>
        </div>

        {location.state?.registeredEmail && (
          <div className="alert alert-success" style={{ padding: "10px 12px" }}>
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12.5 }}>
              Account created for <strong>{location.state.registeredEmail}</strong>.
              Sign in with your password to open your workspace.
            </span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div>
            <label
              htmlFor="login-email"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 6,
              }}
            >
              <label
                htmlFor="login-password"
                style={{ fontSize: 12.5, fontWeight: 600 }}
              >
                Password
              </label>
              <Link to="/forgot-password" style={{ fontSize: 12, fontWeight: 600 }}>
                Forgot password?
              </Link>
            </div>
            <div style={{ position: "relative" }}>
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                className="input"
                style={{ paddingRight: 38 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  display: "inline-flex",
                  padding: 4,
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="alert alert-danger" style={{ padding: "10px 12px" }}>
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" disabled={submitting} style={{ width: "100%", height: 40 }}>
            {submitting ? (
              <Loader inline label="Signing in..." />
            ) : (
              <>
                <Lock size={15} />
                Sign In
              </>
            )}
          </Button>
        </form>

        <div
          style={{
            borderTop: "1px solid var(--border-color)",
            paddingTop: 14,
            textAlign: "center",
            fontSize: 13,
            color: "var(--text-secondary)",
          }}
        >
          New to DocIntel Cloud?{" "}
          <Link to="/register" style={{ fontWeight: 650 }}>
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
