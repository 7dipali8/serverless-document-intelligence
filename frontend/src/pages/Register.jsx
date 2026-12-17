import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Cloud, Moon, Sun, UserPlus } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { Button } from "../components/common/Button";
import { Loader } from "../components/common/Loader";

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password and confirmation do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
      });
      navigate("/login", {
        replace: true,
        state: { registeredEmail: trimmedEmail },
      });
    } catch (err) {
      setError(
        err?.message || "Unable to create your account. Please try again."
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
                Create DocIntel Cloud Account
              </h1>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                Personal Document Workspace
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

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div>
            <label
              htmlFor="reg-name"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Morgan"
              autoComplete="name"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}
            >
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@company.com"
              autoComplete="email"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}
            >
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label
              htmlFor="reg-confirm"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}
            >
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              className="input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              autoComplete="new-password"
              required
              disabled={submitting}
            />
          </div>

          {error && (
            <div role="alert" className="alert alert-danger" style={{ padding: "10px 12px" }}>
              {error}
            </div>
          )}

          <Button type="submit" disabled={submitting} style={{ width: "100%", height: 40 }}>
            {submitting ? (
              <Loader inline label="Creating account..." />
            ) : (
              <>
                <UserPlus size={15} />
                Create Account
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
          }}
        >
          <Link
            to="/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontWeight: 600,
            }}
          >
            <ArrowLeft size={14} />
            Already have an account? Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
