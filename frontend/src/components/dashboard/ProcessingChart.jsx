import { BarChart3 } from "lucide-react";
import { EmptyState } from "../common/EmptyState";

export function BarDistributionChart({
  title,
  subtitle,
  items,
  emptyMessage = "No API records available to plot this chart.",
}) {
  const maxVal = Math.max(...items.map((item) => item.value), 0);

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">{title}</h3>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
      </div>
      <div className="card-body">
        {items.length === 0 || maxVal === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No data available"
            description={emptyMessage}
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {items.map((item) => {
              const widthPct = maxVal > 0 ? Math.max((item.value / maxVal) * 100, 4) : 0;
              return (
                <div key={item.label} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 12.5,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{item.label}</span>
                    <span className="mono" style={{ color: "var(--text-secondary)" }}>
                      {item.value}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 10,
                      borderRadius: 999,
                      background: "var(--bg-surface-muted)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${widthPct}%`,
                        height: "100%",
                        borderRadius: 999,
                        background: item.color || "var(--accent)",
                        transition: "width 250ms ease",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function TimelineBarChart({
  title,
  subtitle,
  points,
  emptyMessage = "No dated document records returned by the API.",
}) {
  const maxVal = Math.max(...points.map((p) => p.value), 0);
  const chartHeight = 150;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">{title}</h3>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
      </div>
      <div className="card-body">
        {points.length === 0 || maxVal === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No timeline data"
            description={emptyMessage}
          />
        ) : (
          <div style={{ width: "100%", overflowX: "auto" }}>
            <svg
              viewBox={`0 0 ${Math.max(points.length * 64, 320)} ${chartHeight + 36}`}
              style={{ width: "100%", height: 196, display: "block" }}
              role="img"
              aria-label={title}
            >
              {points.map((pt, idx) => {
                const barWidth = 34;
                const x = idx * 64 + 18;
                const barHeight = Math.max((pt.value / maxVal) * (chartHeight - 24), 6);
                const y = chartHeight - barHeight;
                return (
                  <g key={pt.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={6}
                      fill="var(--accent)"
                      opacity="0.9"
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="var(--text-primary)"
                    >
                      {pt.value}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={chartHeight + 18}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--text-muted)"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
