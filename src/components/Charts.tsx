import { MONTHS } from "@shared/format";

export function LineChart({
  values,
  format,
  highlight,
  low,
  height = 220,
  label,
}: {
  values: (number | null)[];
  format: (v: number) => string;
  highlight?: number | null;
  low?: number | null;
  height?: number;
  label: string;
}) {
  const W = 640;
  const H = height;
  const pad = { l: 16, r: 16, t: 28, b: 30 };
  const nums = values.filter((v): v is number => v !== null);
  const max = Math.max(...nums, 0.01) * 1.12;
  const min = Math.min(...nums, 0) * 0.85;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (values.length - 1);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const pts = values.map((v, i) => (v === null ? null : ([x(i), y(v)] as const))).filter(Boolean) as (readonly [number, number])[];
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  const area = pts.length ? `${d}L${pts[pts.length - 1]![0]},${H - pad.b}L${pts[0]![0]},${H - pad.b}Z` : "";
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path d={area} fill="var(--accent)" opacity=".12" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) =>
        v === null ? null : (
          <g key={i}>
            <circle cx={x(i)} cy={y(v)} r={i + 1 === highlight || i + 1 === low ? 7 : 4} fill={i + 1 === low ? "var(--bad)" : i + 1 === highlight ? "var(--good)" : "var(--accent)"} />
            {(i + 1 === highlight || i + 1 === low) && (
              <text x={x(i)} y={y(v) - 14} textAnchor="middle" className="chart-label">
                {format(v)}
              </text>
            )}
          </g>
        ),
      )}
      {MONTHS.map((m, i) => (
        <text key={m} x={x(i)} y={H - 8} textAnchor="middle" className="chart-axis">
          {m[0]}
        </text>
      ))}
    </svg>
  );
}

export function Bars({
  rows,
  format,
  best,
  worst,
}: {
  rows: { label: string; value: number | null; sub?: string }[];
  format: (v: number) => string;
  best?: boolean;
  worst?: boolean;
}) {
  const max = Math.max(...rows.map((r) => r.value ?? 0), 0.01);
  const vals = rows.map((r) => r.value).filter((v): v is number => v !== null);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  return (
    <div className={best || worst ? "bars ranked" : "bars"}>
      {rows.map((r) => (
        <div className="bar-row" key={r.label}>
          <div className="bar-label">
            {r.label}
            {r.sub && <small>{r.sub}</small>}
          </div>
          <div className="bar-track">
            <div
              className={`bar-fill ${best && r.value === lo ? "good" : ""} ${worst && r.value === hi ? "bad" : ""}`}
              style={{ width: `${Math.max(3, ((r.value ?? 0) / max) * 100)}%` }}
            />
          </div>
          <div className="bar-value">{r.value === null ? "–" : format(r.value)}</div>
        </div>
      ))}
    </div>
  );
}

export function Heatmap({ grid, counts, bands }: { grid: number[][]; counts: number[][]; bands: string[] }) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const max = Math.max(...grid.flat(), 1);
  return (
    <div className="heatmap" role="table" aria-label="Average engagement by weekday and time of day">
      <div />
      {bands.map((b) => (
        <div key={b} className="hm-head">
          {b}
        </div>
      ))}
      {grid.map((row, d) => (
        <div className="hm-row" key={d} style={{ display: "contents" }}>
          <div className="hm-day">{days[d]}</div>
          {row.map((v, b) => (
            <div
              key={b}
              className="hm-cell"
              title={`${days[d]} ${bands[b]}: ${counts[d]![b]} posts, avg ${Math.round(v)} engagements`}
              style={{ background: counts[d]![b] ? `color-mix(in srgb, var(--accent) ${Math.round(12 + (v / max) * 88)}%, transparent)` : "var(--line)" }}
            >
              {counts[d]![b] ? counts[d]![b] : ""}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function SplitBar({ a, b, aLabel, bLabel }: { a: number; b: number; aLabel: string; bLabel: string }) {
  const pa = a + b ? (a / (a + b)) * 100 : 50;
  return (
    <div className="split">
      <div className="split-bar">
        <div style={{ width: `${pa}%` }} className="split-a" />
        <div style={{ width: `${100 - pa}%` }} className="split-b" />
      </div>
      <div className="split-legend">
        <span>
          <i className="dot split-a" />
          {aLabel} · {Math.round(pa)}%
        </span>
        <span>
          <i className="dot split-b" />
          {bLabel} · {Math.round(100 - pa)}%
        </span>
      </div>
    </div>
  );
}
