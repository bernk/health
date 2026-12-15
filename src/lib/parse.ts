// Parses the text of a lab report (LifeLabs / BC hospital lab format) into
// structured results. Works on plain text lines, so it can be fed by pdf.js in
// the browser or by any other PDF-to-text tool.

import { ANALYTES, type Analyte } from './catalog.ts';

export interface ParsedResult {
  analyte: string;
  label: string;
  value: number | null;
  value_text: string;
  flag: string | null;
  ref_low: number | null;
  ref_high: number | null;
  ref_text: string | null;
  unit: string | null;
}

export interface ParsedDraw {
  collected_on: string | null; // YYYY-MM-DD
  collected_time: string | null; // HH:MM
  lab: string | null;
  lab_no: string | null;
  fasting_hours: number | null;
  results: ParsedResult[];
}

const SECTIONS = [
  'General Comments', 'Hematology', 'Differential', 'Urinalysis', 'Urine Chemistry', 'Urine Microscopic',
  'General Chemistry', 'Lipids', 'Thyroid Function', 'Serum Proteins', 'Tumour Markers', 'Muscle Enzymes',
  'Immunology', 'Biochemical Investigation of Anemias and Iron Overload', 'Adrenal Function',
  'Reproductive and Gonadal', 'Referred Tests', 'Serology Non-Viral', 'Vitamins', 'Endocrinology',
  'Electrolytes', 'Liver Function', 'Kidney Function', 'Iron Studies', 'Cardiac Markers', 'Hormones',
];
const SECTION_SET = new Set(SECTIONS.map((s) => s.toLowerCase()));
const URINE_SECTIONS = new Set(['urinalysis', 'urine chemistry', 'urine microscopic']);

const FLAGS = new Set(['A', 'H', 'L', 'HH', 'LL', 'AA', 'C']);
const NUM = String.raw`\d*\.?\d+`;
const VALUE_RE = new RegExp(String.raw`^(<=|>=|=>|=<|<|>)?(${NUM})$`);
const QUAL_RE = /^(neg|negative|pos|positive|trace|nil|none|small|moderate|large)$/i;
const RANGE_RE = new RegExp(String.raw`^(${NUM})-(${NUM})$`);
const UPPER_RE = new RegExp(String.raw`^(<=|=<|<)(${NUM})$`);
const LOWER_RE = new RegExp(String.raw`^(>=|=>|>)(${NUM})$`);
const SITE_CODES = new Set(['PH', 'V', 'VGH', 'SPH', 'BCCDC']);

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

interface LabelEntry { label: string; lower: string; analyte: Analyte }
function labelIndex(urine: boolean): LabelEntry[] {
  return ANALYTES.filter((a) => !!a.urine === urine)
    .flatMap((a) => a.labels.map((label) => ({ label, lower: label.toLowerCase(), analyte: a })))
    .sort((x, y) => y.label.length - x.label.length);
}
const BLOOD_LABELS = labelIndex(false);
const URINE_LABELS = labelIndex(true);

export function normalizeUnit(u: string | null | undefined): string | null {
  if (!u) return null;
  const s = u.trim();
  if (!s) return null;
  if (/^(10\*9\/L|giga\/L|x10 ?9\/L|x10\^9\/L|10\^9\/L)$/i.test(s)) return '×10⁹/L';
  if (/^(10\*12\/L|tera\/L|x10 ?12\/L|x10\^12\/L|10\^12\/L)$/i.test(s)) return '×10¹²/L';
  if (/^fl$/i.test(s)) return 'fL';
  if (/^mL\/min$/i.test(s)) return 'mL/min/1.73m²';
  return s;
}

function parseNumber(token: string): { value: number; qualifier: string } | null {
  const m = VALUE_RE.exec(token);
  if (!m) return null;
  return { value: Number(m[2]), qualifier: (m[1] ?? '').replace('=>', '>=').replace('=<', '<=') };
}

