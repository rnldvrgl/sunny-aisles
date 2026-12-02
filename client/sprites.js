// Hand-drawn 2D sprites (canvas): cozy anime chibi characters, the shop cat and props.
// Characters have front / side / back views, a 3-frame walk, and facial expressions.

const INK = '#5a3d2e';
export const SKIN = ['#ffe3cc', '#f8d2b0', '#eec19a', '#d9a47c', '#b98361', '#ffe9d6'];
export const HAIR_COLORS = ['#5b3a29', '#2d2a3a', '#f2c46d', '#e98aa9', '#b79be0', '#8fcfb5', '#e7894f', '#8a5a44', '#f4e3c1'];
export const EYE_COLORS = ['#7a4a2a', '#3570b8', '#3b8f62', '#8b5cc7', '#c85a5a', '#d08a2a'];
export const CW = 128, CH = 192;   // character canvas size

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
};
function blob(g, fill, lw = 3.5) { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };

// Ribbon / hair-tie colour: the apron, the cap, or a soft pink.
const accent = (L) => L.apron || L.cap || '#ff8fab';

// ---------------------------------------------------------------- face
function drawFace(g, L, view, face) {
  const eye = L.eye;
  const eyes = view === 'side' ? [[80, 86]] : [[49, 86], [79, 86]];
  // blush
  g.fillStyle = 'rgba(255,128,150,.55)';
  for (const [x] of eyes) { ell(g, view === 'side' ? x + 4 : x + (x < 64 ? -8 : 8), 101, 7, 4); g.fill(); }
  if (face === 'happy' || face === 'blink') {
    g.strokeStyle = INK; g.lineWidth = 3.5; g.lineCap = 'round';
    for (const [x, y] of eyes) {
      g.beginPath();
      if (face === 'happy') { g.moveTo(x - 7, y + 3); g.quadraticCurveTo(x, y - 7, x + 7, y + 3); }
      else { g.moveTo(x - 7, y + 1); g.quadraticCurveTo(x, y + 5, x + 7, y + 1); }
      g.stroke();
    }
  } else {
    for (const [x, y] of eyes) {
      const w = view === 'side' ? 6 : 8;
      ell(g, x, y, w, 11); g.fillStyle = '#2a1d18'; g.fill();
      const grd = g.createLinearGradient(0, y - 8, 0, y + 10);
      grd.addColorStop(0, shade(eye, 0.55)); grd.addColorStop(1, eye);
      ell(g, x, y + 2, w - 2.2, 8); g.fillStyle = grd; g.fill();
      g.fillStyle = '#fff'; ell(g, x - 2, y - 4, 2.8, 3.4); g.fill(); ell(g, x + 2.5, y + 5, 1.4, 1.4); g.fill();
      g.strokeStyle = '#2a1d18'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - w - 1, y - 9); g.quadraticCurveTo(x, y - 15, x + w + 1, y - 9); g.stroke();
      const out = view === 'side' ? 1 : x < 64 ? -1 : 1;
      if (L.body !== 'boy') {          // little lash flicks at the outer corner
        g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(x + out * (w - 1), y - 10); g.lineTo(x + out * (w + 5), y - 14); g.stroke();
        g.beginPath(); g.moveTo(x + out * (w + 1), y - 7); g.lineTo(x + out * (w + 6), y - 9); g.stroke();
      } else {                          // soft, slightly thicker brows
        g.strokeStyle = shade(L.hairColor || '#5b3a29', 0.7); g.lineWidth = 3.4;
        g.beginPath(); g.moveTo(x - 7, y - 20); g.quadraticCurveTo(x, y - 23, x + 7, y - 20); g.stroke();
      }
    }
    if (face === 'sad') {
      g.strokeStyle = INK; g.lineWidth = 2.5;
      for (const [x, y] of eyes) { g.beginPath(); g.moveTo(x - 7, y - 18 + (x < 64 ? 0 : 3)); g.lineTo(x + 7, y - 18 + (x < 64 ? 3 : 0)); g.stroke(); }
    }
  }
  // mouth
  const mx = view === 'side' ? 88 : 64;
  g.strokeStyle = '#7a3b32'; g.lineWidth = 2.6; g.lineCap = 'round';
  g.beginPath();
  if (face === 'happy') { g.moveTo(mx - 5, 104); g.quadraticCurveTo(mx, 112, mx + 5, 104); g.closePath(); g.fillStyle = '#e8616e'; g.fill(); g.stroke(); }
  else if (face === 'sad') { g.moveTo(mx - 4, 108); g.quadraticCurveTo(mx, 103, mx + 4, 108); g.stroke(); }
  else { g.moveTo(mx - 4, 104); g.quadraticCurveTo(mx - 2, 107, mx, 105); g.quadraticCurveTo(mx + 2, 107, mx + 4, 104); g.stroke(); }
}

