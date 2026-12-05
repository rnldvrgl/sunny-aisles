// Turns the painted sheets in art-src/raw/*.jpg (2x size, with a checkerboard painted where the
// background should be see-through) into transparent WebP sheets in client/public/art/, and updates the
// sprite boxes in client/sheet.js to match.
//
//   node scripts/art/clean-sheets.ts            (all sheets)
//   node scripts/art/clean-sheets.ts chars      (one sheet)
//
// Uses the Chromium that Playwright already installs for the browser tests to decode and encode images.
// Steps per sheet: flood-fill the checker from the edges (light, colourless pixels; the dark outlines stop
// it), clear checker patches trapped inside drawings (big areas mixing both checker greys), shave the light
// JPEG fringe off the outlines, then find each drawing's new box. Sizes in the world stay the same: a
// sprite's scale is set so its height × scale matches what it was before.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { PAGE_FN } from './cutout.ts';

const RAW = 'art-src/raw', OUT = 'client/public/art', SHEET_JS = 'client/sheet.js';
const only = process.argv[2];

// ---- the current sprite table (name → [x, y, w, h, sheet, scale]) and sheet list
let js = readFileSync(SHEET_JS, 'utf8');
const srcs: string[] = JSON.parse(js.match(/const SRCS = (\[[^\]]*\]);/)![1]);
type Box = [number, number, number, number, number, number];
// only the SPR table: other tables in sheet.js (sprites drawn in code) look alike but aren't boxes
const sprStart = js.indexOf('export const SPR = {');
if (sprStart < 0 || js.indexOf('\n};', sprStart) < 0) throw new Error('SPR table not found in sheet.js');
const sprBlock = () => js.slice(sprStart, js.indexOf('\n};', sprStart));
const spr = new Map<string, Box>();
for (const m of sprBlock().matchAll(/^\s+(\w+): \[([^\]]+)\],?/gm)) {
  const v = m[2].split(',').map(Number);
  spr.set(m[1], [v[0], v[1], v[2], v[3], v[4] ?? 0, v[5] ?? 1]);
}
const sheetName = (src: string) => src.replace(/^art\//, '').replace(/\.\w+$/, '');

// ---- in-page image work: cutout.ts

const browser = await chromium.launch();
const page = await browser.newPage();
const files = readdirSync(RAW).filter(f => f.endsWith('.jpg')).filter(f => !only || f.startsWith(only + '.'));
const newBoxes = new Map<string, Box>();
const report: string[] = [];
for (const f of files) {
  const name = f.replace('.jpg', '');
  const si = srcs.findIndex(s => sheetName(s) === name);
  if (si < 0) { report.push(`${f}: no sheet called ${name} in sheet.js, skipped`); continue; }
  const url = 'data:image/jpeg;base64,' + readFileSync(`${RAW}/${f}`).toString('base64');
  const r = await page.evaluate(PAGE_FN, { url });
  writeFileSync(`${OUT}/${name}.webp`, Buffer.from(r.webp.split(',')[1], 'base64'));
  // boxes of a sheet already made by this script are in its pixels; the original sheets were 1376 px wide
  const k = srcs[si].endsWith('.webp') ? 1 : r.W / 1376;
  // each old box (scaled up, with a margin) takes the drawings that sit mostly inside it
  for (const [sn, b] of spr) {
    if (b[4] !== si) continue;
    const m = 6 * k, wx0 = b[0] * k - m, wy0 = b[1] * k - m, wx1 = (b[0] + b[2]) * k + m, wy1 = (b[1] + b[3]) * k + m;
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (const c of r.comps) {
      const ix = Math.max(0, Math.min(c.x1, wx1) - Math.max(c.x0, wx0)), iy = Math.max(0, Math.min(c.y1, wy1) - Math.max(c.y0, wy0));
      const area = (c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1);
      if (ix * iy >= 0.6 * area) { x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0); x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1); }
    }
    if (x1 < 0) { report.push(`${sn}: no drawing found, box scaled`); x0 = b[0] * k; y0 = b[1] * k; x1 = x0 + b[2] * k - 1; y1 = y0 + b[3] * k - 1; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    newBoxes.set(sn, [Math.round(x0), Math.round(y0), w, h, si, +(b[3] * b[5] / h).toFixed(4)]);
  }
  // the staff sheet: eight helpers, two rows of four
  if (name === 'staff') {
    const roles = ['cashier', 'janitor', 'porter', 'stocker', 'buyer', 'opener', 'bagger', 'courier'];
    const big = r.comps.filter(c => c.n > 15000).sort((a, b) => (Math.round(a.y0 / (r.H / 2)) - Math.round(b.y0 / (r.H / 2))) || a.x0 - b.x0);
    if (big.length !== 8) report.push(`staff: expected 8 helpers, found ${big.length}`);
    big.slice(0, 8).forEach((c, i) => {
      const old = spr.get('staff_' + roles[i]);
      const h = c.y1 - c.y0 + 1, worldH = old ? old[3] * old[5] : 172;
      newBoxes.set('staff_' + roles[i], [c.x0, c.y0, c.x1 - c.x0 + 1, h, si, +(worldH / h).toFixed(4)]);
    });
  }
  report.push(`${name}: ${r.W}x${r.H}, ${r.comps.length} drawings`);
}
await browser.close();

// ---- write the new boxes back into sheet.js (same lines, new numbers)
const oldBlock = sprBlock();
let block = oldBlock;
for (const [sn, b] of newBoxes) {
  const re = new RegExp(`^(\\s+${sn}: )\\[[^\\]]+\\]`, 'm');
  if (re.test(block)) block = block.replace(re, `$1[${b.join(', ')}]`);
  else report.push(`${sn}: not in the SPR table`);
}
js = js.slice(0, sprStart) + block + js.slice(sprStart + oldBlock.length);
// sheets now load as .webp where one was made
js = js.replace(/const SRCS = (\[[^\]]*\]);/, (_, list) => `const SRCS = ${JSON.stringify(JSON.parse(list).map((s: string) => existsSync(`${OUT}/${sheetName(s)}.webp`) ? `art/${sheetName(s)}.webp` : s))};`);
writeFileSync(SHEET_JS, js);
console.log(report.join('\n'));
