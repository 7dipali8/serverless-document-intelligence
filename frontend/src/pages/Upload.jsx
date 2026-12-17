import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Info, ShieldCheck } from "lucide-react";
import { listDocuments } from "../api/documents";
import { requestPresignedUpload, uploadFileToS3 } from "../api/uploads";
import { useAuth } from "../hooks/useAuth";
import { usePolling } from "../hooks/usePolling";
import {
  SUPPORTED_FORMATS_META,
  isProcessedStatus,
  validateFileForUpload,
} from "../utils/documentUtils";
import { Button } from "../components/common/Button";
import { FileDropzone } from "../components/upload/FileDropzone";
import { UploadProgress } from "../components/upload/UploadProgress";
import { UploadResult } from "../components/upload/UploadResult";

export function UploadPage() {
  const { authHeader } = useAuth();
  const [selectedFile, setSelectedFile] = useState(null);
  const [validationError, setValidationError] = useState("");

  const [stage, setStage] = useState("idle");
  const [progress, setProgress] = useState({ percent: 0, loaded: 0, total: 0 });
  const [uploadError, setUploadError] = useState("");
  const [presignData, setPresignData] = useState(null);

  const [historyCheckState, setHistoryCheckState] = useState("idle");
  const [historyError, setHistoryError] = useState(null);
  const [matchedRecord, setMatchedRecord] = useState(null);
  const [checkingHistory, setCheckingHistory] = useState(false);

  const abortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const handleSelectFile = (file) => {
    setSelectedFile(file);
    setUploadError("");
    setPresignData(null);
    setMatchedRecord(null);
    setHistoryCheckState("idle");
    setHistoryError(null);
    setStage("idle");
    setProgress({ percent: 0, loaded: 0, total: 0 });

    const check = validateFileForUpload(file);
    setValidationError(check.valid ? "" : check.error);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setValidationError("");
    setUploadError("");
    setPresignData(null);
    setMatchedRecord(null);
    setHistoryCheckState("idle");
    setHistoryError(null);
    setStage("idle");
    setProgress({ percent: 0, loaded: 0, total: 0 });
  };

  const checkHistoryForObjectKey = useCallback(
    async (objectKey) => {
      if (!objectKey || !authHeader) return;
      setCheckingHistory(true);
      setHistoryCheckState("checking");
      setHistoryError(null);

      try {
        const res = await listDocuments(authHeader);
        const docs = Array.isArray(res?.documents) ? res.documents : [];
        const match = docs.find((d) => d.object_key === objectKey) || null;
        if (match) {
          setMatchedRecord(match);
          setHistoryCheckState("matched");
        } else {
          setHistoryCheckState("not_found");
        }
      } catch (err) {
        setHistoryError(err);
        if (err?.status === 503) {
          setHistoryCheckState("blocked_503");
        } else {
          setHistoryCheckState("error");
        }
      } finally {
        setCheckingHistory(false);
      }
    },
    [authHeader]
  );

  const shouldPoll =
    stage === "uploaded" &&
    Boolean(presignData?.object_key) &&
    historyCheckState !== "blocked_503" &&
    (!matchedRecord ||
      (!isProcessedStatus(matchedRecord.status) &&
        matchedRecord.status !== "REJECTED" &&
        matchedRecord.status !== "FAILED"));

  usePolling(
    () => {
      if (presignData?.object_key && !checkingHistory) {
        checkHistoryForObjectKey(presignData.object_key);
      }
    },
    5000,
    shouldPoll
  );

  const handleUpload = async () => {
    const check = validateFileForUpload(selectedFile);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setUploadError("");
    setPresignData(null);
    setMatchedRecord(null);
    setHistoryCheckState("idle");
    setProgress({ percent: 0, loaded: 0, total: selectedFile.size });

    let presign;
    try {
      setStage("presigning");
      presign = await requestPresignedUpload(
        {
          filename: selectedFile.name,
          contentType: check.contentType,
          fileSize: selectedFile.size,
        },
        authHeader,
        controller.signal
      );
      setPresignData(presign);
    } catch (err) {
      if (err.name === "AbortError") return;
      setStage("presign_error");
      setUploadError(err?.message || "Unable to prepare document upload.");
      return;
    }

    try {
      setStage("uploading_s3");
      await uploadFileToS3({
        uploadUrl: presign.upload_url,
        file: selectedFile,
        contentType: presign.content_type,
        onProgress: setProgress,
        signal: controller.signal,
      });
      setProgress((prev) => ({ ...prev, percent: 100 }));
      setStage("uploaded");
      await checkHistoryForObjectKey(presign.object_key);
    } catch (err) {
      if (err.name === "AbortError") return;
      setStage("s3_error");
      setUploadError(err?.message || "Document upload failed.");
    }
  };

  const isBusy = stage === "presigning" || stage === "uploading_s3";

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Upload Documents</h2>
          <p className="page-description">
            Upload files securely to your personal DocIntel Cloud workspace for automated
            text extraction and indexing.
          </p>
        </div>
      </div>

      <div className="alert alert-info">
        <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Format Availability:</strong> PDF, Word (DOCX), Excel (XLSX), and
          Plain Text (TXT) extraction are fully operational. Image uploads (PNG, JPG,
          JPEG) are accepted, while optical text recognition activation for images is
          currently pending.
        </div>
      </div>

      <div className="two-col-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Select Document</h3>
                <p className="card-subtitle">
                  Files are validated for supported format, signature, and the 5 MB
                  maximum size limit
                </p>
              </div>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <FileDropzone
                selectedFile={selectedFile}
                onSelectFile={handleSelectFile}
                onClearFile={handleClearFile}
                disabled={isBusy}
              />

              {validationError && (
                <div role="alert" className="alert alert-danger">
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>{validationError}</div>
                </div>
              )}

              {uploadError && (
                <div role="alert" className="alert alert-danger">
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>{uploadError}</div>
                </div>
              )}

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Button
                  variant="primary"
                  onClick={handleUpload}
                  disabled={!selectedFile || Boolean(validationError) || isBusy}
                >
                  {isBusy ? "Uploading..." : "Upload Document"}
                </Button>

                {isBusy && (
                  <Button
                    variant="danger"
                    onClick={() => {
                      abortRef.current?.abort();
                      setStage("idle");
                    }}
                  >
                    Cancel Upload
                  </Button>
                )}
              </div>
            </div>
          </div>

          <UploadProgress
            stage={stage}
            progress={progress}
            historyCheckState={historyCheckState}
          />

          {stage === "uploaded" && (
            <UploadResult
              presignData={presignData}
              matchedRecord={matchedRecord}
              historyCheckState={historyCheckState}
              historyError={historyError}
              onCheckHistory={() =>
                checkHistoryForObjectKey(presignData?.object_key)
              }
              checkingHistory={checkingHistory}
            />
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Supported Formats & Limits</h3>
                <p className="card-subtitle">
                  Maximum file size: 5 MB • Extracted text limit: 50,000 characters
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Format</th>
                    <th>Status</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {SUPPORTED_FORMATS_META.map((item) => (
                    <tr key={item.ext}>
                      <td>
                        <code>{item.ext}</code>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            item.ocr ? "badge-warning" : "badge-success"
                          }`}
                        >
                          {item.ocr ? "OCR Pending" : "Operational"}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {item.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                <ShieldCheck size={16} />
                Workspace Privacy & Validation
              </h3>
            </div>
            <div className="card-body" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                <li>Uploaded documents are private to your authenticated workspace.</li>
                <li>Encrypted cloud storage and automated validation protect against invalid files.</li>
                <li>Duplicate uploads of identical files are automatically detected.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
