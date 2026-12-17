import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { SearchInput } from "../common/SearchInput";
import { Button } from "../common/Button";

function renderHighlightedText(text, query) {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="text-highlight">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function ExtractedTextViewer({
  text = "",
  extractionMethod = null,
  lineCount = null,
  truncated = false,
  averageConfidence = null,
  filename = "extracted-text",
  allowDownload = false,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const matchCount = useMemo(() => {
    const q = searchTerm.trim();
    if (!q || !text) return 0;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = text.match(new RegExp(escaped, "gi"));
    return matches ? matches.length : 0;
  }, [text, searchTerm]);

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadTxt = () => {
    if (!text) return;
    const baseName = filename.replace(/\.[^.]+$/, "");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${baseName}-extracted.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {extractionMethod && (
            <span className="badge badge-info">Method: {extractionMethod}</span>
          )}
          {typeof lineCount === "number" && (
            <span className="badge badge-neutral">{lineCount} lines</span>
          )}
          {typeof averageConfidence === "number" && (
            <span className="badge badge-success">
              Avg Confidence: {averageConfidence}%
            </span>
          )}
          {truncated && (
            <span className="badge badge-warning">
              Truncated at 50,000 characters
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopy}
            disabled={!text}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy Text"}
          </Button>

          {allowDownload && text && (
            <Button variant="secondary" size="sm" onClick={handleDownloadTxt}>
              <Download size={13} />
              Download .txt
            </Button>
          )}

          {text && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {expanded ? "Collapse" : "Expand"}
            </Button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 240px" }}>
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search inside extracted text..."
            ariaLabel="Search inside extracted text"
          />
        </div>
        {searchTerm.trim() && (
          <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            {matchCount} {matchCount === 1 ? "match" : "matches"}
          </span>
        )}
      </div>

      {text ? (
        <div className={`text-viewer ${expanded ? "expanded" : ""}`}>
          {renderHighlightedText(text, searchTerm)}
        </div>
      ) : (
        <div
          className="alert alert-info"
          style={{ justifyContent: "center", textAlign: "center" }}
        >
          No extracted text is present on this document record.
        </div>
      )}
    </div>
  );
}