// ---------------------------------------------------------------- hair
function hairBack(g, L, view) {
  const c = L.hairColor, s = L.hair % 8;
  // long hair / tails hang behind the body
  if (s === 5) { rr(g, view === 'side' ? 34 : 30, 70, view === 'side' ? 48 : 68, 74, 26); blob(g, c); }
  if (s === 0) { rr(g, 26, 66, 76, 46, 22); blob(g, c); }
  if (s === 1 && view !== 'side') for (const x of [18, 110]) { ell(g, x, 104, 11, 26, x < 64 ? 0.15 : -0.15); blob(g, c); }
  if (s === 1 && view === 'side') { ell(g, 40, 104, 11, 26, 0.2); blob(g, c); }
  if (s === 3 && view !== 'front') { ell(g, view === 'side' ? 28 : 64, 100, 12, 24, view === 'side' ? 0.4 : 0); blob(g, c); }
}
function hairFront(g, L, view) {
  const c = L.hairColor, s = L.hair % 8;
  // cap of hair over the skull
  g.beginPath();
  if (view === 'back') { g.arc(64, 74, 41, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(104, 96); g.quadraticCurveTo(64, 112, 24, 96); g.closePath(); }
  else if (view === 'side') { g.arc(64, 74, 41, Math.PI * 0.9, Math.PI * 1.95); g.quadraticCurveTo(100, 70, 92, 62); g.quadraticCurveTo(70, 68, 60, 64); g.quadraticCurveTo(44, 84, 30, 98); g.closePath(); }
  else { g.arc(64, 74, 41, Math.PI * 0.98, Math.PI * 2.02); g.lineTo(104, 80); for (let i = 0; i <= 6; i++) { const x = 104 - i * 13.3; g.quadraticCurveTo(x - 4, 60, x - 13.3, 76 - (i % 2) * 6); } g.closePath(); }
  const grd = g.createLinearGradient(0, 30, 0, 100); grd.addColorStop(0, shade(c, 1.12)); grd.addColorStop(1, shade(c, 0.85));
  blob(g, grd);
  // shine
  if (view !== 'back') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 74, 32, Math.PI * 1.2, Math.PI * 1.45); g.stroke(); }
  if (s === 0 && view === 'front') for (const x of [26, 102]) { ell(g, x, 92, 9, 20); blob(g, c); }
  if (s === 1) { for (const x of (view === 'side' ? [46] : [26, 102])) { ell(g, x, 48, 9, 8); blob(g, accent(L)); } }
  if (s === 2) { ell(g, 64, 28, 16, 14); blob(g, c); }
  if (s === 4) for (let i = 0; i < 5; i++) { g.beginPath(); const x = 34 + i * 15; g.moveTo(x - 9, 44); g.lineTo(x, 22 + (i % 2) * 6); g.lineTo(x + 9, 44); g.closePath(); blob(g, c, 3); }
  if (s === 3 && view === 'front') { ell(g, 98, 52, 7, 6); blob(g, accent(L)); }
  if (s === 6 && view !== 'back') for (const x of (view === 'side' ? [34] : [28, 100])) { ell(g, x, 82, 7, 13, x < 64 ? 0.2 : -0.2); blob(g, c, 3); }
  if (s === 7) {
    for (const [x, y, a] of [[40, 34, -0.7], [58, 26, -0.1], [78, 30, 0.5], [94, 44, 0.9]]) {
      g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-9, 8); g.quadraticCurveTo(0, -18, 9, 8); g.closePath(); blob(g, c, 3); g.restore();
    }
    if (view !== 'back') for (const x of (view === 'side' ? [36] : [27, 101])) { g.beginPath(); g.moveTo(x - 6, 74); g.lineTo(x, 100); g.lineTo(x + 6, 74); g.closePath(); blob(g, c, 3); }
  }
}
function accessory(g, L, view) {
  if (L.cap) {
    g.beginPath(); g.arc(64, 66, 43, Math.PI, Math.PI * 2); g.closePath(); blob(g, L.cap);
    if (view === 'front') { ell(g, 64, 66, 40, 7); blob(g, shade(L.cap, 0.85)); }
    if (view === 'side') { ell(g, 98, 66, 22, 6, 0.1); blob(g, shade(L.cap, 0.85)); }
    ell(g, 64, 26, 5, 4); blob(g, shade(L.cap, 0.8), 2.5);
  }
  if (view === 'back') return;
  if (L.acc === 'clip') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4 : 9; g.lineTo((view === 'side' ? 70 : 88) + Math.cos(a) * r, 52 + Math.sin(a) * r); } g.closePath(); blob(g, '#ffd166', 2.5); }
  if (L.acc === 'bow') { const x = view === 'side' ? 58 : 82; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + d * 16, 30); g.lineTo(x + d * 16, 50); g.closePath(); blob(g, accent(L), 2.5); } ell(g, x, 40, 5, 5); blob(g, shade(accent(L), 0.85), 2.5); }
  if (L.acc === 'glasses') {
    g.strokeStyle = INK; g.lineWidth = 2.6;
    const eyes = view === 'side' ? [80] : [49, 79];
    for (const x of eyes) { ell(g, x, 87, 11, 10); g.stroke(); }
    if (view !== 'side') { g.beginPath(); g.moveTo(60, 86); g.lineTo(68, 86); g.stroke(); }
  }
}

