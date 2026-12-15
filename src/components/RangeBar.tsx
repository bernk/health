import type { Series } from '../lib/model.ts';
import { isOut, goalMet } from '../lib/model.ts';

interface Props {
  series: Series;
  goal?: number;
  size?: 'hero' | 'row';
}

/** Horizontal track: reference band, goal tick, previous (hollow) and latest (filled) markers. */
export function RangeBar({ series, goal, size = 'row' }: Props) {
  const { latest, previous, analyte } = series;
  if (latest.value == null) return null;
  const low = latest.ref_low;
  const high = latest.ref_high;
  const vals = [latest.value, previous?.value, low, high, goal].filter((v): v is number => v != null);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = hi - lo || Math.abs(hi) || 1;
  lo -= span * 0.25;
  hi += span * 0.25;
  if (vals.every((v) => v >= 0)) lo = Math.max(lo, 0);
  const pct = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`;

  const bandStart = low ?? lo;
  const bandEnd = high ?? hi;
  const hasBand = low != null || high != null;
  const cur = latest.value;
  const prev = previous?.value ?? null;
  const curBad = isOut(latest) || goalMet(analyte, cur, goal) === false;
  const prevBad = previous ? isOut(previous) || (prev != null && goalMet(analyte, prev, goal) === false) : false;

  return (
    <div className={`bar bar-${size}`} aria-hidden="true">
      <div className="bar-track" />
      {hasBand && <div className="bar-band" style={{ left: pct(bandStart), width: `calc(${pct(bandEnd)} - ${pct(bandStart)})` }} />}
      {prev != null && (
        <div className="bar-link" style={{ left: pct(Math.min(prev, cur)), width: `calc(${pct(Math.max(prev, cur))} - ${pct(Math.min(prev, cur))})` }} />
      )}
      {goal != null && <div className="bar-goal" style={{ left: pct(goal) }} />}
      {prev != null && <div className={`bar-prev ${prevBad ? 'is-bad' : ''}`} style={{ left: pct(prev) }} />}
      <div className={`bar-cur ${curBad ? 'is-bad' : ''}`} style={{ left: pct(cur) }} />
    </div>
  );
}
