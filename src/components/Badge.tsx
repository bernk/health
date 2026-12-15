import type { Series } from '../lib/model.ts';
import { changeTone } from '../lib/model.ts';

export function ChangeBadge({ series, large }: { series: Series; large?: boolean }) {
  const { latest, previous } = series;
  if (!previous || latest.value == null || previous.value == null) return null;
  const d = latest.value - previous.value;
  const pct = d === 0 ? 0 : previous.value === 0 ? null : Math.round((Math.abs(d) / Math.abs(previous.value)) * 100);
  const tone = changeTone(series);
  const arrow = d < 0 ? '↓' : d > 0 ? '↑' : '→';
  return (
    <span className={`badge tone-${tone} ${large ? 'badge-lg' : ''}`}>
      <span className="badge-arrow">{arrow}</span>
      {pct == null ? 'new' : `${pct}%`}
    </span>
  );
}
