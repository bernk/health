// Renders the app icon SVG to PNGs with Playwright: `npm run icons`.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const svg = (pad) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#000"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
    <rect x="96" y="150" width="320" height="34" rx="17" fill="#2c2c2e"/>
    <rect x="150" y="150" width="170" height="34" rx="17" fill="#2c5b3c"/>
    <circle cx="232" cy="167" r="34" fill="#30d158" stroke="#000" stroke-width="10"/>
    <rect x="96" y="240" width="320" height="34" rx="17" fill="#2c2c2e"/>
    <rect x="120" y="240" width="230" height="34" rx="17" fill="#2c5b3c"/>
    <circle cx="300" cy="257" r="34" fill="#30d158" stroke="#000" stroke-width="10"/>
    <rect x="96" y="330" width="320" height="34" rx="17" fill="#2c2c2e"/>
    <rect x="96" y="330" width="200" height="34" rx="17" fill="#2c5b3c"/>
    <circle cx="352" cy="347" r="26" fill="#000" stroke="#ff9f0a" stroke-width="12"/>
  </g>
</svg>`;

const out = new URL('../public/icons/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
const jobs = [
  ['apple-touch-icon.png', 180, 0],
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['icon-maskable-512.png', 512, 60],
  ['favicon-32.png', 32, 0],
];
for (const [name, size, pad] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg(pad).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: out + name, omitBackground: false });
}
await browser.close();
console.log('icons written to', out);
