import { AlertTriangle, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "./Button";

export function ErrorState({
  error,
  title = "Unable to load workspace data",
  onRetry = null,
}) {
  const status = error?.status;
  const isHistoryUnavailable = status === 503;

  return (
    <div
      role="alert"
      className={`alert ${isHistoryUnavailable ? "alert-warning" : "alert-danger"}`}
      style={{
        flexDirection: "column",
        alignItems: "stretch",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        {isHistoryUnavailable ? (
          <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        ) : (
          <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {isHistoryUnavailable
              ? "Document History Temporarily Unavailable"
              : title}
          </div>
          <div style={{ marginTop: 4, lineHeight: 1.5 }}>
            {error?.message ||
              "An unexpected issue occurred while loading your documents."}
          </div>
          {isHistoryUnavailable && (
            <div style={{ marginTop: 6, fontSize: 12.5, opacity: 0.92 }}>
              You can continue uploading new documents or look up an individual
              document using its Document ID.
            </div>
          )}
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={14} />
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
