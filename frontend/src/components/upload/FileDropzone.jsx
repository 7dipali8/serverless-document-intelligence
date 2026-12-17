import { useRef, useState } from "react";
import { FileCheck2, UploadCloud, X } from "lucide-react";
import { extractExtension, formatBytes } from "../../utils/documentUtils";
import { Button } from "../common/Button";

export function FileDropzone({
  selectedFile,
  onSelectFile,
  onClearFile,
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files) => {
    if (!files || files.length === 0 || disabled) return;
    onSelectFile(files[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setDragOver(true);
  };

  const ext = selectedFile ? extractExtension(selectedFile.name) : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div
        className={`dropzone ${dragOver ? "active" : ""}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOver(false)}
        onClick={() => !disabled && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Select or drag and drop a document"
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          style={{ display: "none" }}
          accept=".pdf,.docx,.xlsx,.txt,.png,.jpg,.jpeg"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          disabled={disabled}
        />

        <div
          style={{
            width: 48,
            height: 48,
            margin: "0 auto 12px",
            borderRadius: 12,
            background: "var(--accent-soft)",
            color: "var(--accent-text)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <UploadCloud size={24} />
        </div>

        <div style={{ fontSize: 15, fontWeight: 650 }}>
          Drag and drop a document here, or{" "}
          <span style={{ color: "var(--accent-text)" }}>browse files</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 12.5, color: "var(--text-secondary)" }}>
          Supported: PDF, DOCX, XLSX, TXT, PNG, JPG, JPEG • Maximum size: 5 MB
        </div>
      </div>

      {selectedFile && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 14px",
            borderRadius: 10,
            border: "1px solid var(--border-strong)",
            background: "var(--bg-surface-subtle)",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <FileCheck2 size={20} color="var(--accent-text)" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 650,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {selectedFile.name}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                Extension: <code>{ext || "none"}</code> • Size:{" "}
                <strong>{formatBytes(selectedFile.size)}</strong> • Browser MIME:{" "}
                <code>{selectedFile.type || "not reported (extension fallback)"}</code>
              </div>
            </div>
          </div>

          {!disabled && (
            <Button variant="ghost" size="sm" onClick={onClearFile}>
              <X size={14} />
              Remove
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