// ---------------------------------------------------------------- body
const PANTS = ['#6f8fb8', '#7d9b76', '#8a6f5c', '#5f6f8f'];
function drawBody(g, L, view, frame, carry, basket) {
  const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  const boy = L.body === 'boy';
  const pants = L.pants || PANTS[(L.hairColor || '').length % PANTS.length];
  // legs
  for (const [i, x] of [[0, 52], [1, 76]]) {
    const lift = view === 'side' ? 0 : (i === 0 ? step : -step) * 4;
    const sx = view === 'side' ? (i === 0 ? step : -step) * 7 : 0;
    const lx = x - 7 + sx - (view === 'side' ? (i ? 10 : -2) : 0);
    rr(g, lx, 150 - Math.max(0, lift), 14, 30, 6); blob(g, boy ? L.skin : '#fbf1e1', 3);
    if (boy) { rr(g, lx - 1, 170 - Math.max(0, lift), 16, 8, 3); blob(g, '#fffaf0', 2.5); }
    ell(g, x + sx - (view === 'side' ? (i ? 10 : -2) - 3 : 0), 182 - Math.max(0, lift), 10, 6); blob(g, boy ? '#5a6b8a' : '#7a4f3a', 3);
  }
  if (boy) {
    // shorts, then a boxy shirt with a collar
    rr(g, 38, 140, 52, 20, 7); blob(g, pants);
    g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(64, 146); g.lineTo(64, 158); g.stroke();
    rr(g, 38, 110, 52, 40, 14); blob(g, L.shirt);
    if (view === 'front') { g.beginPath(); g.moveTo(54, 112); g.lineTo(64, 124); g.lineTo(74, 112); g.closePath(); blob(g, shade(L.shirt, 0.9), 2.5); }
  } else {
    // a soft bell-shaped dress with a scalloped hem
    g.beginPath(); g.moveTo(40, 118); g.quadraticCurveTo(64, 102, 88, 118); g.lineTo(94, 158); g.quadraticCurveTo(64, 166, 34, 158); g.closePath(); blob(g, L.shirt);
    g.strokeStyle = shade(L.shirt, 0.8); g.lineWidth = 2.5; g.beginPath();
    for (let i = 0; i < 6; i++) { const x = 38 + i * 9.3; g.moveTo(x, 156 + (i === 0 || i === 5 ? -1 : 2)); g.quadraticCurveTo(x + 4.6, 161, x + 9.3, 156 + (i === 4 || i === 5 ? -1 : 2)); }
    g.stroke();
  }
  // apron
  if (L.apron && view !== 'back') {
    g.beginPath(); g.moveTo(view === 'side' ? 58 : 44, 128); g.lineTo(view === 'side' ? 92 : 84, 128); g.lineTo(view === 'side' ? 94 : 88, 160); g.quadraticCurveTo(view === 'side' ? 76 : 64, 166, view === 'side' ? 58 : 40, 160); g.closePath(); blob(g, L.apron, 3);
    if (view === 'front') { rr(g, 52, 112, 24, 18, 4); blob(g, L.apron, 3); rr(g, 66, 138, 12, 9, 3); blob(g, '#fffaf0', 2.5); }
  }
  if (L.apron && view === 'back') { g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = L.apron; ell(g, 58, 132, 7, 5); g.fill(); g.stroke(); ell(g, 70, 132, 7, 5); g.fill(); g.stroke(); }
  // arms
  const arm = (x, sw, skinOnly) => { g.save(); g.translate(x, 118); g.rotate(sw); rr(g, -7, 0, 14, 30, 7); blob(g, L.shirt, 3); ell(g, 0, 32, 7, 7); blob(g, L.skin, 3); g.restore(); };
  if (carry) {
    rr(g, 38, 116, 52, 34, 4); blob(g, '#d9a86c');
    g.fillStyle = '#f2d39f'; g.fillRect(60, 117, 8, 32);
    for (const x of [40, 88]) { ell(g, x, 134, 7, 7); blob(g, L.skin, 3); }
  } else if (view === 'side') arm(70, step * 0.5);
  else { arm(36, 0.15 - step * 0.3); arm(92, -0.15 + step * 0.3); }
  if (basket && !carry) {
    const bx = view === 'side' ? 82 : 98;
    rr(g, bx - 14, 140, 28, 18, 4); blob(g, '#e86c6c', 3);
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(bx, 140, 11, Math.PI, 0); g.stroke();
  }
}

