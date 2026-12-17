import { Loader2 } from "lucide-react";

export function Loader({ label = "Loading...", inline = false }) {
  if (inline) {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <Loader2 size={16} className="spin" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <div
      style={{
        padding: "36px 20px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        color: "var(--text-secondary)",
      }}
    >
      <Loader2 size={24} className="spin" />
      <span style={{ fontSize: 13 }}>{label}</span>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.2fr 0.8fr 0.8fr 1fr 1fr",
            gap: 12,
            alignItems: "center",
          }}
        >
          <div className="skeleton" style={{ height: 16 }} />
          <div className="skeleton" style={{ height: 16 }} />
          <div className="skeleton" style={{ height: 16 }} />
          <div className="skeleton" style={{ height: 16 }} />
          <div className="skeleton" style={{ height: 22, borderRadius: 999 }} />
          <div className="skeleton" style={{ height: 28 }} />
        </div>
      ))}
    </div>
  );
}
