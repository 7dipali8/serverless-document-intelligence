import { Activity, Bell, CheckCircle2, UploadCloud, XCircle } from "lucide-react";
import { extractFilename, formatTimestamp } from "../../utils/documentUtils";
import { EmptyState } from "../common/EmptyState";

function deriveRealActivityEvents(documents) {
  const events = [];

  for (const doc of documents) {
    const filename = extractFilename(doc);
    if (doc.created_at) {
      events.push({
        id: `${doc.document_id}-created`,
        type: doc.status === "REJECTED" ? "rejected" : "created",
        title:
          doc.status === "REJECTED"
            ? `${filename} was rejected`
            : `${filename} uploaded (${doc.status || "RECEIVED"})`,
        detail:
          doc.status === "REJECTED"
            ? doc.rejection_reason || "Rejected during document validation"
            : `Document ID: ${doc.document_id?.slice(0, 12) || "N/A"}…`,
        timestamp: doc.created_at,
      });
    }

    if (doc.processed_at) {
      events.push({
        id: `${doc.document_id}-processed`,
        type: "processed",
        title: `${filename} → ${doc.status}`,
        detail: `${doc.extraction_method || "Extraction"} (${doc.line_count ?? 0} lines)`,
        timestamp: doc.processed_at,
      });
    }

    if (doc.notification_status === "PUBLISHED" && doc.processed_at) {
      events.push({
        id: `${doc.document_id}-notif`,
        type: "notif",
        title: `Completion notification sent for ${filename}`,
        detail: "Processing alert recorded on document",
        timestamp: doc.processed_at,
      });
    }
  }

  return events
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);
}

export function ActivityFeed({ documents }) {
  const events = deriveRealActivityEvents(documents);

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">Recent Activity</h3>
          <p className="card-subtitle">
            Timestamped milestones from your document records
          </p>
        </div>
      </div>
      <div className="card-body" style={{ padding: events.length ? "12px 18px" : 20 }}>
        {events.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No recorded activity"
            description="Activity events appear once documents are uploaded and processed in your workspace."
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {events.map((ev) => {
              let Icon = UploadCloud;
              let color = "var(--accent-text)";
              if (ev.type === "processed") {
                Icon = CheckCircle2;
                color = "var(--status-success-text)";
              } else if (ev.type === "rejected") {
                Icon = XCircle;
                color = "var(--status-danger-text)";
              } else if (ev.type === "notif") {
                Icon = Bell;
                color = "var(--status-info-text)";
              }

              return (
                <div
                  key={ev.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    paddingBottom: 10,
                    borderBottom: "1px solid var(--border-color)",
                  }}
                >
                  <Icon size={16} color={color} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {ev.title}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                      {ev.detail}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                      {formatTimestamp(ev.timestamp)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
