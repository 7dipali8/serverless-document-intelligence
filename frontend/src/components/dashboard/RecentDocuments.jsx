import { ArrowRight, Files } from "lucide-react";
import { Link } from "react-router-dom";
import {
  extractExtension,
  extractFilename,
  formatTimestamp,
} from "../../utils/documentUtils";
import { DocumentStatusBadge } from "../documents/DocumentStatusBadge";
import { EmptyState } from "../common/EmptyState";
import { Button } from "../common/Button";

export function RecentDocuments({ documents, onSelectDocument }) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">Recent Documents</h3>
          <p className="card-subtitle">
            Latest documents in your personal workspace
          </p>
        </div>
        <Link to="/documents" style={{ fontSize: 13, fontWeight: 600 }}>
          View all →
        </Link>
      </div>

      {documents.length === 0 ? (
        <EmptyState
          icon={Files}
          title="No documents yet"
          description="Upload your first document to start extracting text and viewing insights."
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Filename</th>
                <th>Type</th>
                <th>Uploaded</th>
                <th>Status</th>
                <th>Extraction</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => {
                const name = extractFilename(doc);
                const ext = extractExtension(name).replace(".", "").toUpperCase();
                return (
                  <tr key={doc.document_id || doc.object_key}>
                    <td style={{ fontWeight: 600, maxWidth: 200 }}>
                      <div
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {name}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{ext || "FILE"}</span>
                    </td>
                    <td style={{ whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                      {formatTimestamp(doc.created_at)}
                    </td>
                    <td>
                      <DocumentStatusBadge status={doc.status} />
                    </td>
                    <td>
                      {doc.extraction_method ? (
                        <code style={{ fontSize: 12 }}>{doc.extraction_method}</code>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectDocument(doc)}
                      >
                        Open
                        <ArrowRight size={13} />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