// One character frame. view: 'front' | 'side' | 'back' (side faces right; mirror for left).
export function drawChibi(g, L, view = 'front', frame = 0, face = 'normal', carry = false, basket = false) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  const bob = frame ? -2 : 0;
  g.save(); g.translate(0, bob);
  hairBack(g, L, view);
  drawBody(g, L, view, frame, carry, basket);
  // head
  ell(g, view === 'side' ? 66 : 64, 82, 40, 37); blob(g, L.skin);
  if (view !== 'back') {
    for (const x of view === 'side' ? [48] : [24, 104]) { ell(g, x, 88, 6, 8); blob(g, L.skin, 3); }
    drawFace(g, L, view, face);
  }
  hairFront(g, L, view);
  accessory(g, L, view);
  g.restore();
}

// ---------------------------------------------------------------- the cat
export function drawCat(g, pose) {   // 'sit' | 'walk' | 'nap'  (96×96, faces right in 'walk')
  g.lineJoin = 'round'; g.lineCap = 'round';
  const fur = '#f2a65a', dark = '#d9843a';
  if (pose === 'nap') {
    ell(g, 48, 72, 30, 16); blob(g, fur);
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 76); g.quadraticCurveTo(40, 96, 74, 80); g.stroke();
    ell(g, 30, 68, 15, 13); blob(g, fur);
    for (const x of [22, 36]) { g.beginPath(); g.moveTo(x - 5, 60); g.lineTo(x, 50); g.lineTo(x + 5, 60); g.closePath(); blob(g, dark, 3); }
    g.strokeStyle = INK; g.lineWidth = 2.5; for (const x of [25, 34]) { g.beginPath(); g.moveTo(x - 3, 68); g.quadraticCurveTo(x, 71, x + 3, 68); g.stroke(); }
    g.fillStyle = INK; g.font = '700 14px Fredoka, sans-serif'; g.fillText('z', 52, 50); g.fillText('z', 62, 40);
    return;
  }
  if (pose === 'walk') {
    for (const x of [30, 40, 60, 70]) { rr(g, x - 4, 66, 8, 20, 4); blob(g, fur, 3); }
    ell(g, 50, 62, 26, 15); blob(g, fur);
    g.strokeStyle = dark; g.lineWidth = 7; g.beginPath(); g.moveTo(26, 60); g.quadraticCurveTo(10, 50, 16, 34); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    ell(g, 74, 48, 15, 13); blob(g, fur);
    for (const x of [68, 82]) { g.beginPath(); g.moveTo(x - 5, 40); g.lineTo(x, 28); g.lineTo(x + 5, 40); g.closePath(); blob(g, dark, 3); }
    g.fillStyle = INK; ell(g, 80, 48, 2.5, 3.5); g.fill();
    return;
  }
  // sitting, facing you
  g.strokeStyle = dark; g.lineWidth = 7; g.beginPath(); g.moveTo(66, 82); g.quadraticCurveTo(86, 80, 80, 60); g.stroke();
  ell(g, 48, 70, 22, 18); blob(g, fur);
  ell(g, 48, 44, 19, 16); blob(g, fur);
  for (const x of [36, 60]) { g.beginPath(); g.moveTo(x - 6, 36); g.lineTo(x, 22); g.lineTo(x + 6, 36); g.closePath(); blob(g, dark, 3); }
  g.fillStyle = INK; for (const x of [41, 55]) { ell(g, x, 45, 2.5, 4); g.fill(); }
  g.fillStyle = '#ff9aa8'; ell(g, 48, 51, 2.5, 2); g.fill();
  g.fillStyle = 'rgba(255,128,150,.5)'; ell(g, 35, 51, 4, 2.5); g.fill(); ell(g, 61, 51, 4, 2.5); g.fill();
  for (const x of [40, 56]) { ell(g, x, 86, 6, 4); blob(g, fur, 3); }
}

