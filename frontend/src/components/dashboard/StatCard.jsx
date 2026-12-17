export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "neutral",
}) {
  const toneColors = {
    neutral: {
      bg: "var(--navy-soft)",
      fg: "var(--accent-text)",
    },
    success: {
      bg: "var(--status-success-bg)",
      fg: "var(--status-success-text)",
    },
    info: {
      bg: "var(--status-info-bg)",
      fg: "var(--status-info-text)",
    },
    warning: {
      bg: "var(--status-warning-bg)",
      fg: "var(--status-warning-text)",
    },
    danger: {
      bg: "var(--status-danger-bg)",
      fg: "var(--status-danger-text)",
    },
  };

  const palette = toneColors[tone] || toneColors.neutral;

  return (
    <div className="card" style={{ padding: 18 }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--text-secondary)",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 750,
              marginTop: 6,
              letterSpacing: "-0.02em",
            }}
          >
            {value}
          </div>
        </div>
        {Icon && (
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: palette.bg,
              color: palette.fg,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon size={19} />
          </div>
        )}
      </div>
      {subtitle && (
        <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-muted)" }}>
          {subtitle}
        </div>
      )}
    </div>
  );
}
