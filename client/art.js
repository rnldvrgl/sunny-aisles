// Hand-drawn style art made in code: product packages (canvas) and UI icons (SVG).
// Everything uses the same soft palette and warm brown outlines.

const INK = '#5a3d2e';

// ---------------------------------------------------------------- products
// shape + main colour + accent colour for every product
const PACK = {
  pasta: ['bag', '#ffd36b', '#e86c5a'], rice: ['bag', '#fbf6ea', '#6bbf8a'], flour: ['bag', '#f4e6cc', '#c58f5a'],
  soup: ['can', '#e8615a', '#fff3e0'], coffee: ['jar', '#7a4a2e', '#f4d7a8'], oil: ['bottle', '#9cbf5a', '#f6e7a8'],
  honey: ['jar', '#f5b03c', '#fff3c4'], pretzel: ['bag', '#f39a4a', '#fff1c8'], popcorn: ['box', '#ef6b6b', '#ffffff'],
  peanuts: ['jar', '#d9a86c', '#8a5a35'], cracker: ['box', '#6fa8dc', '#fff1c8'], lolly: ['lolly', '#ff8fb1', '#ffe27a'],
  choc: ['bar', '#8a5a44', '#c9a0ff'], candy: ['bag', '#ff9ec4', '#fff1fb'], cookie: ['box', '#5fa0d8', '#c58f5a'],
  soda: ['can', '#e8453c', '#ffffff'], juice: ['carton', '#ffa94d', '#7cc87a'], fizz: ['bottle', '#9fdcf5', '#ffffff'],
  boba: ['cup', '#d9b48f', '#5a3d2e'], milk: ['carton', '#ffffff', '#5fa0d8'], cheese: ['wedge', '#ffd35a', '#f6b93c'],
  butter: ['block', '#fff3b0', '#f5c542'], eggs: ['eggs', '#f2dcb8', '#fffaf0'], apple: ['fruit', '#e8504a', '#6bbf5a'],
  banana: ['banana', '#ffe066', '#8a6a2a'], carrot: ['carrot', '#ff9a3c', '#6bbf5a'], tomato: ['fruit', '#ff5a4a', '#5aa84a'],
  avocado: ['fruit', '#6a9a3a', '#c8e08a'], bread: ['loaf', '#d99a5a', '#f6d7a8'], croissant: ['croissant', '#f0b05a', '#fbd99a'],
  baguette: ['baguette', '#e0a45a', '#f6d7a8'], bagel: ['bagel', '#d99a5a', '#fbe6c4'], icecream: ['tub', '#ffb3c7', '#ffffff'],
  pizza: ['pizzabox', '#ef6b5a', '#fff3e0'], dumpling: ['bag', '#f6f2e8', '#8fcfb5'],
};
export const packShape = (id) => (PACK[id] || ['box'])[0];

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function finish(g, fill, lw = 5) { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
function shine(g, x, y, w, h) { g.fillStyle = 'rgba(255,255,255,.45)'; rr(g, x, y, w, h, w / 2); g.fill(); }
function band(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }

const DRAW = {
  bag(g, a, b) {
    g.beginPath(); g.moveTo(30, 22); g.lineTo(98, 22); g.quadraticCurveTo(108, 70, 100, 112); g.lineTo(28, 112); g.quadraticCurveTo(20, 70, 30, 22); g.closePath();
    finish(g, a);
    g.save(); g.clip(); band(g, 20, 58, 90, 26, b); g.restore();
    g.beginPath(); g.moveTo(30, 22); g.lineTo(98, 22); g.lineTo(98, 32); g.lineTo(30, 32); g.closePath(); finish(g, b, 4);
    shine(g, 36, 40, 8, 50);
  },
  can(g, a, b) {
    rr(g, 34, 24, 60, 88, 10); finish(g, a);
    band(g, 36, 52, 56, 28, b); g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(36, 52, 56, 28);
    g.beginPath(); g.ellipse(64, 24, 30, 7, 0, 0, Math.PI * 2); finish(g, '#d8d8de', 4);
    shine(g, 42, 30, 7, 70);
  },
  jar(g, a, b) {
    rr(g, 40, 18, 48, 18, 5); finish(g, b, 4);
    rr(g, 30, 34, 68, 80, 16); finish(g, a);
    rr(g, 38, 58, 52, 30, 6); finish(g, b, 3);
    shine(g, 36, 42, 7, 50);
  },
  bottle(g, a, b) {
    g.beginPath(); g.moveTo(54, 14); g.lineTo(74, 14); g.lineTo(74, 34); g.quadraticCurveTo(94, 44, 92, 64); g.lineTo(92, 112); g.lineTo(36, 112); g.lineTo(36, 64); g.quadraticCurveTo(34, 44, 54, 34); g.closePath();
    finish(g, a);
    rr(g, 52, 8, 24, 12, 4); finish(g, '#e86c5a', 4);
    band(g, 38, 70, 52, 24, b); g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(38, 70, 52, 24);
    shine(g, 44, 48, 7, 54);
  },
  box(g, a, b) {
    rr(g, 28, 20, 72, 94, 6); finish(g, a);
    for (let i = 0; i < 4; i++) if (b === '#ffffff') band(g, 32 + i * 18, 22, 8, 90, b);
    rr(g, 38, 50, 52, 34, 8); finish(g, b === '#ffffff' ? '#ffe27a' : b, 3);
    shine(g, 34, 28, 6, 70);
  },
  carton(g, a, b) {
    g.beginPath(); g.moveTo(36, 40); g.lineTo(64, 16); g.lineTo(92, 40); g.lineTo(92, 114); g.lineTo(36, 114); g.closePath(); finish(g, a);
    g.beginPath(); g.moveTo(36, 40); g.lineTo(92, 40); g.stroke();
    band(g, 38, 66, 52, 22, b); g.lineWidth = 3; g.strokeRect(38, 66, 52, 22);
  },
  lolly(g, a, b) {
    rr(g, 61, 64, 6, 52, 3); finish(g, '#fffaf0', 3);
    g.beginPath(); g.arc(64, 46, 32, 0, Math.PI * 2); finish(g, a);
    g.strokeStyle = b; g.lineWidth = 7; g.beginPath(); g.arc(64, 46, 18, 0.4, 5.5); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(64, 46, 32, 0, Math.PI * 2); g.stroke();
  },
  bar(g, a, b) {
    rr(g, 22, 36, 84, 58, 6); finish(g, b);
    rr(g, 40, 36, 48, 58, 2); finish(g, a, 4);
    shine(g, 28, 42, 6, 40);
  },
  cup(g, a, b) {
    g.beginPath(); g.moveTo(32, 34); g.lineTo(96, 34); g.lineTo(88, 114); g.lineTo(40, 114); g.closePath(); finish(g, a);
    for (const [x, y] of [[52, 100], [64, 104], [76, 100], [58, 92], [70, 92]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fillStyle = b; g.fill(); }
    g.beginPath(); g.ellipse(64, 34, 34, 9, 0, 0, Math.PI * 2); finish(g, '#fffaf0', 4);
    rr(g, 72, 8, 6, 30, 3); finish(g, '#ff8fb1', 3);
  },
  wedge(g, a, b) {
    g.beginPath(); g.moveTo(18, 94); g.lineTo(110, 94); g.lineTo(110, 54); g.lineTo(18, 94); g.closePath(); finish(g, a);
    g.beginPath(); g.moveTo(18, 94); g.lineTo(110, 54); g.lineTo(80, 36); g.closePath(); finish(g, b);
    for (const [x, y, r] of [[80, 80, 6], [96, 70, 4], [60, 86, 4]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = '#e6a92c'; g.fill(); }
  },
  block(g, a, b) {
    rr(g, 18, 46, 92, 48, 8); finish(g, a);
    band(g, 20, 60, 88, 18, b); g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(20, 60, 88, 18);
    shine(g, 26, 50, 30, 6);
  },
  eggs(g, a, b) {
    rr(g, 14, 62, 100, 42, 8); finish(g, a);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(34 + i * 30, 56, 13, 17, 0, 0, Math.PI * 2); finish(g, b, 4); }
  },
  fruit(g, a, b) {
    g.beginPath(); g.arc(64, 70, 40, 0, Math.PI * 2); finish(g, a);
    rr(g, 61, 20, 6, 18, 3); finish(g, '#8a5a35', 3);
    g.beginPath(); g.ellipse(80, 28, 15, 8, -0.5, 0, Math.PI * 2); finish(g, b, 3);
    shine(g, 40, 50, 10, 24);
  },
  banana(g, a, b) {
    g.beginPath(); g.moveTo(20, 50); g.quadraticCurveTo(60, 120, 112, 60); g.quadraticCurveTo(64, 92, 26, 40); g.closePath(); finish(g, a);
    g.fillStyle = b; g.fillRect(18, 40, 10, 12);
  },
  carrot(g, a, b) {
    g.beginPath(); g.moveTo(40, 40); g.lineTo(88, 40); g.lineTo(66, 118); g.closePath(); finish(g, a);
    for (const dx of [-12, 0, 12]) { g.beginPath(); g.ellipse(64 + dx, 26, 6, 16, dx * 0.04, 0, Math.PI * 2); finish(g, b, 3); }
    g.strokeStyle = INK; g.lineWidth = 3; for (const y of [60, 78]) { g.beginPath(); g.moveTo(52, y); g.lineTo(62, y); g.stroke(); }
  },
  loaf(g, a, b) {
    g.beginPath(); g.moveTo(16, 96); g.lineTo(16, 60); g.quadraticCurveTo(16, 30, 64, 30); g.quadraticCurveTo(112, 30, 112, 60); g.lineTo(112, 96); g.closePath(); finish(g, a);
    g.strokeStyle = b; g.lineWidth = 6; for (const x of [44, 64, 84]) { g.beginPath(); g.moveTo(x - 8, 48); g.lineTo(x + 6, 40); g.stroke(); }
  },
  croissant(g, a, b) {
    g.beginPath(); g.moveTo(12, 84); g.quadraticCurveTo(64, 10, 116, 84); g.quadraticCurveTo(64, 60, 12, 84); g.closePath(); finish(g, a);
    g.strokeStyle = INK; g.lineWidth = 3; for (const x of [42, 64, 86]) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x + (x - 64) * 0.2, 70); g.stroke(); }
  },
  baguette(g, a, b) {
    rr(g, 10, 50, 108, 34, 17); finish(g, a);
    g.strokeStyle = b; g.lineWidth = 5; for (const x of [32, 56, 80, 100]) { g.beginPath(); g.moveTo(x - 6, 74); g.lineTo(x + 6, 58); g.stroke(); }
  },
  bagel(g, a, b) {
    g.beginPath(); g.arc(64, 66, 42, 0, Math.PI * 2); g.arc(64, 66, 14, 0, Math.PI * 2, true); finish(g, a);
    g.fillStyle = b; for (let i = 0; i < 9; i++) { const t = i * 0.7; g.fillRect(64 + Math.cos(t) * 28, 66 + Math.sin(t) * 28, 4, 3); }
  },
  tub(g, a, b) {
    g.beginPath(); g.moveTo(26, 48); g.lineTo(102, 48); g.lineTo(94, 110); g.lineTo(34, 110); g.closePath(); finish(g, a);
    rr(g, 22, 34, 84, 18, 6); finish(g, b, 4);
    g.beginPath(); g.arc(64, 30, 16, Math.PI, 0); finish(g, '#ffe0ea', 4);
  },
  pizzabox(g, a, b) {
    rr(g, 12, 46, 104, 52, 6); finish(g, b);
    g.beginPath(); g.arc(64, 72, 20, 0, Math.PI * 2); finish(g, a, 4);
    for (const [x, y] of [[58, 66], [70, 78], [72, 64]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fillStyle = '#b8322a'; g.fill(); }
  },
};

const prodCache = new Map();
// A 128×128 canvas with the product's package drawing.
export function productCanvas(id) {
  if (prodCache.has(id)) return prodCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const [shape, a, b] = PACK[id] || ['box', '#ddd', '#fff'];
  // soft ground shadow
  g.fillStyle = 'rgba(90,60,40,.16)'; g.beginPath(); g.ellipse(64, 118, 40, 7, 0, 0, Math.PI * 2); g.fill();
  (DRAW[shape] || DRAW.box)(g, a, b);
  prodCache.set(id, c);
  return c;
}
const urlCache = new Map();
export function productURL(id) {
  if (!urlCache.has(id)) urlCache.set(id, productCanvas(id).toDataURL());
  return urlCache.get(id);
}
export const pimg = (id, cls = 'pi') => `<img class="${cls}" src="${productURL(id)}" alt="" draggable="false">`;

// ---------------------------------------------------------------- UI icons (inline SVG, 64×64)
const S = (body) => `<svg viewBox="0 0 64 64" class="ic" aria-hidden="true"><g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
export const ICONS = {
  till: S(`<rect x="8" y="30" width="48" height="24" rx="5" fill="#ff9c8c"/><rect x="14" y="14" width="36" height="18" rx="4" fill="#fffaf0"/>
    <rect x="19" y="19" width="26" height="8" rx="2" fill="#9fe0c4"/><rect x="40" y="6" width="12" height="9" rx="2" fill="#ffd36b"/>
    <circle cx="20" cy="40" r="2.5" fill="${INK}" stroke="none"/><circle cx="30" cy="40" r="2.5" fill="${INK}" stroke="none"/><circle cx="40" cy="40" r="2.5" fill="${INK}" stroke="none"/><rect x="18" y="46" width="28" height="4" rx="2" fill="#ffe27a"/>`),
  truck: S(`<rect x="5" y="18" width="34" height="26" rx="4" fill="#ffd36b"/><path d="M39 26h11l8 9v9H39z" fill="#8fcfe8"/><rect x="44" y="29" width="7" height="6" rx="1" fill="#fffaf0"/>
    <circle cx="16" cy="47" r="6" fill="#fffaf0"/><circle cx="48" cy="47" r="6" fill="#fffaf0"/><rect x="12" y="24" width="10" height="9" rx="1" fill="#e9b07a"/><rect x="24" y="24" width="10" height="9" rx="1" fill="#e9b07a"/>`),
  staff: S(`<circle cx="22" cy="24" r="9" fill="#ffe3cc"/><path d="M13 22c0-8 18-9 18 0" fill="#7a4a2e"/><path d="M8 54c0-12 28-12 28 0z" fill="#8fcfe8"/>
    <circle cx="42" cy="22" r="9" fill="#ffe3cc"/><path d="M33 20c1-9 17-9 18 0" fill="#e98aa9"/><path d="M28 54c0-12 28-12 28 0z" fill="#ff9c8c"/>`),
  notebook: S(`<rect x="12" y="8" width="40" height="48" rx="5" fill="#b9a1f0"/><rect x="18" y="8" width="6" height="48" fill="#8b6ad8"/>
    <path d="M38 27c-3-4-9-1-6 4l6 5 6-5c3-5-3-8-6-4z" fill="#ff8fb1"/><rect x="30" y="42" width="16" height="3" rx="1.5" fill="#fffaf0" stroke="none"/>`),
  hammer: S(`<rect x="27" y="22" width="9" height="36" rx="4" fill="#e9b07a" transform="rotate(-35 31 40)"/><rect x="10" y="8" width="30" height="14" rx="4" fill="#9fb3c8" transform="rotate(-35 25 15)"/>
    <path d="M48 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe27a"/>`),
  missions: S(`<rect x="12" y="10" width="40" height="46" rx="6" fill="#fffaf0"/><rect x="23" y="5" width="18" height="10" rx="3" fill="#8fcfe8"/>
    <path d="M20 26l4 4 7-7M20 40l4 4 7-7" fill="none" stroke="#4caf7d"/><rect x="35" y="25" width="12" height="3" rx="1.5" fill="#d9c5a8" stroke="none"/><rect x="35" y="39" width="12" height="3" rx="1.5" fill="#d9c5a8" stroke="none"/>`),
  mail: S(`<rect x="7" y="15" width="50" height="36" rx="6" fill="#fffaf0"/><path d="M8 18l24 18 24-18" fill="none"/>
    <path d="M32 33c-3-4-9-1-6 4l6 5 6-5c3-5-3-8-6-4z" fill="#ff8fb1"/>`),
  coin: S(`<circle cx="32" cy="32" r="24" fill="#ffd36b"/><circle cx="32" cy="32" r="16" fill="#ffe89a"/><text x="32" y="40" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="22" fill="#b07a10" stroke="none">₱</text>`),
  star: S(`<path d="M32 6l7.5 16 17.5 2-13 12 3.5 17.5L32 45l-15.5 8.5L20 36 7 24l17.5-2z" fill="#ffd36b"/>`),
  clock: S(`<circle cx="32" cy="32" r="24" fill="#fffaf0"/><path d="M32 18v14l9 6" fill="none"/><circle cx="32" cy="32" r="2.5" fill="${INK}"/>`),
  people: S(`<circle cx="32" cy="22" r="10" fill="#ffe3cc"/><path d="M22 20c0-10 20-10 20 0" fill="#e7894f"/><path d="M14 56c0-16 36-16 36 0z" fill="#9fe0c4"/>`),
  pause: S(`<rect x="18" y="14" width="10" height="36" rx="4" fill="#fffaf0"/><rect x="36" y="14" width="10" height="36" rx="4" fill="#fffaf0"/>`),
  sun: S(`<circle cx="32" cy="32" r="12" fill="#ffd36b"/><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6" fill="none"/>`),
  moon: S(`<path d="M40 8a24 24 0 1 0 16 36A20 20 0 0 1 40 8z" fill="#ffe27a"/><circle cx="46" cy="16" r="2" fill="#fffaf0"/>`),
  box: S(`<path d="M8 22l24-10 24 10v24L32 56 8 46z" fill="#e9b07a"/><path d="M8 22l24 10 24-10M32 32v24" fill="none"/><path d="M20 17l24 10" fill="none" stroke="#fffaf0" stroke-width="4"/>`),
};
export const icon = (name) => ICONS[name] || '';
