import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  UserCheck,
  UserMinus,
} from "lucide-react";
import {
  listDocumentShares,
  revokeDocumentShare,
  shareDocument,
  updateDocumentShare,
} from "../../api/shares";
import { useAuth } from "../../hooks/useAuth";
import { extractFilename, formatTimestamp } from "../../utils/documentUtils";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Loader } from "../common/Loader";

function computeExpiryIso(preset, customDate) {
  const now = Date.now();
  if (preset === "24h") {
    return new Date(now + 24 * 60 * 60 * 1000).toISOString();
  }
  if (preset === "7d") {
    return new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (preset === "30d") {
    return new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (preset === "custom" && customDate) {
    return new Date(`${customDate}T23:59:59.000Z`).toISOString();
  }
  return null;
}

export function ShareDocumentModal({
  document,
  isOpen,
  onClose,
  onSharesChanged = null,
}) {
  const { authHeader } = useAuth();
  const [recipientEmail, setRecipientEmail] = useState("");
  const [permission, setPermission] = useState("viewer");
  const [expiryPreset, setExpiryPreset] = useState("7d");
  const [customExpiryDate, setCustomExpiryDate] = useState("");

  const [shares, setShares] = useState([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const docId = document?.document_id;

  const loadShares = useCallback(async () => {
    if (!isOpen || !docId || !authHeader) return;
    setLoadingShares(true);
    setError("");
    try {
      const res = await listDocumentShares(docId, authHeader);
      setShares(Array.isArray(res?.shares) ? res.shares : []);
    } catch (err) {
      setError(err?.message || "Unable to load share recipients.");
    } finally {
      setLoadingShares(false);
    }
  }, [isOpen, docId, authHeader]);

  useEffect(() => {
    if (isOpen) {
      setSuccess("");
      setError("");
      loadShares();
    }
  }, [isOpen, loadShares]);

  if (!document) return null;

  const filename = extractFilename(document);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const expiresAt = computeExpiryIso(expiryPreset, customExpiryDate);
    if (expiryPreset === "custom" && !expiresAt) {
      setError("Please select an expiration date.");
      return;
    }

    setSubmitting(true);
    try {
      await shareDocument(
        docId,
        {
          recipientEmail: recipientEmail.trim().toLowerCase(),
          permission,
          expiresAt,
        },
        authHeader
      );
      setSuccess(`Shared with ${recipientEmail.trim().toLowerCase()}.`);
      setRecipientEmail("");
      await loadShares();
      if (onSharesChanged) onSharesChanged();
    } catch (err) {
      setError(err?.message || "Unable to share this document.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionChange = async (recipientUserId, nextPerm) => {
    setActionId(recipientUserId);
    setError("");
    setSuccess("");
    try {
      await updateDocumentShare(
        docId,
        recipientUserId,
        { permission: nextPerm },
        authHeader
      );
      await loadShares();
      if (onSharesChanged) onSharesChanged();
    } catch (err) {
      setError(err?.message || "Unable to update permission.");
    } finally {
      setActionId(null);
    }
  };

  const handleRevoke = async (recipientUserId, recipientEmailLabel) => {
    setActionId(recipientUserId);
    setError("");
    setSuccess("");
    try {
      await revokeDocumentShare(docId, recipientUserId, authHeader);
      setSuccess(`Revoked access for ${recipientEmailLabel}.`);
      await loadShares();
      if (onSharesChanged) onSharesChanged();
    } catch (err) {
      setError(err?.message || "Unable to revoke access.");
    } finally {
      setActionId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Share Document — ${filename}`}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div>
            <label
              htmlFor="share-recipient"
              style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
            >
              Recipient Email Address
            </label>
            <input
              id="share-recipient"
              type="email"
              className="input"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="colleague@company.com"
              required
              disabled={submitting}
            />
          </div>

          <div className="equal-two-col">
            <div>
              <label
                htmlFor="share-permission"
                style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
              >
                Permission Level
              </label>
              <select
                id="share-permission"
                className="select"
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                disabled={submitting}
              >
                <option value="viewer">Viewer (Read & export extracted text)</option>
                <option value="editor">Editor (Collaborator read/edit access)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="share-expiry"
                style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
              >
                Access Expiry
              </label>
              <select
                id="share-expiry"
                className="select"
                value={expiryPreset}
                onChange={(e) => setExpiryPreset(e.target.value)}
                disabled={submitting}
              >
                <option value="24h">Expires in 24 hours</option>
                <option value="7d">Expires in 7 days</option>
                <option value="30d">Expires in 30 days</option>
                <option value="never">No expiration</option>
                <option value="custom">Custom expiration date</option>
              </select>
            </div>
          </div>

          {expiryPreset === "custom" && (
            <div>
              <label
                htmlFor="share-custom-date"
                style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}
              >
                Custom Expiration Date (UTC end of day)
              </label>
              <input
                id="share-custom-date"
                type="date"
                className="input"
                value={customExpiryDate}
                onChange={(e) => setCustomExpiryDate(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
          )}

          {error && (
            <div role="alert" className="alert alert-danger" style={{ padding: "10px 12px" }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: 12.5 }}>{error}</span>
            </div>
          )}

          {success && (
            <div role="status" className="alert alert-success" style={{ padding: "10px 12px" }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: 12.5 }}>{success}</span>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              <UserCheck size={14} />
              {submitting ? "Sharing..." : "Grant Access"}
            </Button>
          </div>
        </form>

        <div
          style={{
            borderTop: "1px solid var(--border-color)",
            paddingTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 650 }}>
              Active Share Recipients
            </span>
            <span className="badge badge-neutral">
              {shares.length} {shares.length === 1 ? "Recipient" : "Recipients"}
            </span>
          </div>

          {loadingShares ? (
            <Loader label="Loading recipients..." />
          ) : shares.length === 0 ? (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 8,
                border: "1px dashed var(--border-strong)",
                background: "var(--bg-surface-subtle)",
                fontSize: 12.5,
                color: "var(--text-secondary)",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <CalendarClock size={15} />
              No recipients currently have access to this private document.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {shares.map((share) => {
                const busy = actionId === share.recipient_user_id;
                return (
                  <div
                    key={share.share_id}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: "1px solid var(--border-color)",
                      background: "var(--bg-surface-subtle)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 650, fontSize: 13 }}>
                        {share.recipient_email}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        {share.expires_at
                          ? `Expires: ${formatTimestamp(share.expires_at)}`
                          : "No expiration"}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <select
                        className="select"
                        style={{ width: 110, height: 30, fontSize: 12 }}
                        value={share.permission}
                        disabled={busy}
                        aria-label={`Permission for ${share.recipient_email}`}
                        onChange={(e) =>
                          handlePermissionChange(
                            share.recipient_user_id,
                            e.target.value
                          )
                        }
                      >
                        <option value="viewer">Viewer</option>
                        <option value="editor">Editor</option>
                      </select>

                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          handleRevoke(
                            share.recipient_user_id,
                            share.recipient_email
                          )
                        }
                      >
                        <UserMinus size={13} />
                        Revoke
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
