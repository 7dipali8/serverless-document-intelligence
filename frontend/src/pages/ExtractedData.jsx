import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSearch, RefreshCw, UploadCloud } from "lucide-react";
import { useDocuments } from "../hooks/useDocuments";
import {
  extractFilename,
  formatTimestamp,
  isProcessedStatus,
} from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { Loader } from "../components/common/Loader";
import { DocumentStatusBadge } from "../components/documents/DocumentStatusBadge";
import { ExtractedTextViewer } from "../components/documents/ExtractedTextViewer";

export function ExtractedDataPage() {
  const navigate = useNavigate();
  const { documents, loading, error, refresh } = useDocuments();
  const [selectedId, setSelectedId] = useState("");

  const processedDocs = useMemo(() => {
    return documents.filter(
      (doc) => isProcessedStatus(doc.status) || Boolean(doc.extracted_text)
    );
  }, [documents]);

  const activeDoc = useMemo(() => {
    if (processedDocs.length === 0) return null;
    return (
      processedDocs.find((d) => d.document_id === selectedId) || processedDocs[0]
    );
  }, [processedDocs, selectedId]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Extracted Text Explorer</h2>
          <p className="page-description">
            Search, copy, and download extracted text from your processed documents.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={refresh} />}

      {loading && documents.length === 0 ? (
        <Loader label="Loading extracted text..." />
      ) : processedDocs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FileSearch}
            title="No processed documents available"
            description="Once your uploaded documents finish text extraction, you can inspect and export their contents here."
            action={
              <Button onClick={() => navigate("/upload")}>
                <UploadCloud size={15} />
                Upload a Document
              </Button>
            }
          />
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <div style={{ flex: "1 1 300px" }}>
              <label
                htmlFor="extracted-doc-select"
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 650,
                  color: "var(--text-muted)",
                  marginBottom: 6,
                }}
              >
                SELECT PROCESSED DOCUMENT
              </label>
              <select
                id="extracted-doc-select"
                className="select"
                value={activeDoc?.document_id || ""}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {processedDocs.map((doc) => (
                  <option key={doc.document_id} value={doc.document_id}>
                    {extractFilename(doc)} ({doc.extraction_method || doc.status})
                  </option>
                ))}
              </select>
            </div>

            {activeDoc && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <DocumentStatusBadge status={activeDoc.status} />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Processed: {formatTimestamp(activeDoc.processed_at)}
                </span>
              </div>
            )}
          </div>

          {activeDoc && (
            <div className="card-body">
              <ExtractedTextViewer
                text={activeDoc.extracted_text || ""}
                extractionMethod={activeDoc.extraction_method}
                lineCount={activeDoc.line_count}
                truncated={Boolean(activeDoc.truncated)}
                averageConfidence={activeDoc.average_confidence}
                filename={extractFilename(activeDoc)}
                allowDownload={Boolean(activeDoc.extracted_text)}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
