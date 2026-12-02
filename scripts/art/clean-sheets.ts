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

// ---- in-page image work
const PAGE_FN = async ({ url }: { url: string }) => {
  const img = new Image(); img.src = url; await img.decode();
  const W = img.width, H = img.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, W, H), d = id.data, N = W * H;
  const lum = (i: number) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  const chroma = (i: number) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const bgLike = (i: number) => chroma(i) <= 22 && lum(i) >= 168;
  const clear = new Uint8Array(N);
  // 1) flood from the edges through checker-like pixels
  const q = new Int32Array(N); let qh = 0, qt = 0;
  const push = (i: number) => { if (!clear[i] && bgLike(i)) { clear[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (qh < qt) { const i = q[qh++], x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
  // 2) trapped checker: learn the two checker greys from what step 1 removed, then clear flat patches
  //    of exactly those greys inside drawings (a mop head or a white label is textured or another tone)
  const hist = new Float64Array(256);
  for (let i = 0; i < N; i++) if (clear[i]) hist[Math.round(lum(i))]++;
  const peakA = hist.indexOf(Math.max(...hist));
  const hist2 = hist.map((v, l) => Math.abs(l - peakA) < 8 ? 0 : v);
  const peakB = hist2.indexOf(Math.max(...hist2));
  const tone = (i: number) => chroma(i) <= 12 && (Math.abs(lum(i) - peakA) <= 5 || Math.abs(lum(i) - peakB) <= 5);
  // flat: the 5x5 around it is the same tone (checker squares are big and smooth)
  const flat = (i: number) => { const x = i % W, y = (i - x) / W, l = lum(i);
    for (let dy = -2; dy <= 2; dy += 2) for (let dx = -2; dx <= 2; dx += 2) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; if (Math.abs(lum(ny * W + nx) - l) > 4) return false; }
    return true; };
  const cand = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (!clear[i] && tone(i) && flat(i)) cand[i] = 1;
  const seen = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (!cand[s] || seen[s]) continue;
    const comp: number[] = []; qh = qt = 0; q[qt++] = s; seen[s] = 1;
    while (qh < qt) { const i = q[qh++]; comp.push(i); const x = i % W;
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (n >= 0 && n < N && cand[n] && !seen[n]) { seen[n] = 1; q[qt++] = n; } }
    if (comp.length >= 250) for (const i of comp) clear[i] = 1;
  }
  // grow cleared patches over their soft checker-toned borders (left out of 'flat' at the edges)
  for (let pass = 0; pass < 3; pass++) { const add: number[] = [];
    for (let i = 0; i < N; i++) { if (clear[i] || !tone(i)) continue; const x = i % W;
      if ((x > 0 && clear[i - 1]) || (x < W - 1 && clear[i + 1]) || (i >= W && clear[i - W]) || (i < N - W && clear[i + W])) add.push(i); }
    for (const i of add) clear[i] = 1; }
  // 3) shave the light fringe the JPEG leaves around outlines (two passes, looser test)
  for (let pass = 0; pass < 2; pass++) {
    const add: number[] = [];
    for (let i = 0; i < N; i++) {
      if (clear[i]) continue;
      const x = i % W;
      const nearClear = (x > 0 && clear[i - 1]) || (x < W - 1 && clear[i + 1]) || (i >= W && clear[i - W]) || (i < N - W && clear[i + W]);
      if (nearClear && chroma(i) <= 34 && lum(i) >= 150) add.push(i);
    }
    for (const i of add) clear[i] = 1;
  }
  for (let i = 0; i < N; i++) if (clear[i]) d[i * 4 + 3] = 0;
  // soften the cut edge: opaque pixels next to cleared ones get partial alpha
  for (let i = 0; i < N; i++) {
    if (clear[i]) continue;
    const x = i % W;
    const n = (x > 0 && clear[i - 1] ? 1 : 0) + (x < W - 1 && clear[i + 1] ? 1 : 0) + (i >= W && clear[i - W] ? 1 : 0) + (i < N - W && clear[i + W] ? 1 : 0);
    if (n) d[i * 4 + 3] = n >= 3 ? 110 : n === 2 ? 170 : 220;
  }
  g.putImageData(id, 0, 0);
  // 4) drawings: 8-connected opaque components (bounding boxes and sizes)
  const lab = new Int32Array(N).fill(-1); const comps: { x0: number; y0: number; x1: number; y1: number; n: number }[] = [];
  for (let s = 0; s < N; s++) {
    if (clear[s] || lab[s] >= 0) continue;
    const k = comps.length, b = { x0: W, y0: H, x1: 0, y1: 0, n: 0 }; qh = qt = 0; q[qt++] = s; lab[s] = k;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i - x) / W; b.n++;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx; if (!clear[n] && lab[n] < 0) { lab[n] = k; q[qt++] = n; }
      }
    }
    comps.push(b);
  }
  return { W, H, webp: c.toDataURL('image/webp', 0.9), comps: comps.filter(b => b.n >= 60) };
};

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
