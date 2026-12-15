import type { Dataset, PanelView, Series } from '../lib/model.ts';
import { isOut, valueTone, goalMet } from '../lib/model.ts';
import { decimalsOf, fmtDate, fmtNum, fmtSigned } from '../lib/format.ts';
import { RangeBar } from './RangeBar.tsx';
import { ChangeBadge } from './Badge.tsx';

interface Props {
  view: PanelView;
  ds: Dataset;
  onOpen: (key: string) => void;
}

function dec(s: Series) {
  return Math.max(decimalsOf(s.latest.value_text), decimalsOf(s.previous?.value_text));
}

function refLabel(s: Series): string {
  const r = s.latest.ref_text;
  const u = s.latest.unit ?? '';
  if (!r) return u;
  return [r.replace('–', '–'), u].filter(Boolean).join(' ');
}

export function PanelCard({ view, ds, onOpen }: Props) {
  const { panel, hero, rows, drawCount, latestDate } = view;
  return (
    <section className={`card panel ${panel.compact ? 'panel-compact' : ''}`}>
      <header className="panel-head">
        <h2>{panel.name}</h2>
        <p className="muted">
          {drawCount} draw{drawCount === 1 ? '' : 's'} on file · latest {fmtDate(latestDate)}
        </p>
      </header>
      {hero && <Hero series={hero} goal={ds.goals.get(hero.analyte.key)} onOpen={onOpen} />}
      {panel.compact ? (
        <ul className="qual-list">
          {rows.map((s) => (
            <li key={s.analyte.key}>
              <button className="qual-row" onClick={() => onOpen(s.analyte.key)}>
                <span className="qual-name">{s.analyte.name}</span>
                <span className="qual-ref muted">{s.latest.ref_text ?? ''}</span>
                <span className={`qual-val ${isOut(s.latest) ? 'text-bad' : ''}`}>
                  {s.latest.value_text}
                  {s.latest.value != null && s.latest.unit ? <small className="muted"> {s.latest.unit}</small> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : rows.length === 0 ? null : (
        <ul className="rows">
          {rows.map((s) => (
            <li key={s.analyte.key}>
              <Row series={s} goal={ds.goals.get(s.analyte.key)} panelLatest={latestDate} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Hero({ series, goal, onOpen }: { series: Series; goal?: number; onOpen: (k: string) => void }) {
  const { latest, previous, analyte } = series;
  const d = dec(series);
  const v = latest.value!;
  const tone = valueTone(series, goal);
  const alt = analyte.alt;
  const met = goalMet(analyte, v, goal);
  return (
    <button className="hero" onClick={() => onOpen(analyte.key)}>
      <div className="hero-label">{analyte.name}</div>
      <div className="hero-main">
        <span className={`hero-value tone-text-${tone}`}>{latest.value_text}</span>
        <span className="hero-unit">{latest.unit}</span>
        <ChangeBadge series={series} large />
      </div>
      {previous?.value != null && (
        <p className="muted hero-line">
          from {previous.value_text} on {fmtDate(previous.date)} ({fmtSigned(v - previous.value, d)}
          {latest.unit ? (latest.unit === '%' ? '%' : ` ${latest.unit}`) : ''})
        </p>
      )}
      <p className="muted hero-line">
        {alt && `${fmtNum(v * alt.factor, alt.decimals ?? 0)} ${alt.unit} · `}
        {goal != null
          ? `goal ${goal} ${met ? 'reached' : 'not reached'}, ${fmtNum(Math.abs(v - goal), d)} ${v <= goal ? 'under' : 'over'}`
          : latest.ref_text
            ? `reference ${latest.ref_text}${isOut(latest) ? ' · outside range' : ''}`
            : 'no reference range'}
      </p>
      <RangeBar series={series} goal={goal} size="hero" />
      <div className="legend muted">
        {(latest.ref_low != null || latest.ref_high != null) && (
          <span><i className="lg-band" /> Range {latest.ref_text}</span>
        )}
        {goal != null && <span><i className="lg-goal" /> Goal</span>}
        {previous && <span><i className="lg-prev" /> {fmtDate(previous.date)}</span>}
      </div>
    </button>
  );
}

function Row({ series, goal, panelLatest, onOpen }: { series: Series; goal?: number; panelLatest: string; onOpen: (k: string) => void }) {
  const { latest, previous, analyte } = series;
  const d = dec(series);
  const stale = latest.date !== panelLatest;
  return (
    <button className="row" onClick={() => onOpen(analyte.key)}>
      <div className="row-top">
        <div className="row-left">
          <div className="row-name">{analyte.name}</div>
          <div className="muted row-sub">
            {refLabel(series)}
            {stale && <span className="stale"> · {fmtDate(latest.date)}</span>}
          </div>
        </div>
        <div className="row-right">
          <div className="row-valline">
            <span className={`row-value ${isOut(latest) ? 'text-bad' : ''}`}>{latest.value_text}</span>
            <ChangeBadge series={series} />
          </div>
          {previous?.value != null && latest.value != null ? (
            <div className="muted row-from">
              from {previous.value_text} ({fmtSigned(latest.value - previous.value, d)})
            </div>
          ) : (
            <div className="muted row-from">{previous ? `from ${previous.value_text}` : 'first result'}</div>
          )}
        </div>
      </div>
      <RangeBar series={series} goal={goal} />
    </button>
  );
}
