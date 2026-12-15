import { useEffect, useState } from 'react';
import type { Dataset } from '../lib/model.ts';
import { isOut, valueTone } from '../lib/model.ts';
import { PANELS } from '../lib/catalog.ts';
import { fmtDate, relativeAge } from '../lib/format.ts';
import { HistoryChart } from './HistoryChart.tsx';
import { ChangeBadge } from './Badge.tsx';

interface Props {
  ds: Dataset;
  analyte: string;
  onClose: () => void;
  onSaveGoal: (analyte: string, target: number | null) => Promise<void>;
}

export function DetailSheet({ ds, analyte, onClose, onSaveGoal }: Props) {
  const s = ds.series.get(analyte);
  const goal = ds.goals.get(analyte);
  const [goalText, setGoalText] = useState(goal != null ? String(goal) : '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);

  if (!s) return null;
  const { latest, analyte: a } = s;
  const numeric = s.points.some((p) => p.value != null);
  const panel = PANELS.find((p) => p.key === a.panel);

  const save = async () => {
    const t = goalText.trim();
    const n = t === '' ? null : Number(t);
    if (n != null && !Number.isFinite(n)) { setErr('Enter a number'); return; }
    setSaving(true);
    setErr(null);
    try { await onSaveGoal(analyte, n); } catch (e) { setErr((e as Error).message); }
    setSaving(false);
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={a.name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" />
        <header className="sheet-head">
          <div>
            <p className="muted eyebrow">{panel?.name ?? 'Other'}</p>
            <h2>{a.name}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="sheet-body">
          <div className="detail-value">
            <span className={`hero-value tone-text-${valueTone(s, goal)}`}>{latest.value_text}</span>
            <span className="hero-unit">{latest.unit}</span>
            <ChangeBadge series={s} large />
          </div>
          <p className="muted">
            {fmtDate(latest.date, { year: 'always' })} · {relativeAge(latest.date)}
            {latest.ref_text ? ` · reference ${latest.ref_text}` : ''}
          </p>
          {a.about && <p className="about">{a.about}</p>}

          {numeric && s.points.length > 1 && <HistoryChart series={s} goal={goal} />}

          {numeric && (
            <div className="goal-edit">
              <label htmlFor="goal">Personal goal ({a.direction === 'higher' ? 'at least' : 'at most'})</label>
              <div className="goal-row">
                <input id="goal" inputMode="decimal" placeholder="None" value={goalText} onChange={(e) => setGoalText(e.target.value)} />
                <span className="muted">{latest.unit}</span>
                <button className="btn" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
              </div>
              {err && <p className="text-bad small">{err}</p>}
            </div>
          )}

          <h3 className="section-title">All results</h3>
          <table className="hist-table">
            <thead><tr><th>Date</th><th>Result</th><th>Reference</th></tr></thead>
            <tbody>
              {[...s.points].reverse().map((p) => (
                <tr key={p.id}>
                  <td>{fmtDate(p.date, { weekday: false, year: 'always' })}</td>
                  <td className={isOut(p) ? 'text-bad' : ''}>
                    {p.value_text} {p.value != null ? <span className="muted">{p.unit}</span> : null}
                    {p.flag && <span className="flag">{p.flag}</span>}
                  </td>
                  <td className="muted">{p.ref_text ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
