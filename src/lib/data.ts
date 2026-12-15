import { supabase } from './supabase.ts';
import type { Draw, Goal, Result } from './model.ts';
import type { ParsedDraw } from './parse.ts';

export interface RawData { draws: Draw[]; results: Result[]; goals: Goal[] }

const CACHE_KEY = 'labs-cache-v1';

async function fetchAll<T>(table: string, columns: string): Promise<T[]> {
  const pageSize = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase.from(table).select(columns).order('id').range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...(data as T[]));
    if (!data || data.length < pageSize) break;
  }
  return out;
}

export async function loadData(): Promise<RawData> {
  const [draws, results, goals] = await Promise.all([
    fetchAll<Draw>('draws', 'id, collected_on, collected_time, lab, lab_no, fasting_hours, source'),
    fetchAll<Result>('results', 'id, draw_id, analyte, label, value, value_text, flag, ref_low, ref_high, ref_text, unit'),
    fetchAll<Goal>('goals', 'analyte, target'),
  ]);
  const data = { draws, results, goals };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* quota */ }
  return data;
}

export function cachedData(): RawData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as RawData) : null;
  } catch {
    return null;
  }
}

export function clearCache() {
  localStorage.removeItem(CACHE_KEY);
}

export async function saveParsedDraw(p: ParsedDraw, source: string): Promise<void> {
  if (!p.collected_on) throw new Error('No collection date found in this report.');
  const row = {
    collected_on: p.collected_on,
    collected_time: p.collected_time,
    lab: p.lab,
    lab_no: p.lab_no ?? `${p.collected_on}-${source}`,
    fasting_hours: p.fasting_hours,
    source,
  };
  const { data, error } = await supabase.from('draws').upsert(row, { onConflict: 'user_id,lab_no' }).select('id').single();
  if (error) throw error;
  const drawId = (data as { id: string }).id;
  // Replace this draw's results so re-imports stay clean.
  const del = await supabase.from('results').delete().eq('draw_id', drawId);
  if (del.error) throw del.error;
  if (p.results.length) {
    const ins = await supabase.from('results').insert(p.results.map((r) => ({ ...r, draw_id: drawId })));
    if (ins.error) throw ins.error;
  }
}

export async function deleteDraw(id: string): Promise<void> {
  const { error } = await supabase.from('draws').delete().eq('id', id);
  if (error) throw error;
}

export async function setGoal(analyte: string, target: number | null): Promise<void> {
  const { error } = target == null
    ? await supabase.from('goals').delete().eq('analyte', analyte)
    : await supabase.from('goals').upsert({ analyte, target, updated_at: new Date().toISOString() }, { onConflict: 'user_id,analyte' });
  if (error) throw error;
}
