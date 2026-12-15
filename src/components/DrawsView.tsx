import { useState } from 'react';
import type { Dataset } from '../lib/model.ts';
import { isOut } from '../lib/model.ts';
import { analyteFor } from '../lib/catalog.ts';
import { fmtDate, relativeAge } from '../lib/format.ts';

interface Props {
  ds: Dataset;
  onOpen: (key: string) => void;
  onDelete: (id: string) => Promise<void>;
}

export function DrawsView({ ds, onOpen, onDelete }: Props) {
  const [open, setOpen] = useState<string | null>(ds.draws[0]?.id ?? null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const byDraw = new Map<string, { key: string; text: string; unit: string | null; out: boolean }[]>();
  for (const s of ds.series.values())
    for (const p of s.points) {
      const list = byDraw.get(p.draw_id) ?? [];
      list.push({ key: s.analyte.key, text: p.value_text, unit: p.value != null ? p.unit : null, out: isOut(p) });
      byDraw.set(p.draw_id, list);
    }

  if (!ds.draws.length) return <div className="card empty">No draws yet. Import a lab report to get started.</div>;

  return (
    <div className="draws">
      {ds.draws.map((d) => {
        const res = byDraw.get(d.id) ?? [];
        const flagged = res.filter((r) => r.out).length;
        const isOpen = open === d.id;
        return (
          <section key={d.id} className="card draw">
            <button className="draw-head" onClick={() => setOpen(isOpen ? null : d.id)} aria-expanded={isOpen}>
              <div>
                <h3>{fmtDate(d.collected_on, { year: 'always' })}</h3>
                <p className="muted">
                  {[d.lab, `${res.length} results`, d.fasting_hours != null ? `fasted ${d.fasting_hours}h` : null, relativeAge(d.collected_on)]
                    .filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="draw-meta">
                {flagged > 0 && <span className="badge tone-bad">{flagged} flagged</span>}
                <span className={`chev ${isOpen ? 'open' : ''}`}>›</span>
              </div>
            </button>
            {isOpen && (
              <>
                <ul className="draw-results">
                  {res.map((r) => (
                    <li key={r.key}>
                      <button onClick={() => onOpen(r.key)}>
                        <span>{analyteFor(r.key).name}</span>
                        <span className={r.out ? 'text-bad' : ''}>{r.text} <small className="muted">{r.unit}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="draw-actions">
                  <span className="muted small">{d.lab_no ? `Lab no. ${d.lab_no}` : ''}</span>
                  {confirm === d.id ? (
                    <button className="btn btn-danger" onClick={() => onDelete(d.id).finally(() => setConfirm(null))}>Tap again to delete</button>
                  ) : (
                    <button className="btn btn-ghost" onClick={() => setConfirm(d.id)}>Delete draw</button>
                  )}
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
