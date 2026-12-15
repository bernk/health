import type { Dataset } from '../lib/model.ts';
import { isOut, panelViews } from '../lib/model.ts';
import { fmtDate, relativeAge } from '../lib/format.ts';
import { PanelCard } from './PanelCard.tsx';

export function Overview({ ds, onOpen }: { ds: Dataset; onOpen: (k: string) => void }) {
  const latest = ds.draws[0];
  if (!latest) return <div className="card empty">No results yet. Use Import to add your first lab report.</div>;
  const latestSeries = [...ds.series.values()].filter((s) => s.latest.draw_id === latest.id);
  const flagged = latestSeries.filter((s) => isOut(s.latest));
  const views = panelViews(ds);

  return (
    <>
      <section className="card summary">
        <div className="summary-stats">
          <div><span className="stat">{latestSeries.length}</span><span className="muted">results</span></div>
          <div><span className={`stat ${flagged.length ? 'text-bad' : 'text-good'}`}>{flagged.length}</span><span className="muted">flagged</span></div>
          <div><span className="stat">{ds.draws.length}</span><span className="muted">draws</span></div>
        </div>
        <p className="muted">
          Latest draw {fmtDate(latest.collected_on)} · {relativeAge(latest.collected_on)}
          {latest.lab ? ` · ${latest.lab}` : ''}
          {latest.fasting_hours != null ? ` · fasted ${latest.fasting_hours}h` : ''}
        </p>
        {flagged.length > 0 && (
          <ul className="attention">
            {flagged.map((s) => (
              <li key={s.analyte.key}>
                <button onClick={() => onOpen(s.analyte.key)}>
                  <span className="dot-bad" />
                  <span className="att-name">{s.analyte.name}</span>
                  <span className="att-val">{s.latest.value_text} <small className="muted">{s.latest.value != null ? s.latest.unit : ''}</small></span>
                  <span className="muted att-ref">{s.latest.ref_text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="grid">
        {views.map((v) => <PanelCard key={v.panel.key} view={v} ds={ds} onOpen={onOpen} />)}
      </div>
    </>
  );
}