// ---------------------------------------------------------------- props (96×128, base at the bottom)
export const PROPS = {
  plant(g) {
    for (const [x, y, r, a] of [[48, 48, 22, 0], [30, 58, 16, -0.6], [66, 58, 16, 0.6], [40, 34, 14, -0.3], [58, 34, 14, 0.3]]) { ell(g, x, y, r * 0.55, r, a); blob(g, '#7cc47a', 3); }
    g.beginPath(); g.moveTo(26, 80); g.lineTo(70, 80); g.lineTo(64, 120); g.lineTo(32, 120); g.closePath(); blob(g, '#d9825b');
    rr(g, 22, 74, 52, 12, 4); blob(g, '#e8956c', 3);
  },
  flowers(g) {
    for (const [x, y, c] of [[34, 50, '#ff8fab'], [50, 40, '#ffd166'], [64, 52, '#b39cd0'], [44, 62, '#fffaf0'], [58, 66, '#ff7a7a']]) {
      g.strokeStyle = '#6aa85a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(48, 90); g.stroke();
      for (let i = 0; i < 5; i++) { const a = i * 1.256; ell(g, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5, 5); blob(g, c, 2); }
      ell(g, x, y, 3.5, 3.5); blob(g, '#ffd166', 1.5);
    }
    rr(g, 28, 86, 40, 36, 8); blob(g, '#7ec4cf');
  },
  gumball(g) {
    rr(g, 34, 84, 28, 38, 6); blob(g, '#e35d6a');
    ell(g, 48, 54, 28, 28); blob(g, 'rgba(230,248,255,.85)');
    ['#ff8fab', '#ffd166', '#7ec4cf', '#95d5b2', '#b39cd0', '#ff7a7a', '#fff'].forEach((c, i) => { ell(g, 34 + (i * 11) % 28, 48 + Math.floor(i / 3) * 10, 5, 5); blob(g, c, 1.5); });
    rr(g, 42, 22, 12, 8, 3); blob(g, '#e35d6a', 3);
    rr(g, 42, 96, 12, 10, 3); blob(g, '#c0c4cc', 2.5);
  },
  tree(g) {
    rr(g, 42, 80, 12, 46, 4); blob(g, '#9a6a4a');
    for (const [x, y, r] of [[48, 44, 30], [26, 60, 20], [70, 60, 20], [48, 22, 20]]) { ell(g, x, y, r, r * 0.92); blob(g, '#7cc47a'); }
    g.fillStyle = 'rgba(255,255,255,.35)'; ell(g, 38, 32, 8, 5, -0.5); g.fill();
    for (const [x, y] of [[36, 50], [60, 40], [56, 62]]) { ell(g, x, y, 3.5, 3.5); blob(g, '#ff8fab', 1.5); }
  },
  planterFlowers(g) {   // a row of flowers for window boxes (wide)
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 16, c = ['#ff8fab', '#ffd166', '#fffaf0', '#b39cd0', '#ff7a7a', '#ffd166'][i];
      ell(g, x, 100, 8, 12); blob(g, '#7cc47a', 2);
      for (let k = 0; k < 5; k++) { const a = k * 1.256; ell(g, x + Math.cos(a) * 5, 84 + Math.sin(a) * 5, 4, 4); blob(g, c, 1.5); }
    }
  },
};

