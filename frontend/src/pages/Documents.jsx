import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Files, RefreshCw, Search, UploadCloud } from "lucide-react";
import { getDocumentById } from "../api/documents";
import { useAuth } from "../hooks/useAuth";
import { useDocuments } from "../hooks/useDocuments";
import { useTheme } from "../hooks/useTheme";
import {
  extractExtension,
  extractFilename,
  isValidDocumentId,
} from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { TableSkeleton } from "../components/common/Loader";
import { Modal } from "../components/common/Modal";
import { DocumentFilters } from "../components/documents/DocumentFilters";
import { DocumentTable } from "../components/documents/DocumentTable";
import { ExtractedTextViewer } from "../components/documents/ExtractedTextViewer";
import { ShareDocumentModal } from "../components/documents/ShareDocumentModal";

export function DocumentsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { authHeader, username } = useAuth();
  const { preferences } = useTheme();
  const { documents, count, loading, error, refresh } = useDocuments();

  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [sortField, setSortField] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [page, setPage] = useState(1);

  const [refreshingId, setRefreshingId] = useState(null);
  const [overrideDocs, setOverrideDocs] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);
  const [shareDoc, setShareDoc] = useState(null);

  const [directId, setDirectId] = useState("");
  const [directError, setDirectError] = useState("");
  const [directLoading, setDirectLoading] = useState(false);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q !== null && q !== search) {
      setSearch(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const mergedDocs = useMemo(() => {
    return documents.map((doc) =>
      doc.document_id && overrideDocs[doc.document_id]
        ? overrideDocs[doc.document_id]
        : doc
    );
  }, [documents, overrideDocs]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = mergedDocs.filter((doc) => {
      const name = extractFilename(doc).toLowerCase();
      const ext = extractExtension(name);

      if (q && !name.includes(q) && !(doc.document_id || "").includes(q)) {
        return false;
      }
      if (statusFilter !== "ALL" && doc.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && ext !== typeFilter) {
        return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      let cmp = 0;
      if (sortField === "name") {
        cmp = extractFilename(a).localeCompare(extractFilename(b));
      } else {
        cmp = (a.created_at || "").localeCompare(b.created_at || "");
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [mergedDocs, search, statusFilter, typeFilter, sortField, sortDirection]);

  const pageSize = preferences.pageSize || 10;
  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedDocs = filteredAndSorted.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleToggleSort = (field) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "name" ? "asc" : "desc");
    }
    setPage(1);
  };

  const handleRefreshDocument = async (documentId) => {
    setRefreshingId(documentId);
    try {
      const updated = await getDocumentById(documentId, authHeader);
      if (updated?.document_id) {
        setOverrideDocs((prev) => ({
          ...prev,
          [updated.document_id]: updated,
        }));
      }
    } catch {
      // Keep existing record if single-item refresh fails
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDirectLookup = async (e) => {
    e.preventDefault();
    const trimmed = directId.trim();
    if (!isValidDocumentId(trimmed)) {
      setDirectError("Document ID must be a 64-character hexadecimal ID.");
      return;
    }
    setDirectError("");
    setDirectLoading(true);
    try {
      const doc = await getDocumentById(trimmed, authHeader);
      navigate(`/documents/${trimmed}`, { state: { doc } });
    } catch (err) {
      setDirectError(err?.message || "Could not retrieve document.");
    } finally {
      setDirectLoading(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">My Documents</h2>
          <p className="page-description">
            Private document library for <strong>{username}</strong> ({count} recent
            records loaded).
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

      <div className="card" style={{ padding: 16 }}>
        <form
          onSubmit={handleDirectLookup}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: "1 1 340px" }}>
            <input
              type="text"
              className="input mono"
              value={directId}
              onChange={(e) => setDirectId(e.target.value)}
              placeholder="Open a document directly by 64-character Document ID..."
              aria-label="Direct lookup by document ID"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={directLoading}>
            <Search size={14} />
            {directLoading ? "Looking up..." : "Open by ID"}
          </Button>
        </form>
        {directError && (
          <div style={{ marginTop: 8, fontSize: 12.5, color: "var(--status-danger-text)" }}>
            {directError}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header" style={{ display: "block" }}>
          <DocumentFilters
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
              if (val) setSearchParams({ q: val });
              else setSearchParams({});
            }}
            statusFilter={statusFilter}
            onStatusFilterChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            typeFilter={typeFilter}
            onTypeFilterChange={(val) => {
              setTypeFilter(val);
              setPage(1);
            }}
          />
        </div>

        {loading && documents.length === 0 ? (
          <TableSkeleton rows={6} />
        ) : pagedDocs.length === 0 ? (
          <EmptyState
            icon={Files}
            title={
              documents.length === 0
                ? "No documents in your workspace"
                : "No documents match your filters"
            }
            description={
              documents.length === 0
                ? "Upload a document to get started, or open a known Document ID above."
                : "Try clearing your filename search, status filter, or format filter."
            }
            action={
              documents.length === 0 ? (
                <Button onClick={() => navigate("/upload")}>Upload Document</Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                    setTypeFilter("ALL");
                    setSearchParams({});
                  }}
                >
                  Clear Filters
                </Button>
              )
            }
          />
        ) : (
          <DocumentTable
            documents={pagedDocs}
            sortField={sortField}
            sortDirection={sortDirection}
            onToggleSort={handleToggleSort}
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            onViewDetails={(doc) =>
              navigate(`/documents/${doc.document_id}`, { state: { doc } })
            }
            onViewText={(doc) => setPreviewDoc(doc)}
            onShare={(doc) => setShareDoc(doc)}
            onRefreshDocument={handleRefreshDocument}
            refreshingId={refreshingId}
            compact={preferences.compactTables}
          />
        )}
      </div>

      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc ? `Extracted Text — ${extractFilename(previewDoc)}` : "Extracted Text"}
      >
        {previewDoc && (
          <ExtractedTextViewer
            text={previewDoc.extracted_text || ""}
            extractionMethod={previewDoc.extraction_method}
            lineCount={previewDoc.line_count}
            truncated={Boolean(previewDoc.truncated)}
            averageConfidence={previewDoc.average_confidence}
            filename={extractFilename(previewDoc)}
            allowDownload={Boolean(previewDoc.extracted_text)}
          />
        )}
      </Modal>

      <ShareDocumentModal
        document={shareDoc}
        isOpen={Boolean(shareDoc)}
        onClose={() => setShareDoc(null)}
      />
    </>
  );
}
