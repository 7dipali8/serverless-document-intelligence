import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Cloud, Info, Mail, Moon, Sun } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { Button } from "../components/common/Button";

export function ForgotPasswordPage() {
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setFeedback(
      "Password reset emails are a planned feature and require backend recovery endpoints before reset links can be issued. No email was sent."
    );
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
                Reset Password
              </h1>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                DocIntel Cloud Account Recovery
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

        <div className="alert alert-warning" style={{ padding: "10px 12px" }}>
          <Info size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 12.5 }}>
            <strong>Planned Feature:</strong> Self-service password recovery requires
            backend token issuance and email delivery support.
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div>
            <label
              htmlFor="forgot-email"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
            >
              Account Email Address
            </label>
            <input
              id="forgot-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
            />
          </div>

          {feedback && (
            <div role="status" className="alert alert-info" style={{ padding: "10px 12px" }}>
              {feedback}
            </div>
          )}

          <Button type="submit" style={{ width: "100%", height: 40 }}>
            <Mail size={15} />
            Request Reset Link (Planned)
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
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
