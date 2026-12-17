import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  RefreshCw,
  Share2,
} from "lucide-react";
import {
  extractExtension,
  extractFilename,
  formatBytes,
  formatTimestamp,
} from "../../utils/documentUtils";
import { Button } from "../common/Button";
import { DocumentStatusBadge } from "./DocumentStatusBadge";

export function DocumentTable({
  documents,
  sortField,
  sortDirection,
  onToggleSort,
  page,
  totalPages,
  onPageChange,
  onViewDetails,
  onViewText,
  onShare,
  onRefreshDocument,
  refreshingId = null,
  compact = false,
}) {
  const cellPad = compact ? "8px 12px" : "12px 14px";

  return (
    <div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => onToggleSort("name")}
                >
                  Document Name
                  <ArrowUpDown
                    size={12}
                    style={{
                      opacity: sortField === "name" ? 1 : 0.45,
                    }}
                  />
                </button>
              </th>
              <th>Document ID</th>
              <th>File Type</th>
              <th>File Size</th>
              <th>
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => onToggleSort("created_at")}
                >
                  Upload Date
                  <ArrowUpDown
                    size={12}
                    style={{
                      opacity: sortField === "created_at" ? 1 : 0.45,
                    }}
                  />
                </button>
              </th>
              <th>Status</th>
              <th>Extraction</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const name = extractFilename(doc);
              const ext = extractExtension(name) || doc.content_type || "—";
              const isRefreshing = refreshingId === doc.document_id;
              const hasText = Boolean(doc.extracted_text);

              return (
                <tr key={doc.document_id || doc.object_key}>
                  <td style={{ padding: cellPad, fontWeight: 600, maxWidth: 240 }}>
                    <div
                      title={name}
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {name}
                    </div>
                  </td>
                  <td style={{ padding: cellPad }}>
                    <code
                      title={doc.document_id}
                      style={{
                        fontSize: 12,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {doc.document_id
                        ? `${doc.document_id.slice(0, 12)}…`
                        : "—"}
                    </code>
                  </td>
                  <td style={{ padding: cellPad }}>
                    <span className="badge badge-neutral">
                      {ext.replace(".", "").toUpperCase() || "FILE"}
                    </span>
                  </td>
                  <td style={{ padding: cellPad, whiteSpace: "nowrap" }}>
                    {formatBytes(doc.file_size)}
                  </td>
                  <td
                    style={{
                      padding: cellPad,
                      whiteSpace: "nowrap",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {formatTimestamp(doc.created_at)}
                  </td>
                  <td style={{ padding: cellPad }}>
                    <DocumentStatusBadge status={doc.status} />
                  </td>
                  <td style={{ padding: cellPad }}>
                    {doc.extraction_method ? (
                      <code style={{ fontSize: 12 }}>{doc.extraction_method}</code>
                    ) : (
                      <span style={{ color: "var(--text-muted)" }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: cellPad, textAlign: "right" }}>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onViewDetails(doc)}
                        title="View document details"
                      >
                        <Eye size={13} />
                        Details
                      </Button>

                      {hasText && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onViewText(doc)}
                          title="View extracted text"
                        >
                          <FileText size={13} />
                          Text
                        </Button>
                      )}

                      {onShare && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onShare(doc)}
                          title="Share document (Planned)"
                        >
                          <Share2 size={13} />
                          Share
                        </Button>
                      )}

                      {onRefreshDocument && doc.document_id && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          onClick={() => onRefreshDocument(doc.document_id)}
                          disabled={isRefreshing}
                          aria-label={`Refresh status for ${name}`}
                          title="Refresh status"
                        >
                          <RefreshCw
                            size={13}
                            className={isRefreshing ? "spin" : ""}
                          />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div
          style={{
            padding: "12px 16px",
            borderTop: "1px solid var(--border-color)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            Page {page} of {totalPages} ({sortField === "name" ? "Name" : "Upload Date"}{" "}
            {sortDirection === "asc" ? "↑" : "↓"})
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeft size={14} />
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
