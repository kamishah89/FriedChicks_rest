import { useMemo } from 'react';

/* ------------------------------ Daily combo ------------------------------ */
export function ComboChart({
  data,
  height = 250,
}: {
  data: { label: string; sales: number; expense: number; profit: number }[];
  height?: number;
}) {
  const W = 920;
  const H = height;
  const padL = 56;
  const padR = 14;
  const padT = 16;
  const padB = 30;

  const { max, innerW, innerH, slot, barW, y } = useMemo(() => {
    const m = Math.max(...data.map((d) => Math.max(d.sales, d.expense)), 1);
    const maxV = Math.ceil(m / 50000) * 50000;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const s = data.length ? iw / data.length : iw;
    return {
      max: maxV,
      innerW: iw,
      innerH: ih,
      slot: s,
      barW: Math.max(3, s * 0.34),
      y: (v: number) => padT + ih - (Math.max(v, 0) / maxV) * ih,
    };
  }, [data]);

  const x = (i: number) => padL + i * slot;
  const ticks = 4;

  if (!data.length) {
    return (
      <div className="flex h-[250px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-coal-750 text-center">
        <p className="text-xs text-bone-500">No closing data recorded for this period yet</p>
        <p className="text-[11px] text-bone-600">Enter the computer sale and note count to start the day</p>
      </div>
    );
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }}>
      <defs>
        <linearGradient id="barSales" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#f9a93c" />
          <stop offset="100%" stopColor="#d06d0c" />
        </linearGradient>
        <linearGradient id="barExpense" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#e2542b" />
          <stop offset="100%" stopColor="#8f2f11" />
        </linearGradient>
      </defs>

      {Array.from({ length: ticks + 1 }).map((_, i) => {
        const v = (max / ticks) * i;
        const yy = y(v);
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yy} y2={yy} stroke="#26211b" strokeWidth={1} />
            <text x={padL - 8} y={yy + 3.5} textAnchor="end" fill="#5f5649" fontSize={10} fontFamily="JetBrains Mono">
              {v >= 1000 ? `${Math.round(v / 1000)}k` : v}
            </text>
          </g>
        );
      })}

      {data.map((d, i) => {
        const bx = x(i) + slot * 0.12;
        const hS = Math.max(1, padT + innerH - y(d.sales));
        const hE = Math.max(1, padT + innerH - y(d.expense));
        return (
          <g key={d.label}>
            <rect
              x={bx}
              y={y(d.sales)}
              width={barW}
              height={hS}
              rx={1.5}
              fill="url(#barSales)"
              opacity={0.92}
            >
              <title>{`${d.label} — Sales ${d.sales.toLocaleString()} / Expense ${d.expense.toLocaleString()}`}</title>
            </rect>
            <rect
              x={bx + barW + 1.5}
              y={y(d.expense)}
              width={barW}
              height={hE}
              rx={1.5}
              fill="url(#barExpense)"
              opacity={0.85}
            >
              <title>{`${d.label} — Expense ${d.expense.toLocaleString()}`}</title>
            </rect>
            {i % 3 === 0 ? (
              <text x={x(i) + slot / 2} y={H - 10} textAnchor="middle" fill="#5f5649" fontSize={10}>
                {d.label}
              </text>
            ) : null}
          </g>
        );
      })}

      <polyline
        fill="none"
        stroke="#3ddc97"
        strokeWidth={1.6}
        strokeDasharray="4 3"
        points={data.map((d, i) => `${x(i) + slot / 2},${y(d.profit)}`).join(' ')}
      />
      {data.map((d, i) => (
        <circle key={`p-${d.label}`} cx={x(i) + slot / 2} cy={y(d.profit)} r={2.4} fill="#3ddc97" opacity={0.9}>
          <title>{`${d.label} — Net ${d.profit.toLocaleString()}`}</title>
        </circle>
      ))}
    </svg>
  );
}

/* --------------------------------- Donut --------------------------------- */
export function Donut({
  segments,
  size = 190,
  thickness = 22,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <g transform={`translate(${size / 2},${size / 2}) rotate(-90)`}>
        <circle r={r} fill="none" stroke="#1d1915" strokeWidth={thickness} />
        {segments.map((s) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(len - 1.5, 0)} ${c}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            >
              <title>{`${s.label}: ${s.value.toLocaleString()}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
      </g>
      {centerValue ? (
        <>
          <text
            x={size / 2}
            y={size / 2 - 2}
            textAnchor="middle"
            fill="#faf7f1"
            fontSize={17}
            fontFamily="JetBrains Mono"
            fontWeight={600}
          >
            {centerValue}
          </text>
          <text x={size / 2} y={size / 2 + 14} textAnchor="middle" fill="#7d7263" fontSize={9.5}>
            {centerLabel}
          </text>
        </>
      ) : null}
    </svg>
  );
}

/* ------------------------------- Bar list -------------------------------- */
export function BarList({
  items,
}: {
  items: { label: string; value: number; pct: number; color: string; meta?: string }[];
}) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <div className="space-y-3">
      {items.map((i) => (
        <div key={i.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="truncate text-xs font-medium text-bone-200">{i.label}</span>
            <span className="num shrink-0 text-xs text-bone-400">
              {i.meta ?? i.value.toLocaleString()}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-coal-850">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max((Math.abs(i.value) / max) * 100, 1.5)}%`,
                background: `linear-gradient(90deg, ${i.color}, ${i.color}66)`,
              }}
            />
          </div>
          {i.meta ? (
            <div className="mt-1 text-[10px] text-bone-600">
              {(i.pct * 100).toFixed(1)}% of revenue
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- Sparkline ------------------------------- */
export function Sparkline({ values, color = '#f9a93c', width = 120, height = 34 }: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (!values.length) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = width / Math.max(values.length - 1, 1);
  const pts = values
    .map((v, i) => `${i * step},${height - ((v - min) / span) * (height - 4) - 2}`)
    .join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline fill="none" stroke={color} strokeWidth={1.6} points={pts} />
    </svg>
  );
}
