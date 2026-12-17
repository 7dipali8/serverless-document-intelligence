import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, RefreshCw, Share2 } from "lucide-react";
import { getDocumentById } from "../api/documents";
import { useAuth } from "../hooks/useAuth";
import { isValidDocumentId } from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { ErrorState } from "../components/common/ErrorState";
import { Loader } from "../components/common/Loader";
import { DocumentDetailsView } from "../components/documents/DocumentDetails";
import { ShareDocumentModal } from "../components/documents/ShareDocumentModal";

export function DocumentDetailsPage() {
  const { documentId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { authHeader } = useAuth();

  const [doc, setDoc] = useState(location.state?.doc || null);
  const [loading, setLoading] = useState(!location.state?.doc);
  const [error, setError] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  const fetchDocument = useCallback(
    async (signal = null) => {
      if (!documentId || !isValidDocumentId(documentId)) {
        setError({
          status: 400,
          message:
            "Invalid Document ID format. Expected a 64-character hexadecimal ID.",
        });
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const result = await getDocumentById(documentId, authHeader, signal);
        setDoc(result);
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [documentId, authHeader]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchDocument(controller.signal);
    return () => controller.abort();
  }, [fetchDocument]);

  const isOwner = !doc?.access_role || doc.access_role === "owner";

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Document Details</h2>
          <p className="page-description">
            Metadata, processing stages, and extracted content for your document.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={() => navigate("/documents")}>
            <ArrowLeft size={15} />
            My Documents
          </Button>
          {doc && isOwner && (
            <Button variant="secondary" onClick={() => setShareOpen(true)}>
              <Share2 size={15} />
              Share
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => fetchDocument()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh Status
          </Button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={() => fetchDocument()} />}

      {loading && !doc ? (
        <Loader label="Loading document details..." />
      ) : (
        <DocumentDetailsView doc={doc} />
      )}

      <ShareDocumentModal
        document={doc}
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
      />
    </>
  );
}
