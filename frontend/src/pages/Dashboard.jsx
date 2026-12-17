import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Files,
  RefreshCw,
  Share2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useDocuments } from "../hooks/useDocuments";
import {
  API_DOCUMENTS_LIMIT,
  extractExtension,
  formatShortDate,
  isActiveStatus,
  isProcessedStatus,
} from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { ErrorState } from "../components/common/ErrorState";
import { Loader } from "../components/common/Loader";
import { StatCard } from "../components/dashboard/StatCard";
import {
  BarDistributionChart,
  TimelineBarChart,
} from "../components/dashboard/ProcessingChart";
import { RecentDocuments } from "../components/dashboard/RecentDocuments";
import { ActivityFeed } from "../components/dashboard/ActivityFeed";

export function DashboardPage() {
  const navigate = useNavigate();
  const { username } = useAuth();
  const { documents, count, loading, error, refresh } = useDocuments();

  const metrics = useMemo(() => {
    const total = documents.length;
    const processed = documents.filter((d) => isProcessedStatus(d.status)).length;
    const processing = documents.filter((d) => isActiveStatus(d.status)).length;
    const rejected = documents.filter((d) => d.status === "REJECTED").length;
    const failed = documents.filter((d) => d.status === "FAILED").length;

    const statusCounts = documents.reduce((acc, doc) => {
      const s = doc.status || "UNKNOWN";
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});

    const formatCounts = documents.reduce((acc, doc) => {
      const ext = extractExtension(doc).replace(".", "").toUpperCase() || "OTHER";
      acc[ext] = (acc[ext] || 0) + 1;
      return acc;
    }, {});

    const dateBuckets = documents.reduce((acc, doc) => {
      if (!doc.created_at) return acc;
      const dayKey = doc.created_at.slice(0, 10);
      acc[dayKey] = (acc[dayKey] || 0) + 1;
      return acc;
    }, {});

    const timelinePoints = Object.entries(dateBuckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([day, val]) => ({
        label: formatShortDate(day),
        value: val,
      }));

    const statusItems = [
      { label: "EXTRACTED", value: statusCounts.EXTRACTED || 0, color: "#10b981" },
      { label: "NO_TEXT_FOUND", value: statusCounts.NO_TEXT_FOUND || 0, color: "#3b82f6" },
      { label: "RECEIVED", value: statusCounts.RECEIVED || 0, color: "#f59e0b" },
      { label: "REJECTED", value: statusCounts.REJECTED || 0, color: "#ef4444" },
      { label: "FAILED", value: statusCounts.FAILED || 0, color: "#b91c1c" },
    ].filter((item) => item.value > 0);

    const formatItems = Object.entries(formatCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({
        label,
        value,
        color: "#2563eb",
      }));

    const outcomeItems =
      total > 0
        ? [
            {
              label: "Successful (EXTRACTED / NO_TEXT_FOUND)",
              value: processed,
              color: "#10b981",
            },
            {
              label: "Rejected / Failed",
              value: rejected + failed,
              color: "#ef4444",
            },
            {
              label: "In Progress (RECEIVED / PROCESSING)",
              value: processing,
              color: "#f59e0b",
            },
          ].filter((item) => item.value > 0)
        : [];

    const recentDocs = [...documents]
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .slice(0, 5);

    return {
      total,
      processed,
      processing,
      rejected,
      failed,
      timelinePoints,
      statusItems,
      formatItems,
      outcomeItems,
      recentDocs,
    };
  }, [documents]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Welcome back, {username}</h2>
          <p className="page-description">
            Personal document workspace summary based on up to{" "}
            {API_DOCUMENTS_LIMIT} recent documents in your account
            {count ? ` (${count} loaded)` : ""}.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => navigate("/upload")}>
            <UploadCloud size={15} />
            Upload Document
          </Button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={refresh} />}

      {loading && documents.length === 0 ? (
        <Loader label="Loading your document workspace..." />
      ) : (
        <>
          <div className="stats-grid">
            <StatCard
              title="My Documents"
              value={metrics.total}
              subtitle={`Up to ${API_DOCUMENTS_LIMIT} recent items`}
              icon={Files}
              tone="neutral"
            />
            <StatCard
              title="Successfully Processed"
              value={metrics.processed}
              subtitle="EXTRACTED + NO_TEXT_FOUND"
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard
              title="Currently Processing"
              value={metrics.processing}
              subtitle="RECEIVED / PROCESSING"
              icon={Clock}
              tone="warning"
            />
            <StatCard
              title="Rejected Documents"
              value={metrics.rejected}
              subtitle="Status: REJECTED"
              icon={XCircle}
              tone="danger"
            />
            <StatCard
              title="Failed Documents"
              value={metrics.failed}
              subtitle="Status: FAILED"
              icon={AlertTriangle}
              tone="danger"
            />
          </div>

          <div
            className="card"
            style={{
              padding: "14px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 650 }}>Quick Actions</span>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button size="sm" onClick={() => navigate("/upload")}>
                <UploadCloud size={14} />
                Upload Document
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/documents")}
              >
                <Files size={14} />
                My Documents
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/shared")}
              >
                <Share2 size={14} />
                Shared Documents
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/monitor")}
              >
                <Activity size={14} />
                Processing Activity
              </Button>
            </div>
          </div>

          <div className="charts-grid">
            <TimelineBarChart
              title="Documents Uploaded Over Time"
              subtitle={`Daily uploads across your recent records (max ${API_DOCUMENTS_LIMIT})`}
              points={metrics.timelinePoints}
            />
            <BarDistributionChart
              title="Processing Status Distribution"
              subtitle="Breakdown across your account documents"
              items={metrics.statusItems}
            />
            <BarDistributionChart
              title="Document Format Distribution"
              subtitle="File types in your personal workspace"
              items={metrics.formatItems}
            />
            <BarDistributionChart
              title="Successful vs Rejected / Failed"
              subtitle="Processing outcome breakdown"
              items={metrics.outcomeItems}
            />
          </div>

          <div className="two-col-grid">
            <RecentDocuments
              documents={metrics.recentDocs}
              onSelectDocument={(doc) =>
                navigate(`/documents/${doc.document_id}`, { state: { doc } })
              }
            />
            <ActivityFeed documents={documents} />
          </div>
        </>
      )}
    </>
  );
}
