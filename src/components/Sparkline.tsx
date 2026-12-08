/** A tiny line chart. Points are oldest → newest. */
export function Sparkline({ values, width = 320, height = 64, goal }: { values: number[]; width?: number; height?: number; goal?: number }) {
  if (values.length < 2) return null;
  const all = goal != null ? [...values, goal] : values;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const pad = 4;
  const x = (i: number) => pad + (i * (width - pad * 2)) / (values.length - 1);
  const y = (v: number) => height - pad - ((v - min) / span) * (height - pad * 2);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-16 w-full" preserveAspectRatio="none" role="img" aria-label="Trend">
      {goal != null && <line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke="#c2a46b" strokeDasharray="4 4" strokeWidth={1} />}
      <path d={d} fill="none" stroke="#6f8571" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={3} fill="#a9666e" />
    </svg>
  );
}
