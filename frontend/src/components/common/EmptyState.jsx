import { FileQuestion } from "lucide-react";

export function EmptyState({
  icon = FileQuestion,
  title,
  description,
  action = null,
}) {
  const IconComponent = icon;
  return (
    <div
      style={{
        padding: "40px 20px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          background: "var(--bg-surface-muted)",
          color: "var(--text-muted)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {IconComponent && <IconComponent size={22} />}
      </div>
      <div style={{ fontSize: 15, fontWeight: 650, color: "var(--text-primary)" }}>
        {title}
      </div>
      {description && (
        <p
          style={{
            margin: 0,
            maxWidth: 460,
            fontSize: 13,
            color: "var(--text-secondary)",
          }}
        >
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
