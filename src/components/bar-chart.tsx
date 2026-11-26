/**
 * A plain SVG bar chart. No chart library, so it renders identically inside
 * the Teams iframe, the desktop client's WebView and a browser, and it themes
 * through the same CSS variables as the rest of the app.
 */
export function BarChart({
  title,
  bars,
  format,
}: {
  title: string;
  bars: { label: string; value: number }[];
  format: (n: number) => string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const rowH = 26;
  const labelW = 92;
  const valueW = 84;
  const width = 360;
  const barW = width - labelW - valueW;
  const height = bars.length * rowH + 4;

  return (
    <figure className="card chart-card">
      <figcaption>{title}</figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={title}
      >
        {bars.map((b, i) => {
          const y = i * rowH + 2;
          const w = Math.max(2, (b.value / max) * barW);
          return (
            <g key={b.label}>
              <text x={0} y={y + 16} className="chart-label">
                {b.label}
              </text>
              <rect
                x={labelW}
                y={y + 4}
                width={w}
                height={rowH - 10}
                rx={3}
                className="chart-bar"
              />
              <text x={labelW + w + 6} y={y + 16} className="chart-value">
                {format(b.value)}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