// litter on the floor: a crumpled paper ball, drawn flat (96×128, base at the bottom)
PROPS.litter = (g) => {
  g.lineJoin = 'round';
  g.beginPath(); g.moveTo(30, 118); g.lineTo(26, 100); g.lineTo(40, 90); g.lineTo(58, 92); g.lineTo(70, 104); g.lineTo(64, 120); g.closePath(); blob(g, '#fbf6ea', 3);
  g.strokeStyle = 'rgba(90,61,46,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(38, 100); g.lineTo(50, 108); g.lineTo(58, 100); g.moveTo(44, 114); g.lineTo(54, 110); g.stroke();
};

// ---------------------------------------------------------------- outdoor & shop art
// Each entry: [width, height, draw]. Drawn facing right where it matters.
export const ART = {
  truck: [320, 200, (g) => {
    g.lineJoin = 'round'; g.lineCap = 'round';
    // cargo box
    rr(g, 14, 30, 196, 124, 16); blob(g, '#fffaf0', 4);
    rr(g, 14, 118, 196, 36, 10); blob(g, '#7ec4cf', 4);
    // logo on the side: a sun and "FRESH DELIVERY"
    ell(g, 60, 72, 22, 22); blob(g, '#ffd166', 3.5);
    g.strokeStyle = '#f4a63a'; g.lineWidth = 3.5;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(60 + Math.cos(a) * 28, 72 + Math.sin(a) * 28); g.lineTo(60 + Math.cos(a) * 34, 72 + Math.sin(a) * 34); g.stroke(); }
    g.fillStyle = '#e8775a'; g.font = '700 22px Fredoka, sans-serif'; g.textBaseline = 'middle';
    g.fillText('FRESH', 98, 62); g.fillStyle = '#5a9e8a'; g.fillText('DELIVERY', 98, 88);
    // cab
    g.beginPath(); g.moveTo(206, 58); g.lineTo(262, 58); g.quadraticCurveTo(282, 60, 292, 100); g.lineTo(302, 112); g.lineTo(302, 154); g.lineTo(206, 154); g.closePath(); blob(g, '#e8775a', 4);
    g.beginPath(); g.moveTo(222, 70); g.lineTo(258, 70); g.quadraticCurveTo(272, 74, 280, 104); g.lineTo(222, 104); g.closePath(); blob(g, '#cdeefc', 3.5);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(234, 96); g.lineTo(248, 76); g.stroke();
    rr(g, 228, 116, 18, 6, 3); blob(g, '#fffaf0', 2.5);
    ell(g, 298, 132, 6, 8); blob(g, '#ffe27a', 3);
    rr(g, 196, 150, 110, 10, 5); blob(g, '#c9b8a6', 3);
    // wheels
    for (const x of [70, 250]) { ell(g, x, 160, 24, 24); blob(g, '#4a3b42', 4); ell(g, x, 160, 10, 10); blob(g, '#d8d2c8', 3); }
  }],
  cloud: [200, 100, (g) => {
    g.beginPath();
    for (const [x, y, r] of [[50, 66, 30], [88, 46, 38], [134, 54, 32], [162, 70, 24]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); }
    g.fillStyle = '#ffffff'; g.fill();
    g.fillStyle = 'rgba(200,215,235,.6)'; rr(g, 26, 72, 156, 22, 11); g.fill();
  }],
  sun: [128, 128, (g) => {
    g.fillStyle = 'rgba(255,220,120,.35)'; ell(g, 64, 64, 60, 60); g.fill();
    ell(g, 64, 64, 34, 34); blob(g, '#ffd166', 4);
    g.fillStyle = 'rgba(255,128,150,.5)'; ell(g, 50, 72, 6, 4); g.fill(); ell(g, 78, 72, 6, 4); g.fill();
    g.strokeStyle = INK; g.lineWidth = 3; g.lineCap = 'round';
    for (const x of [54, 74]) { g.beginPath(); g.moveTo(x - 5, 64); g.quadraticCurveTo(x, 58, x + 5, 64); g.stroke(); }
    g.beginPath(); g.moveTo(58, 76); g.quadraticCurveTo(64, 82, 70, 76); g.stroke();
  }],
  bag: [96, 112, (g) => {      // paper shopping bag, open at the top
    g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(48, 36, 18, Math.PI, 0); g.stroke();
    g.beginPath(); g.moveTo(14, 34); g.lineTo(82, 34); g.lineTo(88, 108); g.lineTo(8, 108); g.closePath(); blob(g, '#e8c49a', 4);
    g.fillStyle = '#d9ad7c'; g.beginPath(); g.moveTo(14, 34); g.lineTo(82, 34); g.lineTo(80, 46); g.lineTo(16, 46); g.closePath(); g.fill();
    ell(g, 48, 74, 13, 13); blob(g, '#ffd166', 3);
    g.fillStyle = INK; g.font = '700 13px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('thank you!', 48, 100);
  }],
  carton: [96, 84, (g) => {    // cardboard delivery box
    g.lineJoin = 'round';
    g.beginPath(); g.moveTo(8, 22); g.lineTo(48, 6); g.lineTo(88, 22); g.lineTo(48, 38); g.closePath(); blob(g, '#efc98f', 3.5);
    g.beginPath(); g.moveTo(8, 22); g.lineTo(48, 38); g.lineTo(48, 80); g.lineTo(8, 64); g.closePath(); blob(g, '#d9a86c', 3.5);
    g.beginPath(); g.moveTo(88, 22); g.lineTo(48, 38); g.lineTo(48, 80); g.lineTo(88, 64); g.closePath(); blob(g, '#c8935a', 3.5);
    g.strokeStyle = '#f6dfb4'; g.lineWidth = 6; g.beginPath(); g.moveTo(28, 14); g.lineTo(68, 30); g.stroke();
  }],
};
