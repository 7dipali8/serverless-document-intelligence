import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  XCircle,
} from "lucide-react";
import {
  extractExtension,
  extractFilename,
  formatBytes,
  formatTimestamp,
  isProcessedStatus,
} from "../../utils/documentUtils";
import { DocumentStatusBadge } from "./DocumentStatusBadge";
import { ExtractedTextViewer } from "./ExtractedTextViewer";

function buildStages(doc) {
  const status = doc?.status;
  const rejected = status === "REJECTED";
  const failed = status === "FAILED";
  const processed = isProcessedStatus(status);
  const hasMetadata = Boolean(doc?.processed_at);
  const notifStatus = doc?.notification_status;

  return [
    {
      label: "1. Uploaded",
      state: doc?.object_key ? "confirmed" : "unavailable",
      detail: doc?.created_at
        ? `Received at ${formatTimestamp(doc.created_at)}`
        : "Uploaded to workspace",
    },
    {
      label: "2. Validated",
      state: rejected ? "rejected" : status ? "confirmed" : "unavailable",
      detail: rejected
        ? doc.rejection_reason || "Rejected during document validation"
        : "File format, size, and signature verified",
    },
    {
      label: "3. Text Extracted",
      state: processed
        ? "confirmed"
        : rejected || failed
        ? "skipped"
        : "pending",
      detail: processed
        ? `${doc.extraction_method || "Extractor"} (${doc.line_count ?? 0} lines)`
        : rejected
        ? "Skipped due to validation rejection"
        : "Awaiting extraction completion",
    },
    {
      label: "4. Saved to Workspace",
      state: hasMetadata
        ? "confirmed"
        : rejected || failed
        ? "skipped"
        : "pending",
      detail: hasMetadata
        ? `Indexed at ${formatTimestamp(doc.processed_at)}`
        : "Processing timestamp not yet recorded",
    },
    {
      label: "5. Notification Sent",
      state:
        notifStatus === "PUBLISHED"
          ? "confirmed"
          : notifStatus === "PENDING"
          ? "pending"
          : "unavailable",
      detail:
        notifStatus === "PUBLISHED"
          ? "Completion alert published"
          : notifStatus === "PENDING"
          ? "Alert queued"
          : "Notification status not recorded",
    },
  ];
}

function StageIcon({ state }) {
  if (state === "confirmed") {
    return <CheckCircle2 size={16} color="var(--status-success-text)" />;
  }
  if (state === "rejected") {
    return <XCircle size={16} color="var(--status-danger-text)" />;
  }
  if (state === "pending") {
    return <Clock size={16} color="var(--status-warning-text)" />;
  }
  return <HelpCircle size={16} color="var(--text-muted)" />;
}

export function DocumentDetailsView({ doc }) {
  if (!doc) return null;

  const filename = extractFilename(doc);
  const ext = extractExtension(filename);
  const stages = buildStages(doc);

  const infoRows = [
    { label: "Document Name", value: filename },
    { label: "Document ID", value: doc.document_id || "—", mono: true },
    { label: "Account Owner", value: doc.user_id || "—", mono: true },
    { label: "File Type", value: doc.content_type || ext || "—" },
    { label: "File Size", value: formatBytes(doc.file_size) },
    { label: "Upload Date", value: formatTimestamp(doc.created_at) },
    { label: "Processed At", value: formatTimestamp(doc.processed_at) },
    { label: "Extraction Method", value: doc.extraction_method || "—" },
    {
      label: "Line Count",
      value: typeof doc.line_count === "number" ? String(doc.line_count) : "—",
    },
    {
      label: "Truncated",
      value:
        typeof doc.truncated === "boolean"
          ? doc.truncated
            ? "Yes (50,000 char cap)"
            : "No"
          : "—",
    },
    {
      label: "Average Confidence",
      value:
        typeof doc.average_confidence === "number"
          ? `${doc.average_confidence}%`
          : "—",
    },
    { label: "Notification Status", value: doc.notification_status || "—" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {doc.status === "REJECTED" && (
        <div className="alert alert-danger">
          <XCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Document Rejected:</strong>{" "}
            {doc.rejection_reason ||
              "Rejected during document validation (no further reason supplied)."}
          </div>
        </div>
      )}

      {doc.status === "FAILED" && (
        <div className="alert alert-danger">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Processing Failed:</strong>{" "}
            {doc.error ||
              doc.failure_reason ||
              "Processing failed without an additional error message."}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{filename}</h2>
            <p className="card-subtitle">
              {doc.shared_by
                ? `Shared with you by ${doc.shared_by} (${doc.access_role || "viewer"})`
                : `Private Workspace Document • Owner: ${doc.user_id}`}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {doc.access_role && (
              <span className="badge badge-info">
                Access: {doc.access_role.toUpperCase()}
              </span>
            )}
            <DocumentStatusBadge status={doc.status} />
          </div>
        </div>
        <div className="card-body">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: 14,
            }}
          >
            {infoRows.map((row) => (
              <div
                key={row.label}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: "var(--bg-surface-subtle)",
                  border: "1px solid var(--border-color)",
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 650,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "var(--text-muted)",
                    marginBottom: 4,
                  }}
                >
                  {row.label}
                </div>
                <div
                  className={row.mono ? "mono" : ""}
                  style={{
                    fontSize: row.mono ? 12 : 13.5,
                    fontWeight: 600,
                    wordBreak: "break-all",
                  }}
                >
                  {row.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Processing Stages</h3>
            <p className="card-subtitle">
              Confirmed workflow milestones for this document
            </p>
          </div>
        </div>
        <div className="card-body">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: 12,
            }}
          >
            {stages.map((stage) => (
              <div
                key={stage.label}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border-color)",
                  background: "var(--bg-surface-subtle)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <StageIcon state={stage.state} />
                  <span style={{ fontWeight: 650, fontSize: 13 }}>
                    {stage.label}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {stage.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Extracted Content</h3>
            <p className="card-subtitle">
              Search, inspect, copy, or export extracted document text
            </p>
          </div>
        </div>
        <div className="card-body">
          <ExtractedTextViewer
            text={doc.extracted_text || ""}
            extractionMethod={doc.extraction_method}
            lineCount={doc.line_count}
            truncated={Boolean(doc.truncated)}
            averageConfidence={doc.average_confidence}
            filename={filename}
            allowDownload={Boolean(doc.extracted_text)}
          />
        </div>
      </div>
    </div>
  );
}
