// Cuts the generated sheets (art-src/raw/<sheet>.jpg, white background, from docs/ART_REQUESTS.md) into
// sprites and packs them into a few atlas pages the game loads: client/public/art/atlas2d_<n>.webp.
// Each sprite is cleared of its background, found as a drawing, named in reading order (row by row, left
// to right) from art-src/slices.json, and scaled down to the size the game draws it at (MAX_SIDE), so the
// pages stay small on phones. Boxes go into SPR in client/sheet.js (scale = original px / packed px).
//
//   node scripts/art/slice-sheets.ts
//
// slices.json: { "<sheet>": ["name1", "name2", ...] } in reading order; "-" skips a drawing, "+" joins it to
// the one before (a drawing that came out in two pieces, like the two bars of a pause sign). If the number
// of drawings found doesn't match, a numbered preview is saved to art-src/previews/<sheet>.png and that
// sheet's sprites are left out until the list is fixed.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { PAGE_FN } from './cutout.ts';

const RAW = 'art-src/raw', OUT = 'client/public/art', SHEET_JS = 'client/sheet.js', PREVIEW = 'art-src/previews';
const PAGE = 2048, PAD = 6;
// the painted sheets from before (clean-sheets.ts): never overwritten or packed by this script
const ORIGINAL = ['sheet', 'chars', 'actions', 'staff', 'cats', 'props', 'icons', 'extras', 'fixtures', 'extra2'];
// the longest side a sprite keeps, by name prefix (about twice the size it's drawn at on a big screen)
const MAX_SIDE: [RegExp, number][] = [
  [/^(cust|staff|boy|girl)_/, 300], [/^p_/, 160], [/^(i|coin)_/, 128], [/^(fx|b)_/, 460], [/^(sign|o|x|cat)_/, 240],
];
const maxSide = (name: string) => (MAX_SIDE.find(([re]) => re.test(name)) || [null, 256])[1];

const slices: Record<string, string[]> = JSON.parse(readFileSync('art-src/slices.json', 'utf8'));
type Comp = { x0: number; y0: number; x1: number; y1: number; n: number };

// Drawings made of separate pieces (a sign and its chains) come out as several components: merge ones whose
// boxes nearly touch, then drop specks.
function group(comps: Comp[], W: number): Comp[] {
  const gap = Math.round(W * 0.005);   // ~14 px on a 2752 px sheet: a sign and its chains, not two neighbours
  const list = comps.map(c => ({ ...c }));
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < list.length && !changed; i++) for (let j = i + 1; j < list.length && !changed; j++) {
      const a = list[i], b = list[j];
      if (a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1) {
        list[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n + b.n };
        list.splice(j, 1); changed = true;
      }
    }
  }
  const big = Math.max(...list.map(c => c.n));
  return list.filter(c => c.n > big * 0.02);
}
// reading order: rows by vertical centre (a new row starts below the current row's lowest edge), then left to right
function readingOrder(list: Comp[]): Comp[] {
  const byY = [...list].sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
  const rows: Comp[][] = [];
  for (const c of byY) {
    const row = rows.at(-1), cy = (c.y0 + c.y1) / 2;
    if (row && cy < Math.max(...row.map(r => r.y1))) row.push(c); else rows.push([c]);
  }
  return rows.flatMap(r => r.sort((a, b) => a.x0 - b.x0));
}

const browser = await chromium.launch();
const page = await browser.newPage();
const report: string[] = [];
interface Sprite { name: string; w: number; h: number; srcH: number; png: string; x?: number; y?: number; page?: number }
const sprites: Sprite[] = [];
for (const [sheet, names] of Object.entries(slices)) {
  if (ORIGINAL.includes(sheet)) { report.push(`${sheet}: that's one of the original painted sheets; give the new one another name`); continue; }
  const file = `${RAW}/${sheet}.jpg`;
  if (!existsSync(file)) { report.push(`${sheet}: no ${file} yet`); continue; }
  const url = 'data:image/jpeg;base64,' + readFileSync(file).toString('base64');
  const r = await page.evaluate(PAGE_FN, { url, trapped: false });
  let found = readingOrder(group(r.comps, r.W));
  if (found.length === names.length) {   // "+" joins a piece to the drawing before it
    const joined: Comp[] = [];
    found.forEach((c, i) => { const prev = joined.at(-1); if (names[i] === '+' && prev) Object.assign(prev, { x0: Math.min(prev.x0, c.x0), y0: Math.min(prev.y0, c.y0), x1: Math.max(prev.x1, c.x1), y1: Math.max(prev.y1, c.y1), n: prev.n + c.n }); else joined.push({ ...c }); });
    found = joined;
  }
  const want = names.filter(n => n !== '+');
  if (found.length !== want.length) {
    mkdirSync(PREVIEW, { recursive: true });
    const png = await page.evaluate(async ({ webp, found }) => {
      const img = new Image(); img.src = webp; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d')!; g.fillStyle = '#ddd'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
      g.strokeStyle = '#e00'; g.lineWidth = 4; g.fillStyle = '#e00'; g.font = 'bold 64px sans-serif';
      found.forEach((b, i) => { g.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); g.fillText(String(i + 1), b.x0 + 8, b.y0 + 64); });
      return c.toDataURL('image/png');
    }, { webp: r.webp, found });
    writeFileSync(`${PREVIEW}/${sheet}.png`, Buffer.from(png.split(',')[1], 'base64'));
    report.push(`${sheet}: found ${found.length} drawings, slices.json names ${want.length}: left out (see ${PREVIEW}/${sheet}.png)`);
    continue;
  }
  // cut each named drawing out, scaled down to its size class
  const jobs = found.map((b, i) => ({ name: want[i], b })).filter(j => j.name !== '-').map(j => {
    const w = j.b.x1 - j.b.x0 + 1, h = j.b.y1 - j.b.y0 + 1, k = Math.min(1, maxSide(j.name) / Math.max(w, h));
    return { name: j.name, sx: j.b.x0, sy: j.b.y0, sw: w, sh: h, w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  });
  const cuts = await page.evaluate(async ({ webp, jobs }) => {
    const img = new Image(); img.src = webp; await img.decode();
    return jobs.map(j => {
      const c = document.createElement('canvas'); c.width = j.w; c.height = j.h;
      const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high';
      g.drawImage(img, j.sx, j.sy, j.sw, j.sh, 0, 0, j.w, j.h);
      return c.toDataURL('image/png');
    });
  }, { webp: r.webp, jobs });
  jobs.forEach((j, i) => sprites.push({ name: j.name, w: j.w, h: j.h, srcH: j.sh, png: cuts[i] }));
  report.push(`${sheet}: ${jobs.length} sprites`);
}

