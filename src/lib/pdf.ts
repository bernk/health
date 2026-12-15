// Extracts text lines from a PDF with pdf.js, rebuilding rows from the
// positioned text items so the output resembles `pdftotext -layout`.

import type { TextItem } from 'pdfjs-dist/types/src/display/api';

type PdfJs = typeof import('pdfjs-dist');

export async function pdfToLines(data: ArrayBuffer | Uint8Array, pdfjs: PdfJs): Promise<string[]> {
  const task = pdfjs.getDocument({ data: data instanceof Uint8Array ? data : new Uint8Array(data) });
  const doc = await task.promise;
  const out: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items = (content.items as TextItem[]).filter((it) => 'str' in it && it.str.trim() !== '');
    const rows: { y: number; items: { x: number; w: number; s: string }[] }[] = [];
    for (const it of items) {
      const x = it.transform[4];
      const y = it.transform[5];
      const h = Math.abs(it.transform[3]) || 8;
      let row = rows.find((r) => Math.abs(r.y - y) < h * 0.45);
      if (!row) rows.push((row = { y, items: [] }));
      row.items.push({ x, w: it.width, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x);
      let line = '';
      let end = -Infinity;
      for (const it of row.items) {
        // Large horizontal gaps become double spaces (column breaks).
        if (line) line += it.x - end > 6 ? '  ' : it.x - end > 0.5 ? ' ' : '';
        line += it.s;
        end = it.x + it.w;
      }
      out.push(line);
    }
    page.cleanup();
  }
  await task.destroy();
  return out;
}
