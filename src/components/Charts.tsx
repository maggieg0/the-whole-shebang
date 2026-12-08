// Small, quiet SVG charts. One series each, so no legend: the title names it and the last value is labelled.
// Every point/bar has a hover tooltip (<title>) and the data is also shown as text nearby.

type Pt = { label: string; value: number };

function ticks(min: number, max: number) {
  if (min === max) { max = min + 1; }
  const span = max - min;
  const step = Math.pow(10, Math.floor(Math.log10(span / 3)));
  const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => span / s <= 4) ?? step * 10;
  const lo = Math.floor(min / nice) * nice;
  const out: number[] = [];
  for (let v = lo; out.length < 2 || out[out.length - 1] < max - nice * 0.001; v += nice) out.push(Math.round(v * 1000) / 1000);
  return out;
}

export function LineChart({ data, format = (v) => String(v), height = 180, color = "#6f8571", zero = false, ariaLabel }: { data: Pt[]; format?: (v: number) => string; height?: number; color?: string; zero?: boolean; ariaLabel: string }) {
  if (data.length === 0) return <p className="text-sm text-mocha">Not enough data yet.</p>;
  const W = 600, H = height, L = 56, R = 64, T = 12, B = 24;
  const vals = data.map((d) => d.value);
  const t = ticks(zero ? Math.min(0, ...vals) : Math.min(...vals), Math.max(...vals));
  const y0 = t[0], y1 = t[t.length - 1] === y0 ? y0 + 1 : t[t.length - 1];
  const x = (i: number) => L + (data.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (data.length - 1));
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const last = data[data.length - 1];
  const every = Math.ceil(data.length / 6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel}>
      {t.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e8dfd4" strokeWidth={1} />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-taupe num" fontSize={11}>{format(v)}</text>
        </g>
      ))}
      {data.map((d, i) => i % every === 0 || i === data.length - 1 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-taupe" fontSize={11}>{d.label}</text> : null)}
      <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(d.value)} r={4} fill={color} stroke="#fbf8f4" strokeWidth={2} />
          <circle cx={x(i)} cy={y(d.value)} r={12} fill="transparent"><title>{`${d.label}: ${format(d.value)}`}</title></circle>
        </g>
      ))}
      <text x={x(data.length - 1) + 10} y={y(last.value) + 4} className="fill-espresso num" fontSize={12} fontWeight={600}>{format(last.value)}</text>
    </svg>
  );
}

export function BarChart({ data, format = (v) => String(v), height = 160, color = "#a9666e", ariaLabel }: { data: Pt[]; format?: (v: number) => string; height?: number; color?: string; ariaLabel: string }) {
  if (data.length === 0) return <p className="text-sm text-mocha">Not enough data yet.</p>;
  const W = 600, H = height, L = 44, R = 8, T = 16, B = 24;
  const max = Math.max(1, ...data.map((d) => d.value));
  const t = ticks(0, max);
  const top = t[t.length - 1];
  const bw = (W - L - R) / data.length;
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const every = Math.ceil(data.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel}>
      {t.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e8dfd4" strokeWidth={1} />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-taupe num" fontSize={11}>{format(v)}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const h = Math.max(0, y(0) - y(d.value));
        const bx = L + i * bw + 1, w = Math.max(2, bw - 2);
        const r = Math.min(4, w / 2, h);
        return (
          <g key={i}>
            {h > 0 && <path d={`M${bx},${y(0)} V${y(d.value) + r} Q${bx},${y(d.value)} ${bx + r},${y(d.value)} H${bx + w - r} Q${bx + w},${y(d.value)} ${bx + w},${y(d.value) + r} V${y(0)} Z`} fill={color} />}
            <rect x={bx} y={T} width={w} height={H - T - B} fill="transparent"><title>{`${d.label}: ${format(d.value)}`}</title></rect>
            {(i % every === 0 || i === data.length - 1) && <text x={bx + w / 2} y={H - 6} textAnchor="middle" className="fill-taupe" fontSize={11}>{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
