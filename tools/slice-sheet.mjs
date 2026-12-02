// Step 1 of the sprite pipeline (needs Chrome). Then run tools/build-atlas.mjs.
// Slice a sprite sheet: remove the flat background, find each sprite, write
//   <out>/keyed.png   the sheet with a transparent background
//   <out>/boxes.json  [x, y, w, h] per sprite (reading order)
//   <out>/overlay.png numbered boxes, for naming
// usage: node slice.mjs <sheet.png> <outDir>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [SRC, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--window-size=1400,900', '--remote-debugging-port=9341', `--user-data-dir=${OUT}/prof-${Date.now()}`, 'about:blank']);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40; i++) { try { const l = await (await fetch('http://127.0.0.1:9341/json/list')).json(); const pg = l.find(t => t.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
await send('Runtime.enable');
const b64 = fs.readFileSync(SRC).toString('base64');
const res = await ev(`(async () => {
  const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode();
  const W = img.width, H = img.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, W, H), p = d.data;
  // background = median of the border pixels
  const border = []; for (let x = 0; x < W; x += 4) border.push(x, x + (H - 1) * W); for (let y = 0; y < H; y += 4) border.push(y * W, y * W + W - 1);
  const med = (k) => border.map(i => p[i * 4 + k]).sort((a, b) => a - b)[border.length >> 1];
  const bg = [med(0), med(1), med(2)];
  const dist = (i) => Math.max(Math.abs(p[i * 4] - bg[0]), Math.abs(p[i * 4 + 1] - bg[1]), Math.abs(p[i * 4 + 2] - bg[2]));
  const TOL = 26;
  const isBg = new Uint8Array(W * H), st = [];
  for (const i of border) if (dist(i) < TOL) { isBg[i] = 1; st.push(i); }
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const i = y * W + x; if (!isBg[i] && dist(i) < TOL) { isBg[i] = 1; st.push(i); } }
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !isBg[j] && dist(j) < TOL) { isBg[j] = 1; st.push(j); } }
  // enclosed holes (between legs, cart mesh): bg-coloured pockets that are very close to bg
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (isBg[i] || seen[i] || dist(i) >= 10) continue;
    const reg = [i]; seen[i] = 1; for (let k = 0; k < reg.length; k++) { const q = reg[k], x = q % W, y = (q / W) | 0;
      for (const j of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, y > 0 ? q - W : -1, y < H - 1 ? q + W : -1]) if (j >= 0 && !seen[j] && !isBg[j] && dist(j) < 10) { seen[j] = 1; reg.push(j); } }
    if (reg.length < 1500) for (const q of reg) isBg[q] = 2;
  }
  // alpha: background clear, soft fringe next to it
  for (let i = 0; i < W * H; i++) {
    if (isBg[i]) { p[i * 4 + 3] = 0; continue; }
    const x = i % W, y = (i / W) | 0;
    const edge = (x > 0 && isBg[i - 1]) || (x < W - 1 && isBg[i + 1]) || (y > 0 && isBg[i - W]) || (y < H - 1 && isBg[i + W]);
    if (edge) { const t = Math.min(1, dist(i) / 70); p[i * 4 + 3] = Math.round(255 * Math.max(0.25, t)); }
  }
  g.putImageData(d, 0, 0);
  const keyed = c.toDataURL('image/png');
  // components (8-connected) of opaque pixels
  const lab = new Int32Array(W * H).fill(-1), boxes = [];
  for (let i = 0; i < W * H; i++) {
    if (isBg[i] || lab[i] >= 0) continue;
    const b = [i % W, (i / W) | 0, i % W, (i / W) | 0, 0], q = [i]; lab[i] = boxes.length;
    while (q.length) { const k = q.pop(), x = k % W, y = (k / W) | 0; b[4]++;
      if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!isBg[j] && lab[j] < 0) { lab[j] = boxes.length; q.push(j); } } }
    boxes.push(b);
  }
  let B = boxes.filter(b => b[4] >= 25).map(b => [b[0], b[1], b[2], b[3]]);
  // merge boxes that nearly touch (detached bits: sparkles, rain drops, handles)
  const M = ${Number(process.argv[4] || 3)};
  for (let changed = true; changed;) { changed = false;
    for (let a = 0; a < B.length && !changed; a++) for (let b = a + 1; b < B.length; b++) {
      const A = B[a], C = B[b];
      if (A[0] - M <= C[2] && C[0] - M <= A[2] && A[1] - M <= C[3] && C[1] - M <= A[3]) { B[a] = [Math.min(A[0], C[0]), Math.min(A[1], C[1]), Math.max(A[2], C[2]), Math.max(A[3], C[3])]; B.splice(b, 1); changed = true; break; } } }
  B = B.map(b => [b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1]);
  // reading order: rows by centre y (bands of 40px), then x
  B.sort((a, b) => (Math.round((a[1] + a[3] / 2) / 40) - Math.round((b[1] + b[3] / 2) / 40)) || (a[0] - b[0]));
  // overlay
  const o = document.createElement('canvas'); o.width = W; o.height = H; const og = o.getContext('2d');
  og.fillStyle = '#9ad'; og.fillRect(0, 0, W, H); og.drawImage(c, 0, 0);
  og.font = 'bold 13px sans-serif';
  B.forEach((b, n) => { og.strokeStyle = 'red'; og.lineWidth = 1; og.strokeRect(b[0] + .5, b[1] + .5, b[2], b[3]); og.fillStyle = 'red'; og.fillRect(b[0], b[1], 20, 14); og.fillStyle = '#fff'; og.fillText(n, b[0] + 1, b[1] + 11); });
  return { W, H, bg, boxes: B, keyed, overlay: o.toDataURL('image/png') };
})()`);
fs.writeFileSync(`${OUT}/keyed.png`, Buffer.from(res.keyed.split(',')[1], 'base64'));
fs.writeFileSync(`${OUT}/overlay.png`, Buffer.from(res.overlay.split(',')[1], 'base64'));
fs.writeFileSync(`${OUT}/boxes.json`, JSON.stringify(res.boxes));
console.log('size', res.W, res.H, 'bg', res.bg, 'sprites', res.boxes.length);
chrome.kill();
process.exit(0);
