import { useState } from 'react';
import { parseReport, type ParsedDraw } from '../lib/parse.ts';
import { pdfToLines } from '../lib/pdf.ts';
import { saveParsedDraw } from '../lib/data.ts';
import { analyteFor } from '../lib/catalog.ts';
import { fmtDate } from '../lib/format.ts';

interface Item { name: string; parsed?: ParsedDraw; error?: string; saved?: boolean }

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

export function ImportView({ onSaved }: { onSaved: () => Promise<void> }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);

  const pick = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    const pdfjs = await loadPdfJs();
    const out: Item[] = [];
    for (const f of files) {
      try {
        const lines = await pdfToLines(await f.arrayBuffer(), pdfjs);
        const parsed = parseReport(lines);
        if (!parsed.collected_on || parsed.results.length === 0) out.push({ name: f.name, error: 'No lab results recognized in this PDF.' });
        else out.push({ name: f.name, parsed });
      } catch (e) {
        out.push({ name: f.name, error: (e as Error).message });
      }
    }
    setItems(out);
    setBusy(false);
  };

  const saveAll = async () => {
    setBusy(true);
    const next = [...items];
    for (let i = 0; i < next.length; i++) {
      const it = next[i];
      if (!it.parsed || it.saved) continue;
      try {
        await saveParsedDraw(it.parsed, it.name);
        next[i] = { ...it, saved: true };
      } catch (e) {
        next[i] = { ...it, error: (e as Error).message };
      }
      setItems([...next]);
    }
    await onSaved();
    setBusy(false);
  };

  const ready = items.filter((i) => i.parsed && !i.saved).length;

  return (
    <div className="import">
      <section className="card">
        <h2>Import lab reports</h2>
        <p className="muted">
          Choose one or more PDF reports (LifeLabs and BC hospital labs work). They are read on this device, and only
          the extracted results are saved. Importing the same report again replaces it.
        </p>
        <label className="btn btn-primary file-btn">
          {busy && !items.length ? 'Reading…' : 'Choose PDFs'}
          <input type="file" accept="application/pdf,.pdf" multiple onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ''; pick(fs); }} />
        </label>
      </section>

      {items.map((it) => (
        <section key={it.name} className="card import-item">
          <div className="import-head">
            <div>
              <h3>{it.parsed?.collected_on ? fmtDate(it.parsed.collected_on, { year: 'always' }) : it.name}</h3>
              <p className="muted small">
                {it.parsed ? [it.parsed.lab, `${it.parsed.results.length} results`, it.name].filter(Boolean).join(' · ') : ''}
              </p>
            </div>
            {it.saved && <span className="badge tone-good">Saved</span>}
          </div>
          {it.error && <p className="text-bad small">{it.error}</p>}
          {it.parsed && !it.saved && (
            <div className="chips">
              {it.parsed.results.map((r) => (
                <span key={r.analyte} className={`chip ${r.flag ? 'chip-bad' : ''}`}>
                  {analyteFor(r.analyte, r.label).name} <b>{r.value_text}</b>
                </span>
              ))}
            </div>
          )}
        </section>
      ))}

      {ready > 0 && (
        <button className="btn btn-primary wide" onClick={saveAll} disabled={busy}>
          {busy ? 'Saving…' : `Save ${ready} report${ready === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  );
}
