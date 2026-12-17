import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../common/Button";
import { DocumentStatusBadge } from "../documents/DocumentStatusBadge";
import { formatTimestamp } from "../../utils/documentUtils";

export function UploadResult({
  presignData,
  matchedRecord,
  historyCheckState,
  historyError,
  onCheckHistory,
  checkingHistory,
}) {
  if (!presignData) return null;

  return (
    <div
      className="card"
      style={{
        padding: 18,
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div className="alert alert-success">
        <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>File Uploaded Successfully.</strong>
          <div style={{ marginTop: 3, fontSize: 12.5 }}>
            Your file has been received in cloud storage. Document validation and text
            extraction run asynchronously after upload.
          </div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        <div
          style={{
            padding: 10,
            borderRadius: 8,
            background: "var(--bg-surface-subtle)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 650 }}>
            UPLOAD REFERENCE
          </div>
          <code style={{ fontSize: 12, wordBreak: "break-all" }}>
            {presignData.object_key}
          </code>
        </div>

        <div
          style={{
            padding: 10,
            borderRadius: 8,
            background: "var(--bg-surface-subtle)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 650 }}>
            CONTENT TYPE
          </div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {presignData.content_type}
          </div>
        </div>
      </div>

      {matchedRecord ? (
        <div
          style={{
            padding: 14,
            borderRadius: 10,
            border: "1px solid var(--border-strong)",
            background: "var(--bg-surface-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                Document Registered in Workspace
              </span>
              <DocumentStatusBadge status={matchedRecord.status} />
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Document ID: <code>{matchedRecord.document_id}</code>
            </div>
            {matchedRecord.created_at && (
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Registered: {formatTimestamp(matchedRecord.created_at)}
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={onCheckHistory}
              disabled={checkingHistory}
            >
              <RefreshCw size={13} className={checkingHistory ? "spin" : ""} />
              Refresh Status
            </Button>
            <Link
              to={`/documents/${matchedRecord.document_id}`}
              className="btn btn-primary btn-sm"
            >
              View Details
              <ExternalLink size={13} />
            </Link>
          </div>
        </div>
      ) : historyCheckState === "blocked_503" ? (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Automatic Status Check Unavailable:</strong>{" "}
            {historyError?.message ||
              "Document history is temporarily unavailable."}
            <div style={{ marginTop: 4, fontSize: 12.5 }}>
              Your upload finished transferring, and background processing will still run.
              You can check My Documents later or look up a Document ID directly once
              history access is restored.
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: 12,
            borderRadius: 8,
            border: "1px solid var(--border-color)",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            {historyCheckState === "checking"
              ? "Checking your workspace for processing status..."
              : historyCheckState === "error"
              ? historyError?.message || "Could not check document status."
              : "Document is queued for processing. Check again in a few moments."}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={onCheckHistory}
            disabled={checkingHistory}
          >
            <RefreshCw size={13} className={checkingHistory ? "spin" : ""} />
            Check Status
          </Button>
        </div>
      )}
    </div>
  );
}
