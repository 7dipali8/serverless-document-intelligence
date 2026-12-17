import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";
import { formatBytes } from "../../utils/documentUtils";

function StepIcon({ status }) {
  if (status === "done") {
    return <CheckCircle2 size={17} color="var(--status-success-text)" />;
  }
  if (status === "active") {
    return <Loader2 size={17} className="spin" color="var(--accent-text)" />;
  }
  if (status === "error") {
    return <XCircle size={17} color="var(--status-danger-text)" />;
  }
  return <Circle size={17} color="var(--text-muted)" />;
}

export function UploadProgress({
  stage,
  progress,
  historyCheckState,
}) {
  if (stage === "idle") return null;

  const presignStatus =
    stage === "presigning"
      ? "active"
      : stage === "presign_error"
      ? "error"
      : "done";

  const uploadStatus =
    stage === "presigning" || stage === "presign_error"
      ? "pending"
      : stage === "uploading_s3"
      ? "active"
      : stage === "s3_error"
      ? "error"
      : "done";

  const pollStatus =
    stage === "uploaded"
      ? historyCheckState === "matched"
        ? "done"
        : historyCheckState === "blocked_503" || historyCheckState === "error"
        ? "error"
        : historyCheckState === "checking"
        ? "active"
        : "pending"
      : "pending";

  return (
    <div
      className="card"
      style={{
        padding: 18,
        background: "var(--bg-surface-subtle)",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 14 }}>Upload Progress</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <StepIcon status={presignStatus} />
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>
            1. Prepare secure upload session
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <StepIcon status={uploadStatus} />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>
              2. Transfer file to cloud storage{" "}
              {stage === "uploading_s3" || stage === "uploaded"
                ? `(${progress.percent}%)`
                : ""}
            </span>
          </div>
          {(stage === "uploading_s3" || stage === "uploaded") && (
            <div style={{ paddingLeft: 27 }}>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              {progress.total > 0 && (
                <div
                  style={{
                    fontSize: 11.5,
                    color: "var(--text-muted)",
                    marginTop: 4,
                  }}
                >
                  {formatBytes(progress.loaded)} of {formatBytes(progress.total)}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <StepIcon status={pollStatus} />
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>
            3. Check document processing registration
          </span>
        </div>
      </div>
    </div>
  );
}
