import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Eye, Info, RefreshCw } from "lucide-react";
import { useDocuments } from "../hooks/useDocuments";
import { extractFilename, formatTimestamp } from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { Loader } from "../components/common/Loader";
import { DocumentStatusBadge } from "../components/documents/DocumentStatusBadge";

export function NotificationsPage() {
  const navigate = useNavigate();
  const { documents, loading, error, refresh } = useDocuments();

  const notificationRecords = useMemo(() => {
    return documents
      .filter((doc) => Boolean(doc.notification_status))
      .sort((a, b) =>
        (b.processed_at || b.created_at || "").localeCompare(
          a.processed_at || a.created_at || ""
        )
      );
  }, [documents]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Notifications</h2>
          <p className="page-description">
            Document processing completion alerts recorded for your account.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="alert alert-info">
        <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          Processing alert delivery status (<code>PENDING</code> or{" "}
          <code>PUBLISHED</code>) is displayed when recorded on your processed documents.
          Real-time browser push notifications and email alert preferences are planned
          enhancements.
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={refresh} />}

      {loading && documents.length === 0 ? (
        <Loader label="Loading notifications..." />
      ) : notificationRecords.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            description="Completion alerts will appear here when your uploaded documents finish processing."
          />
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Document Processing Alerts</h3>
              <p className="card-subtitle">
                Notification status for your processed documents
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Document Name</th>
                  <th>Document ID</th>
                  <th>Alert Status</th>
                  <th>Processing Status</th>
                  <th>Timestamp</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {notificationRecords.map((doc) => (
                  <tr key={doc.document_id}>
                    <td style={{ fontWeight: 600 }}>{extractFilename(doc)}</td>
                    <td>
                      <code style={{ fontSize: 12 }}>
                        {doc.document_id.slice(0, 14)}…
                      </code>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          doc.notification_status === "PUBLISHED"
                            ? "badge-success"
                            : "badge-warning"
                        }`}
                      >
                        {doc.notification_status}
                      </span>
                    </td>
                    <td>
                      <DocumentStatusBadge status={doc.status} />
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {formatTimestamp(doc.processed_at || doc.created_at)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          navigate(`/documents/${doc.document_id}`, { state: { doc } })
                        }
                      >
                        <Eye size={13} />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
