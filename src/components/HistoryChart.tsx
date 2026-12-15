import { useEffect, useRef, useState } from 'react';
import type { Series } from '../lib/model.ts';
import { isOut } from '../lib/model.ts';
import { fmtDate } from '../lib/format.ts';

const H = 200;
const PAD = { t: 14, r: 14, b: 26, l: 40 };

function toTime(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function niceTicks(lo: number, hi: number, count = 4): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

export function HistoryChart({ series, goal }: { series: Series; goal?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = series.points.filter((p) => p.value != null);
  if (pts.length === 0) return null;
  const latest = series.latest;
  const low = latest.ref_low;
  const high = latest.ref_high;

  const vals = [...pts.map((p) => p.value!), low, high, goal].filter((v): v is number => v != null);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = hi - lo || Math.abs(hi) || 1;
  lo -= span * 0.12;
  hi += span * 0.12;
  if (vals.every((v) => v >= 0)) lo = Math.max(0, lo);
  const ticks = niceTicks(lo, hi);
  lo = Math.min(lo, ticks[0]);
  hi = Math.max(hi, ticks[ticks.length - 1]);

  const t0 = toTime(pts[0].date);
  const t1 = toTime(pts[pts.length - 1].date);
  const tSpan = t1 - t0 || 1;
  const iw = w - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (iso: string) => PAD.l + (pts.length === 1 ? iw / 2 : ((toTime(iso) - t0) / tSpan) * iw);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * ih;

  const y0 = new Date(t0).getUTCFullYear();
  const y1 = new Date(t1).getUTCFullYear();
  const yearStep = Math.max(1, Math.ceil((y1 - y0 + 1) / Math.max(2, Math.floor(iw / 70))));
  const years: number[] = [];
  for (let yr = y0 + 1; yr <= y1; yr += yearStep) years.push(yr);

  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value!).toFixed(1)}`).join('');
  const bandTop = y(high ?? hi);
  const bandBot = y(low ?? lo);

  const onMove = (clientX: number) => {
    const rect = wrap.current!.getBoundingClientRect();
    const px = clientX - rect.left;
    let best = 0;
    let bd = Infinity;
    pts.forEach((p, i) => {
      const d = Math.abs(x(p.date) - px);
      if (d < bd) { bd = d; best = i; }
    });
    setHover(best);
  };

  const hp = hover != null ? pts[hover] : null;

  return (
    <div className="chart" ref={wrap}
      onPointerMove={(e) => onMove(e.clientX)}
      onPointerDown={(e) => onMove(e.clientX)}
      onPointerLeave={() => setHover(null)}
      role="img"
      aria-label={`${series.analyte.name} history, ${pts.length} results`}
    >
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`}>
        {(low != null || high != null) && (
          <rect x={PAD.l} y={Math.min(bandTop, bandBot)} width={iw} height={Math.abs(bandBot - bandTop)} className="ch-band" />
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} className="ch-grid" />
            <text x={PAD.l - 8} y={y(t)} className="ch-axis" textAnchor="end" dominantBaseline="middle">{t}</text>
          </g>
        ))}
        {years.map((yr) => {
          const xx = PAD.l + ((Date.UTC(yr, 0, 1) - t0) / tSpan) * iw;
          return <text key={yr} x={xx} y={H - 6} className="ch-axis" textAnchor="middle">{yr}</text>;
        })}
        {goal != null && <line x1={PAD.l} x2={w - PAD.r} y1={y(goal)} y2={y(goal)} className="ch-goal" />}
        <path d={path} className="ch-line" />
        {hp && <line x1={x(hp.date)} x2={x(hp.date)} y1={PAD.t} y2={H - PAD.b} className="ch-cross" />}
        {pts.map((p, i) => (
          <circle key={p.id} cx={x(p.date)} cy={y(p.value!)} r={hover === i ? 6 : 4.5}
            className={`ch-dot ${isOut(p) ? 'is-bad' : ''}`} />
        ))}
      </svg>
      {hp && (
        <div className="ch-tip" style={{ left: Math.min(Math.max(x(hp.date), 70), w - 70), top: y(hp.value!) - 12 }}>
          <b>{hp.value_text} <small>{hp.unit}</small></b>
          <span>{fmtDate(hp.date, { year: 'always' })}</span>
        </div>
      )}
    </div>
  );
}
