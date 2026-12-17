import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Clock,
  Eye,
  Pause,
  Play,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useDocuments } from "../hooks/useDocuments";
import { usePolling } from "../hooks/usePolling";
import { useTheme } from "../hooks/useTheme";
import {
  extractFilename,
  formatTimestamp,
  isActiveStatus,
  isProcessedStatus,
} from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { Loader } from "../components/common/Loader";
import { DocumentStatusBadge } from "../components/documents/DocumentStatusBadge";

export function ProcessingMonitorPage() {
  const navigate = useNavigate();
  const { preferences } = useTheme();
  const { documents, loading, error, lastUpdated, refresh } = useDocuments();
  const [autoPoll, setAutoPoll] = useState(true);

  const pollEnabled = autoPoll && error?.status !== 503;

  usePolling(
    () => {
      if (!loading) refresh();
    },
    preferences.autoRefreshIntervalMs || 10000,
    pollEnabled
  );

  const activeDocs = documents.filter((d) => isActiveStatus(d.status));
  const completedDocs = documents.filter((d) => isProcessedStatus(d.status));
  const rejectedDocs = documents.filter((d) => d.status === "REJECTED");
  const failedDocs = documents.filter((d) => d.status === "FAILED");

  const sortedHistory = [...documents].sort((a, b) =>
    (b.processed_at || b.created_at || "").localeCompare(
      a.processed_at || a.created_at || ""
    )
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Processing Activity</h2>
          <p className="page-description">
            Track active, completed, and rejected documents across your personal
            workspace.
          </p>
        </div>

        <div className="page-actions">
          <Button
            variant="secondary"
            onClick={() => setAutoPoll((prev) => !prev)}
            disabled={error?.status === 503}
          >
            {pollEnabled ? <Pause size={14} /> : <Play size={14} />}
            {pollEnabled
              ? `Auto-Refresh (${Math.round(
                  (preferences.autoRefreshIntervalMs || 10000) / 1000
                )}s)`
              : "Auto-Refresh Off"}
          </Button>
          <Button variant="primary" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      {lastUpdated && (
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Last synced: {formatTimestamp(lastUpdated)}
        </div>
      )}

      {error && <ErrorState error={error} onRetry={refresh} />}

      {loading && documents.length === 0 ? (
        <Loader label="Loading processing activity..." />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 14,
            }}
          >
            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 650 }}>
                <Clock size={16} color="var(--status-warning-text)" />
                <span>In Queue (RECEIVED / PROCESSING)</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 750, marginTop: 8 }}>
                {activeDocs.length}
              </div>
            </div>

            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 650 }}>
                <CheckCircle2 size={16} color="var(--status-success-text)" />
                <span>Processed (EXTRACTED / NO_TEXT_FOUND)</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 750, marginTop: 8 }}>
                {completedDocs.length}
              </div>
            </div>

            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 650 }}>
                <XCircle size={16} color="var(--status-danger-text)" />
                <span>Rejected (REJECTED)</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 750, marginTop: 8 }}>
                {rejectedDocs.length}
              </div>
            </div>

            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 650 }}>
                <Activity size={16} color="var(--status-danger-text)" />
                <span>Failed (FAILED)</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 750, marginTop: 8 }}>
                {failedDocs.length}
              </div>
            </div>
          </div>

          <div className="equal-two-col">
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Currently Processing</h3>
                  <p className="card-subtitle">
                    Documents currently in <code>RECEIVED</code> or <code>PROCESSING</code>
                  </p>
                </div>
              </div>
              {activeDocs.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="No documents currently in queue"
                  description="All visible documents have finished processing."
                />
              ) : (
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {activeDocs.map((doc) => (
                    <div
                      key={doc.document_id}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: "1px solid var(--border-color)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 650 }}>{extractFilename(doc)}</div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          Uploaded: {formatTimestamp(doc.created_at)}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <DocumentStatusBadge status={doc.status} />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`/documents/${doc.document_id}`, { state: { doc } })
                          }
                        >
                          <Eye size={13} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Rejected & Failed Documents</h3>
                  <p className="card-subtitle">
                    Files that did not pass validation or encountered errors
                  </p>
                </div>
              </div>
              {rejectedDocs.length + failedDocs.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No rejections or failures"
                  description="None of your recent documents were rejected or failed."
                />
              ) : (
                <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[...rejectedDocs, ...failedDocs].map((doc) => (
                    <div
                      key={doc.document_id}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: "1px solid var(--status-danger-border)",
                        background: "var(--status-danger-bg)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 650 }}>{extractFilename(doc)}</div>
                        <div style={{ fontSize: 12 }}>
                          {doc.rejection_reason ||
                            doc.error ||
                            "No additional reason recorded"}
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          navigate(`/documents/${doc.document_id}`, { state: { doc } })
                        }
                      >
                        Inspect
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Processing History</h3>
                <p className="card-subtitle">
                  Ordered by most recent activity timestamp
                </p>
              </div>
            </div>
            {sortedHistory.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No processing history available"
                description="Upload a document to view processing milestones here."
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Status</th>
                      <th>Method</th>
                      <th>Uploaded</th>
                      <th>Processed</th>
                      <th>Notification</th>
                      <th style={{ textAlign: "right" }}>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedHistory.map((doc) => (
                      <tr key={doc.document_id}>
                        <td style={{ fontWeight: 600 }}>{extractFilename(doc)}</td>
                        <td>
                          <DocumentStatusBadge status={doc.status} />
                        </td>
                        <td>
                          {doc.extraction_method ? (
                            <code>{doc.extraction_method}</code>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {formatTimestamp(doc.created_at)}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {formatTimestamp(doc.processed_at)}
                        </td>
                        <td>{doc.notification_status || "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              navigate(`/documents/${doc.document_id}`, { state: { doc } })
                            }
                          >
                            <Eye size={13} />
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