/** Parse "rest of line" after the analyte label. Returns null if it doesn't look like a result. */
function parseRest(rest: string, analyte: Analyte | null, label: string): ParsedResult | null {
  const tokens = rest.split(' ').filter(Boolean);
  // Strip lab site codes printed in the far-right column.
  while (tokens.length > 1 && SITE_CODES.has(tokens[tokens.length - 1])) tokens.pop();
  let i = 0;
  let flag: string | null = null;
  if (tokens.length > 1 && FLAGS.has(tokens[0]) && (parseNumber(tokens[1]) || QUAL_RE.test(tokens[1]))) {
    flag = tokens[0];
    i = 1;
  }
  const vt = tokens[i];
  if (!vt) return null;
  const num = parseNumber(vt);
  let value: number | null = null;
  let valueText: string;
  if (num) {
    value = num.value;
    valueText = num.qualifier ? `${num.qualifier}${vt.replace(/^[<>=]+/, '')}` : vt;
  } else if (QUAL_RE.test(vt)) {
    valueText = /^neg/i.test(vt) ? 'Negative' : /^pos/i.test(vt) ? 'Positive' : vt[0].toUpperCase() + vt.slice(1).toLowerCase();
  } else {
    return null;
  }
  i++;

  let refLow: number | null = null;
  let refHigh: number | null = null;
  let refText: string | null = null;
  const rt = tokens[i];
  if (rt) {
    let m: RegExpExecArray | null;
    if ((m = RANGE_RE.exec(rt))) {
      refLow = Number(m[1]); refHigh = Number(m[2]); refText = `${m[1]}–${m[2]}`; i++;
    } else if ((m = UPPER_RE.exec(rt))) {
      refHigh = Number(m[2]); refText = `${m[1] === '<' ? '<' : '≤'} ${m[2]}`; i++;
    } else if ((m = LOWER_RE.exec(rt))) {
      refLow = Number(m[2]); refText = `${m[1] === '>' ? '>' : '≥'} ${m[2]}`; i++;
    } else if (QUAL_RE.test(rt)) {
      refText = /^neg/i.test(rt) ? 'Negative' : rt; i++;
    }
  }
  const unit = normalizeUnit(tokens.slice(i).join(' ')) ?? (analyte?.unit || null);

  return {
    analyte: analyte?.key ?? 'x_' + label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
    label,
    value,
    value_text: valueText,
    flag,
    ref_low: refLow,
    ref_high: refHigh,
    ref_text: refText,
    unit,
  };
}

const GENERIC_RE = new RegExp(
  String.raw`^([A-Z][A-Za-z0-9 ,()'/-]{1,60}?) (?:(?:A|H|L|HH|LL) )?(?:<=|>=|=>|<|>)?${NUM} (?:${NUM}-${NUM}|(?:<=|>=|=>|<|>)${NUM})(?: (\S{1,15}(?: \S{1,4})?))?$`,
);

export function parseReport(text: string | string[]): ParsedDraw {
  const lines = (Array.isArray(text) ? text : text.split(/\r?\n/)).map((l) => l.replace(/\s+/g, ' ').trim());
  const draw: ParsedDraw = { collected_on: null, collected_time: null, lab: null, lab_no: null, fasting_hours: null, results: [] };
  const seen = new Set<string>();
  let inUrine = false;
  let inSection = false;

  for (const line of lines) {
    if (!line) continue;
    let m: RegExpExecArray | null;
    if (!draw.collected_on && (m = /Collected on:\s*([A-Z][a-z]{2}) (\d{1,2}) (\d{4})(?: (\d{1,2}:\d{2}))?/.exec(line))) {
      draw.collected_on = `${m[3]}-${MONTHS[m[1]] ?? '01'}-${m[2].padStart(2, '0')}`;
      draw.collected_time = m[4] ?? null;
    }
    if (!draw.lab_no && (m = /Lab No:\s*(\S+)/.exec(line))) draw.lab_no = m[1];
    if (!draw.lab && (m = /Reported by:\s*(.+)$/.exec(line))) draw.lab = m[1].trim();
    if (draw.fasting_hours == null && (m = /hours pc:\s*([\d.]+)/i.exec(line))) draw.fasting_hours = Number(m[1]);

    const lower = line.toLowerCase();
    if (SECTION_SET.has(lower)) {
      inSection = true;
      if (URINE_SECTIONS.has(lower)) inUrine = true;
      else if (lower !== 'differential') inUrine = false;
      continue;
    }
    if (!inSection) continue;

    const index = inUrine ? URINE_LABELS : BLOOD_LABELS;
    let matched = false;
    for (const entry of index) {
      if (lower === entry.lower) { matched = true; break; } // sub-heading, no value
      if (lower.startsWith(entry.lower + ' ')) {
        matched = true;
        const r = parseRest(line.slice(entry.label.length + 1), entry.analyte, entry.label);
        if (r && !seen.has(r.analyte)) {
          seen.add(r.analyte);
          draw.results.push(r);
        }
        break;
      }
    }
    if (matched || inUrine) continue;

    // Unknown analyte with a numeric value and reference range: keep it.
    if ((m = GENERIC_RE.exec(line))) {
      const label = m[1].trim();
      const r = parseRest(line.slice(label.length + 1), null, label);
      if (r && !seen.has(r.analyte)) {
        seen.add(r.analyte);
        draw.results.push(r);
      }
    }
  }
  return draw;
}