// ---- shelf-pack every sprite into pages, tallest first (same input, same layout)
sprites.sort((a, b) => b.h - a.h || b.w - a.w || a.name.localeCompare(b.name));
let pg = 0, x = PAD, y = PAD, rowH = 0;
for (const s of sprites) {
  if (x + s.w + PAD > PAGE) { x = PAD; y += rowH + PAD; rowH = 0; }
  if (y + s.h + PAD > PAGE) { pg++; x = PAD; y = PAD; rowH = 0; }
  Object.assign(s, { x, y, page: pg }); x += s.w + PAD; rowH = Math.max(rowH, s.h);
}
const pages = sprites.length ? pg + 1 : 0;
for (const f of readdirSync(OUT)) if (/^atlas2d_\d+\.webp$/.test(f)) unlinkSync(`${OUT}/${f}`);
for (let p = 0; p < pages; p++) {
  const on = sprites.filter(s => s.page === p);
  const used = Math.max(...on.map(s => s.y! + s.h)) + PAD;
  const webp = await page.evaluate(async ({ on, H }) => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = H;
    const g = c.getContext('2d')!;
    for (const s of on) { const im = new Image(); im.src = s.png; await im.decode(); g.drawImage(im, s.x!, s.y!); }
    return c.toDataURL('image/webp', 0.92);
  }, { on, H: used });
  writeFileSync(`${OUT}/atlas2d_${p}.webp`, Buffer.from(webp.split(',')[1], 'base64'));
}
await browser.close();

// ---- sheet.js: the atlas pages in SRCS (no per-sheet images), and one SPR box per sprite
let js = readFileSync(SHEET_JS, 'utf8');
const crlf = js.includes('\r\n'); js = js.replace(/\r\n/g, '\n');
let srcs: string[] = JSON.parse(js.match(/const SRCS = (\[[^\]]*\]);/)![1]);
const keep = srcs.filter(s => ORIGINAL.includes(s.replace(/^art\//, '').replace(/\.\w+$/, '')));
srcs = [...keep, ...Array.from({ length: pages }, (_, p) => `art/atlas2d_${p}.webp`)];
js = js.replace(/const SRCS = \[[^\]]*\];/, `const SRCS = ${JSON.stringify(srcs)};`);
const start = js.indexOf('export const SPR = {'), end = js.indexOf('\n};', start);
let block = js.slice(start, end);
// drop what this script wrote before (per-sheet blocks from the first version, or the 2D sprites block)
block = block.replace(/\n {2}\/\/ \w+\.webp \(scripts\/art\/slice-sheets\.ts\)[\s\S]*$/, '');
block = block.replace(/\n {2}\/\/ 2D sprites \(scripts\/art\/slice-sheets\.ts\)[\s\S]*$/, '');
const mine = new Set(sprites.map(s => s.name));
block = block.split('\n').filter(l => { const m = l.match(/^ {2}(\w+): \[/); return !m || !mine.has(m[1]); }).join('\n');
const lines = sprites.slice().sort((a, b) => a.name.localeCompare(b.name))
  .map(s => `  ${s.name}: [${s.x}, ${s.y}, ${s.w}, ${s.h}, ${keep.length + s.page!}, ${+(s.srcH / s.h).toFixed(4)}],`);
if (lines.length) block += `\n  // 2D sprites (scripts/art/slice-sheets.ts): atlas2d pages, scale = source px / packed px\n` + lines.join('\n');
js = js.slice(0, start) + block + js.slice(end);
writeFileSync(SHEET_JS, crlf ? js.replace(/\n/g, '\r\n') : js);
report.push(`${sprites.length} sprites on ${pages} atlas page(s)`);
console.log(report.join('\n'));
