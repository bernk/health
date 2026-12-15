import { ANALYTES, PANELS, analyteFor, type Analyte, type Panel } from './catalog.ts';

export interface Draw {
  id: string;
  collected_on: string;
  collected_time: string | null;
  lab: string | null;
  lab_no: string | null;
  fasting_hours: number | null;
  source: string | null;
}

export interface Result {
  id: string;
  draw_id: string;
  analyte: string;
  label: string | null;
  value: number | null;
  value_text: string;
  flag: string | null;
  ref_low: number | null;
  ref_high: number | null;
  ref_text: string | null;
  unit: string | null;
}

export interface Goal { analyte: string; target: number }

export interface Point extends Result { date: string }

export interface Series {
  analyte: Analyte;
  points: Point[]; // oldest first
  latest: Point;
  previous: Point | null; // previous point with a numeric value
}

export type Tone = 'good' | 'bad' | 'neutral';

export function isOut(p: Pick<Result, 'flag' | 'value' | 'ref_low' | 'ref_high'>): boolean {
  if (p.flag) return true;
  if (p.value == null) return false;
  if (p.ref_low != null && p.value < p.ref_low) return true;
  if (p.ref_high != null && p.value > p.ref_high) return true;
  return false;
}

export function goalMet(a: Analyte, value: number, goal: number | undefined): boolean | null {
  if (goal == null) return null;
  if (a.direction === 'higher') return value >= goal;
  return value <= goal;
}

/** Whether a change from prev to latest is good news. */
export function changeTone(s: Series): Tone {
  const { latest, previous } = s;
  if (!previous || latest.value == null || previous.value == null) return 'neutral';
  const d = latest.value - previous.value;
  if (s.analyte.direction === 'range') {
    if (isOut(latest)) return 'bad';
    return isOut(previous) ? 'good' : 'neutral';
  }
  if (d === 0) return 'neutral';
  const better = s.analyte.direction === 'lower' ? d < 0 : d > 0;
  return better ? 'good' : 'bad';
}

export function valueTone(s: Series, goal?: number): Tone {
  const v = s.latest.value;
  if (isOut(s.latest)) return 'bad';
  if (v != null && goalMet(s.analyte, v, goal) === false) return 'bad';
  return 'good';
}

export interface Dataset {
  draws: Draw[]; // newest first
  series: Map<string, Series>;
  goals: Map<string, number>;
}

export function buildDataset(draws: Draw[], results: Result[], goals: Goal[]): Dataset {
  const sorted = [...draws].sort((a, b) =>
    (b.collected_on + (b.collected_time ?? '')).localeCompare(a.collected_on + (a.collected_time ?? '')),
  );
  const drawById = new Map(sorted.map((d) => [d.id, d]));
  const byAnalyte = new Map<string, Point[]>();
  for (const r of results) {
    const d = drawById.get(r.draw_id);
    if (!d) continue;
    const list = byAnalyte.get(r.analyte) ?? [];
    list.push({ ...r, value: r.value == null ? null : Number(r.value), ref_low: num(r.ref_low), ref_high: num(r.ref_high), date: d.collected_on });
    byAnalyte.set(r.analyte, list);
  }
  const series = new Map<string, Series>();
  for (const [key, pts] of byAnalyte) {
    pts.sort((a, b) => a.date.localeCompare(b.date));
    const latest = pts[pts.length - 1];
    let previous: Point | null = null;
    for (let i = pts.length - 2; i >= 0; i--) if (pts[i].value != null) { previous = pts[i]; break; }
    series.set(key, { analyte: analyteFor(key, latest.label ?? undefined), points: pts, latest, previous });
  }
  return { draws: sorted, series, goals: new Map(goals.map((g) => [g.analyte, Number(g.target)])) };
}

function num(v: unknown): number | null {
  return v == null ? null : Number(v);
}

export interface PanelView {
  panel: Panel;
  hero: Series | null;
  rows: Series[];
  drawCount: number;
  latestDate: string;
}

export function panelViews(ds: Dataset): PanelView[] {
  const order = new Map(ANALYTES.map((a, i) => [a.key, i]));
  const views: PanelView[] = [];
  for (const panel of PANELS) {
    const list = [...ds.series.values()]
      .filter((s) => s.analyte.panel === panel.key)
      .sort((a, b) => (order.get(a.analyte.key) ?? 999) - (order.get(b.analyte.key) ?? 999));
    if (!list.length) continue;
    const dates = new Set(list.flatMap((s) => s.points.map((p) => p.date)));
    const latestDate = [...dates].sort().pop()!;
    let hero: Series | null = null;
    if (!panel.compact) {
      hero = list.find((s) => s.analyte.key === panel.hero && s.latest.value != null) ?? null;
    }
    views.push({ panel, hero, rows: list.filter((s) => s !== hero), drawCount: dates.size, latestDate });
  }
  return views;
}
