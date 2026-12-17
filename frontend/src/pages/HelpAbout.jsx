import { BookOpen, CheckCircle2, Clock, HelpCircle } from "lucide-react";
import { SUPPORTED_FORMATS_META } from "../utils/documentUtils";

const FEATURE_MATRIX = [
  {
    feature: "Account Registration, Sign-In & Profile",
    status: "Operational",
    notes: "Create a personal account with hashed password storage and signed session authentication.",
  },
  {
    feature: "Secure Document Upload (up to 5 MB)",
    status: "Operational",
    notes: "Validates format, signature, and size before storing privately.",
  },
  {
    feature: "Text Extraction (PDF, DOCX, XLSX, TXT)",
    status: "Operational",
    notes: "Extracts up to 50,000 characters with line-count and truncation info.",
  },
  {
    feature: "Personal Dashboard, History & Text Viewer",
    status: "Operational",
    notes: "Displays up to 50 recent documents, search, filters, and .txt export.",
  },
  {
    feature: "Authenticated Document Sharing",
    status: "Operational",
    notes: "Share owned documents with registered users (Viewer/Editor, expiry, and revoke controls).",
  },
  {
    feature: "Image Optical Text Recognition (PNG, JPG)",
    status: "Pending Activation",
    notes: "Uploads are accepted; optical text recognition requires service activation.",
  },
  {
    feature: "Password Reset Emails",
    status: "Planned",
    notes: "Automated recovery email delivery is planned for a future release.",
  },
];

export function HelpAboutPage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Help & Support</h2>
          <p className="page-description">
            Learn how DocIntel Cloud processes documents, supported formats, and which
            platform capabilities are currently operational or planned.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <HelpCircle size={16} />
            Feature Availability (Operational vs Planned)
          </h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {FEATURE_MATRIX.map((row) => (
                <tr key={row.feature}>
                  <td style={{ fontWeight: 600 }}>{row.feature}</td>
                  <td>
                    <span
                      className={`badge ${
                        row.status === "Operational"
                          ? "badge-success"
                          : "badge-warning"
                      }`}
                    >
                      {row.status === "Operational" ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {row.status}
                    </span>
                  </td>
                  <td style={{ color: "var(--text-secondary)" }}>{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <BookOpen size={16} />
            Supported Document Formats (Max 5 MB / 50,000 Extracted Chars)
          </h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Format</th>
                <th>Extension</th>
                <th>Status</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {SUPPORTED_FORMATS_META.map((row) => (
                <tr key={row.ext}>
                  <td style={{ fontWeight: 600 }}>{row.label}</td>
                  <td>
                    <code>{row.ext}</code>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        row.ocr ? "badge-warning" : "badge-success"
                      }`}
                    >
                      {row.ocr ? "OCR Pending" : "Operational"}
                    </span>
                  </td>
                  <td style={{ color: "var(--text-secondary)" }}>{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Understanding Document Statuses</h3>
        </div>
        <div className="card-body" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            <li>
              <code>RECEIVED</code>: Your document passed initial validation and is
              queued for text extraction.
            </li>
            <li>
              <code>EXTRACTED</code>: Text extraction succeeded and content is ready to
              search, copy, or export.
            </li>
            <li>
              <code>NO_TEXT_FOUND</code>: Processing finished, but no readable text was
              detected inside the file.
            </li>
            <li>
              <code>REJECTED</code>: Validation rejected the file (for example,
              unsupported format, mismatched file signature, or invalid size).
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}
