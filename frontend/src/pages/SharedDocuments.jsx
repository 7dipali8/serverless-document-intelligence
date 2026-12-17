import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Eye,
  Files,
  RefreshCw,
  Share2,
  ShieldCheck,
  UploadCloud,
  UserMinus,
} from "lucide-react";
import {
  listSharedByMe,
  listSharedWithMe,
  revokeDocumentShare,
} from "../api/shares";
import { useAuth } from "../hooks/useAuth";
import { formatTimestamp } from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { Loader } from "../components/common/Loader";
import { SearchInput } from "../components/common/SearchInput";
import { DocumentStatusBadge } from "../components/documents/DocumentStatusBadge";

export function SharedDocumentsPage() {
  const navigate = useNavigate();
  const { authHeader } = useAuth();
  const [activeTab, setActiveTab] = useState("shared-with-me");
  const [search, setSearch] = useState("");
  const [permissionFilter, setPermissionFilter] = useState("ALL");

  const [withMe, setWithMe] = useState([]);
  const [byMe, setByMe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [revokingId, setRevokingId] = useState(null);

  const loadShares = useCallback(async () => {
    if (!authHeader) return;
    setLoading(true);
    setError(null);
    try {
      const [inRes, outRes] = await Promise.all([
        listSharedWithMe(authHeader),
        listSharedByMe(authHeader),
      ]);
      setWithMe(Array.isArray(inRes?.shares) ? inRes.shares : []);
      setByMe(Array.isArray(outRes?.shares) ? outRes.shares : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [authHeader]);

  useEffect(() => {
    loadShares();
  }, [loadShares]);

  const activeList = activeTab === "shared-with-me" ? withMe : byMe;

  const filteredShares = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeList.filter((item) => {
      if (permissionFilter !== "ALL" && item.permission !== permissionFilter) {
        return false;
      }
      if (!q) return true;
      const name = (item.document_name || item.document_id || "").toLowerCase();
      const counterparty = (
        activeTab === "shared-with-me"
          ? item.owner_email
          : item.recipient_email
      ).toLowerCase();
      return name.includes(q) || counterparty.includes(q);
    });
  }, [activeList, search, permissionFilter, activeTab]);

  const handleRevoke = async (share) => {
    setRevokingId(share.share_id);
    setError(null);
    try {
      await revokeDocumentShare(
        share.document_id,
        share.recipient_user_id,
        authHeader
      );
      await loadShares();
    } catch (err) {
      setError(err);
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Shared Documents</h2>
          <p className="page-description">
            Access documents shared with your account and manage permissions you have
            granted to collaborators.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="secondary" onClick={loadShares} disabled={loading}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Refresh
          </Button>
          <Button variant="secondary" onClick={() => navigate("/documents")}>
            <Files size={15} />
            My Documents
          </Button>
          <Button variant="primary" onClick={() => navigate("/upload")}>
            <UploadCloud size={15} />
            Upload Document
          </Button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={loadShares} />}

      <div className="card">
        <div className="card-header">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button
              variant={activeTab === "shared-with-me" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActiveTab("shared-with-me")}
            >
              Shared with me ({withMe.length})
            </Button>
            <Button
              variant={activeTab === "shared-by-me" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActiveTab("shared-by-me")}
            >
              Shared by me ({byMe.length})
            </Button>
          </div>

          <span className="badge badge-info">
            <ShieldCheck size={12} />
            Authorized Access Only
          </span>
        </div>

        <div
          className="card-header"
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(220px, 1.5fr) minmax(180px, 1fr)",
            gap: 12,
          }}
        >
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={
              activeTab === "shared-with-me"
                ? "Search by document or owner email..."
                : "Search by document or recipient email..."
            }
            ariaLabel="Search shared documents"
          />
          <select
            className="select"
            value={permissionFilter}
            onChange={(e) => setPermissionFilter(e.target.value)}
            aria-label="Filter by permission level"
          >
            <option value="ALL">All permissions</option>
            <option value="viewer">Viewer</option>
            <option value="editor">Editor</option>
          </select>
        </div>

        {loading && activeList.length === 0 ? (
          <Loader label="Loading shared documents..." />
        ) : filteredShares.length === 0 ? (
          <EmptyState
            icon={Share2}
            title={
              activeTab === "shared-with-me"
                ? "No documents shared with you"
                : "You have not shared any documents"
            }
            description={
              activeTab === "shared-with-me"
                ? "Documents that other registered users share with your email address will appear here."
                : "Open My Documents and select Share on any owned document to grant Viewer or Editor access."
            }
            action={
              <Button variant="secondary" onClick={() => navigate("/documents")}>
                Browse My Documents
              </Button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>
                    {activeTab === "shared-with-me" ? "Shared By" : "Recipient"}
                  </th>
                  <th>Permission</th>
                  <th>Status</th>
                  <th>Expiry</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredShares.map((share) => (
                  <tr key={share.share_id}>
                    <td style={{ fontWeight: 600 }}>
                      {share.document_name || `${share.document_id.slice(0, 12)}…`}
                    </td>
                    <td>
                      {activeTab === "shared-with-me"
                        ? share.owner_email
                        : share.recipient_email}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          share.permission === "editor"
                            ? "badge-info"
                            : "badge-neutral"
                        }`}
                      >
                        {share.permission.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {share.document_status ? (
                        <DocumentStatusBadge status={share.document_status} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                      {share.expires_at
                        ? formatTimestamp(share.expires_at)
                        : "Never"}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            navigate(`/documents/${share.document_id}`)
                          }
                        >
                          <Eye size={13} />
                          Open
                        </Button>
                        {activeTab === "shared-by-me" && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={revokingId === share.share_id}
                            onClick={() => handleRevoke(share)}
                          >
                            <UserMinus size={13} />
                            Revoke
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
