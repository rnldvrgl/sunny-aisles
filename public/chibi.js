// Chibi characters in the M1 style: thick warm-ink outlines, flat colour, one lavender-tinted shadow
// crescent per part (light from the top left) and a small highlight. Drawn on canvas, then baked into one
// sprite sheet per look: 3 rows (front, side facing right, back) × every animation frame.
// Left-facing frames are the side row mirrored with UVs, so they cost nothing.
//
// Look fields are the same as the game's lookSpec(): skin, hair (0–5), hairColor, eye, shirt, apron, acc, cap.

export const CW = 128, CH = 192;          // one frame, in canvas pixels
export const INK = '#3a2418';
const LW = 5;                             // main outline width; small parts use less
const SHADE_TINT = '#5a4790';             // lavender: shadows lean purple, never grey
const BIG = 1000;

// Animation table: pose -> frame count. Order is the column order in the sheet.
export const POSES = { idle: 2, blink: 1, walk: 4, carry: 4, scan: 2, mop: 2, wave: 2 };
export const DIRS = ['front', 'side', 'back'];
export const FPS = { idle: 1.6, blink: 1, walk: 8, carry: 7, scan: 3, mop: 3, wave: 4 };

// ---------------------------------------------------------------- colour helpers
function rgbOf(c) {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  return c.match(/[\d.]+/g).slice(0, 3).map(Number);
}
export function mix(a, b, t) {
  const A = rgbOf(a), B = rgbOf(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const shadeOf = (c) => mix(mix(c, SHADE_TINT, 0.3), '#000000', 0.08);
export const lightOf = (c) => mix(c, '#ffffff', 0.45);

// ---------------------------------------------------------------- path builders (return closures)
const E = (g, x, y, rx, ry, rot = 0) => () => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
const R = (g, x, y, w, h, r) => () => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const P = (g, fn) => () => { g.beginPath(); fn(); g.closePath(); };

// One cel-shaded part: flat fill, a shadow crescent on the lower right, optional highlight, ink outline.
function part(g, path, color, o = {}) {
  const { sx = -5, sy = -6, lw = LW, shade = true, hi = null } = o;
  path(); g.fillStyle = color; g.fill();
  if (shade) {
    g.save(); path(); g.clip();
    g.fillStyle = shadeOf(color); g.fillRect(-BIG, -BIG, 2 * BIG, 2 * BIG);
    g.translate(sx, sy); path(); g.fillStyle = color; g.fill();
    g.restore();
  }
  if (hi) { g.save(); path(); g.clip(); hi(); g.fillStyle = lightOf(color); g.fill(); g.restore(); }
  path(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
}
const accent = (L) => L.apron || L.cap || '#ff8fab';

// ---------------------------------------------------------------- pieces
function arm(g, L, px, py, ang, o = {}) {
  const { len = 27, far = false, open = false } = o;
  const sleeve = far ? shadeOf(L.shirt) : L.shirt, skin = far ? shadeOf(L.skin) : L.skin;
  g.save(); g.translate(px, py); g.rotate(ang);
  part(g, R(g, -7.5, -5, 15, len + 2, 7.5), sleeve, { sx: -3, sy: -3, lw: 4.5 });
  part(g, E(g, 0, len, open ? 9 : 7.5, open ? 8.5 : 7.5), skin, { sx: -2, sy: -2, lw: 4.5 });
  g.restore();
}
function leg(g, x, y, lift, dx = 0, far = false) {
  const pants = far ? '#c7b8a8' : '#f4ead8', shoe = far ? shadeOf('#8a5a3c') : '#8a5a3c';
  part(g, R(g, x - 8 + dx, y - lift, 16, 26, 6), pants, { sx: -3, sy: -3, lw: 4.5 });
  part(g, E(g, x + dx + 1, y + 26 - lift, 11, 7), shoe, { sx: -2, sy: -3, lw: 4.5 });
}
function box(g, x, y, w, h) {
  part(g, R(g, x, y, w, h, 4), '#e0a96a', { sx: -4, sy: -4 });
  g.fillStyle = '#f5d6a0'; g.fillRect(x + w / 2 - 5, y + 3, 10, h - 6);
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 6, y + 10); g.lineTo(x + w - 6, y + 10); g.stroke();
}
function scanner(g, x, y, beam) {
  part(g, R(g, x - 6, y - 7, 22, 12, 4), '#5d6b8a', { sx: -2, sy: -2, lw: 4 });
  part(g, R(g, x - 4, y + 2, 9, 14, 3), '#5d6b8a', { sx: -2, sy: -2, lw: 4 });
  if (beam) { g.strokeStyle = '#ff4d5e'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 18, y - 1); g.lineTo(x + 40, y + 16); g.stroke(); }
}
function mop(g, topX, topY, footX) {
  g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(topX, topY); g.lineTo(footX, 176); g.stroke();
  g.strokeStyle = '#c98b55'; g.lineWidth = 4; g.stroke();
  part(g, R(g, footX - 18, 172, 36, 14, 6), '#8fd0e6', { sx: -3, sy: -3, lw: 4.5 });
}

// ---------------------------------------------------------------- face
function eyeAt(g, L, x, y, w, blink) {
  if (blink) {
    g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - w, y + 1); g.quadraticCurveTo(x, y + 6, x + w, y + 1); g.stroke();
    return;
  }
  E(g, x, y, w, 11)(); g.fillStyle = INK; g.fill();
  g.save(); E(g, x, y, w, 11)(); g.clip();
  E(g, x, y + 5, w - 2, 9)(); g.fillStyle = L.eye; g.fill();
  E(g, x, y + 8, w - 3, 5)(); g.fillStyle = lightOf(L.eye); g.fill();
  g.restore();
  g.fillStyle = '#fff'; E(g, x - w * 0.3, y - 4, 3.2, 3.8)(); g.fill(); E(g, x + w * 0.35, y + 4, 1.6, 1.6)(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - w - 2, y - 8); g.quadraticCurveTo(x, y - 15, x + w + 2, y - 8); g.stroke();
}
function face(g, L, dir, blink, happy) {
  const side = dir === 'side';
  const eyes = side ? [94] : [46, 82], ey = 94;
  g.fillStyle = 'rgba(255,120,140,.5)';
  for (const x of side ? [100] : [36, 92]) { E(g, x, 108, 7, 4)(); g.fill(); }
  for (const x of eyes) eyeAt(g, L, x, ey, side ? 6 : 8, blink);
  const mx = side ? 104 : 64, my = 111;
  g.strokeStyle = INK; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
  if (happy) { g.moveTo(mx - 5, my - 1); g.quadraticCurveTo(mx, my + 7, mx + 5, my - 1); g.closePath(); g.fillStyle = '#e8616e'; g.fill(); g.stroke(); }
  else { g.moveTo(mx - 3, my); g.quadraticCurveTo(mx, my + 3, mx + 3, my); g.stroke(); }
}

// ---------------------------------------------------------------- hair
const hairHi = (g, dir) => () => { g.beginPath(); g.ellipse(dir === 'side' ? 58 : 48, 52, 20, 7, -0.35, 0, Math.PI * 2); };
function hairBehind(g, L, dir) {
  const c = L.hairColor, s = L.hair % 6, dark = shadeOf(c);
  if (s === 5) part(g, R(g, dir === 'side' ? 22 : 24, 66, dir === 'side' ? 60 : 80, 80, 26), dir === 'back' ? c : dark);
  if (s === 0 && dir !== 'front') part(g, R(g, 22, 70, dir === 'side' ? 64 : 84, 48, 22), c);
  if (s === 1) {
    const xs = dir === 'side' ? [34] : [14, 114];
    for (const x of xs) part(g, E(g, x, 104, 12, 28, x < 64 ? 0.18 : -0.18), c);
  }
  if (s === 3 && dir !== 'front') part(g, E(g, dir === 'side' ? 28 : 64, 104, 13, 26, dir === 'side' ? 0.4 : 0), c);
  if (s === 3 && dir === 'front') part(g, E(g, 114, 100, 11, 24, -0.25), c);
  if (s === 2) part(g, E(g, dir === 'side' ? 52 : 64, 36, 17, 15), c);
  if (s === 4) for (let i = 0; i < 5; i++) {
    const x = 30 + i * 17;
    part(g, P(g, () => { g.moveTo(x - 11, 52); g.lineTo(x + (i - 2) * 3, 24 + (i % 2) * 7); g.lineTo(x + 11, 52); }), c, { lw: 4.5, sx: -3, sy: -3 });
  }
}
function hairCap(g, L, dir) {
  const c = L.hairColor, s = L.hair % 6;
  if (dir === 'back') {
    part(g, P(g, () => { g.moveTo(16, 98); g.bezierCurveTo(8, 26, 120, 26, 112, 98); g.quadraticCurveTo(64, s === 0 || s === 5 ? 128 : 116, 16, 98); }), c, { hi: hairHi(g, 'front') });
  } else if (dir === 'side') {
    part(g, P(g, () => {
      g.moveTo(30, 116); g.bezierCurveTo(10, 36, 108, 18, 114, 74);
      g.quadraticCurveTo(100, 64, 90, 78); g.quadraticCurveTo(80, 62, 66, 76);
      g.lineTo(60, 100); g.quadraticCurveTo(46, 104, 30, 116);
    }), c, { hi: hairHi(g, 'side') });
  } else {
    part(g, P(g, () => {
      g.moveTo(18, 100); g.bezierCurveTo(6, 28, 122, 28, 110, 100);
      g.lineTo(104, 74);
      const n = 5;
      for (let i = 0; i < n; i++) {
        const x0 = 104 - (i * 80) / n, x1 = 104 - ((i + 1) * 80) / n;
        g.quadraticCurveTo((x0 + x1) / 2, 58, x1, 74 + (i % 2 ? 0 : 5));
      }
      g.lineTo(18, 100);
    }), c, { hi: hairHi(g, 'front') });
  }
  // twin-tail ties / side-pony tie
  if (s === 1) for (const x of dir === 'side' ? [40] : dir === 'back' ? [24, 104] : [22, 106]) part(g, E(g, x, 72, 7, 7), accent(L), { lw: 4, sx: -2, sy: -2 });
  if (s === 3 && dir === 'front') part(g, E(g, 106, 74, 7, 7), accent(L), { lw: 4, sx: -2, sy: -2 });
  if (s === 0 && dir === 'front') for (const x of [20, 108]) part(g, E(g, x, 104, 9, 20), c, { lw: 4.5, sx: -3, sy: -3 });
}
function accessory(g, L, dir) {
  if (L.cap) {
    part(g, P(g, () => { g.arc(64, 70, 47, Math.PI, Math.PI * 2); }), L.cap, { hi: hairHi(g, 'front') });
    if (dir === 'front') part(g, E(g, 64, 70, 44, 8), shadeOf(L.cap), { shade: false, lw: 4.5 });
    if (dir === 'side') part(g, E(g, 104, 70, 24, 7, 0.08), shadeOf(L.cap), { shade: false, lw: 4.5 });
    part(g, E(g, 64, 24, 6, 5), shadeOf(L.cap), { shade: false, lw: 4 });
  }
  if (dir === 'back') return;
  const side = dir === 'side';
  if (L.acc === 'clip' && !L.cap) {
    const cx = side ? 74 : 92, cy = 58;
    part(g, P(g, () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.5 : 10; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } }), '#ffd166', { lw: 4, sx: -2, sy: -2 });
  }
  if (L.acc === 'bow' && !L.cap) {
    const x = side ? 60 : 86, y = 44;
    for (const d of [-1, 1]) part(g, P(g, () => { g.moveTo(x, y); g.lineTo(x + d * 17, y - 11); g.lineTo(x + d * 17, y + 11); }), accent(L), { lw: 4, sx: -2, sy: -2 });
    part(g, E(g, x, y, 5.5, 5.5), shadeOf(accent(L)), { lw: 4, shade: false });
  }
  if (L.acc === 'glasses') {
    g.strokeStyle = INK; g.lineWidth = 3.5;
    for (const x of side ? [94] : [46, 82]) { E(g, x, 94, 12, 11)(); g.stroke(); }
    if (!side) { g.beginPath(); g.moveTo(58, 92); g.lineTo(70, 92); g.stroke(); }
  }
}

// ---------------------------------------------------------------- body
function torso(g, L, dir) {
  part(g, P(g, () => { g.moveTo(40, 124); g.quadraticCurveTo(64, 108, 88, 124); g.lineTo(93, 160); g.quadraticCurveTo(64, 170, 35, 160); }), L.shirt);
  if (!L.apron) return;
  if (dir === 'front') {
    part(g, P(g, () => { g.moveTo(44, 132); g.lineTo(84, 132); g.lineTo(89, 162); g.quadraticCurveTo(64, 170, 39, 162); }), L.apron, { lw: 4.5, sx: -3, sy: -4 });
    part(g, R(g, 51, 116, 26, 20, 4), L.apron, { lw: 4.5, sx: -3, sy: -3 });
    part(g, R(g, 66, 142, 13, 10, 3), '#fffaf0', { lw: 3.5, shade: false });
  } else if (dir === 'side') {
    part(g, P(g, () => { g.moveTo(66, 126); g.lineTo(90, 128); g.lineTo(94, 162); g.quadraticCurveTo(80, 168, 64, 164); }), L.apron, { lw: 4.5, sx: -3, sy: -4 });
  } else {
    for (const x of [57, 71]) part(g, E(g, x, 134, 8, 5.5), L.apron, { lw: 4, shade: false });
  }
}
function head(g, L, dir) {
  const hx = dir === 'side' ? 66 : 64;
  part(g, E(g, hx, 84, 46, 40), L.skin, { sx: -6, sy: -6 });
  if (dir === 'front') for (const x of [20, 108]) part(g, E(g, x, 96, 6, 8), L.skin, { lw: 4, sx: -2, sy: -2 });
}

// pose: idle | blink | walk | carry | scan | mop | wave. frame: index inside the pose.
export function drawChibi(g, L, dir, pose, frame) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  const moving = pose === 'walk' || pose === 'carry';
  const step = moving ? [1, 0, -1, 0][frame % 4] : 0;
  const bob = moving ? (step === 0 ? -3 : 0) : pose === 'idle' && frame === 1 ? 1.5 : 0;
  const blink = pose === 'blink';
  const happy = pose === 'wave';
  g.save(); g.translate(0, bob);

  if (dir === 'side') {
    // far side first, darker, then the near side over the body
    if (pose === 'walk') arm(g, L, 60, 124, 0.5 * step, { far: true });
    leg(g, 64, 152, 0, -8 * step - 3, true);
    hairBehind(g, L, dir);
    leg(g, 64, 152, 0, 8 * step + 3);
    torso(g, L, dir);
    head(g, L, dir);
    face(g, L, dir, blink, happy);
    hairCap(g, L, dir);
    part(g, E(g, 52, 98, 7, 9), L.skin, { lw: 4, sx: -2, sy: -2 });   // ear, over the sideburn
    accessory(g, L, dir);
    if (pose === 'carry') { box(g, 72, 116, 44, 36); arm(g, L, 66, 124, -1.2, { len: 24 }); }
    else if (pose === 'scan') { arm(g, L, 66, 124, -1.45); scanner(g, 94, 126, frame === 1); }
    else if (pose === 'mop') { const sw = frame ? 8 : -8; mop(g, 92 + sw, 118, 104 + sw * 2); arm(g, L, 66, 124, -1.0 - sw * 0.01); }
    else if (pose === 'wave') arm(g, L, 66, 122, -2.6 + (frame ? 0.35 : 0), { open: true });
    else arm(g, L, 64, 124, moving ? -0.5 * step : 0.05);
    g.restore(); return;
  }

  const back = dir === 'back';
  hairBehind(g, L, dir);
  if (pose === 'mop' && !back) mop(g, 96, 128, 108 + (frame ? 10 : -10));
  leg(g, 52, 152, step > 0 ? 4 : 0);
  leg(g, 76, 152, step < 0 ? 4 : 0);
  torso(g, L, dir);
  // arms: left on screen is the character's right in front view; the angle maths is the same either way
  const swing = moving ? 0.18 * step : 0;
  if (pose === 'carry') {
    if (back) { arm(g, L, 40, 124, 0.9, { len: 22 }); arm(g, L, 88, 124, -0.9, { len: 22 }); }
  } else if (pose === 'wave') {
    arm(g, L, 40, 124, 0.12);
    arm(g, L, 88, 122, -2.5 + (frame ? 0.4 : 0), { open: true });
  } else if (pose === 'scan') {
    arm(g, L, 40, 124, 0.12);
    arm(g, L, 88, 124, back ? -0.6 : -0.35, { len: 24 });
  } else if (pose === 'mop') {
    arm(g, L, 40, 124, -0.5, { len: 24 });
    arm(g, L, 88, 124, -0.2, { len: 24 });
  } else {
    arm(g, L, 40, 124, 0.12 + swing);
    arm(g, L, 88, 124, -0.12 + swing);
  }
  head(g, L, dir);
  if (!back) face(g, L, dir, blink, happy);
  hairCap(g, L, dir);
  accessory(g, L, dir);
  if (pose === 'carry' && !back) {
    box(g, 36, 128, 56, 40);
    for (const x of [36, 92]) part(g, E(g, x, 146, 7.5, 7.5), L.skin, { lw: 4.5, sx: -2, sy: -2 });
  }
  if (pose === 'scan' && !back) scanner(g, 100, 150, frame === 1);
  g.restore();
}

// ---------------------------------------------------------------- sprite sheet
// Columns follow POSES order; rows follow DIRS. frameRect() gives the UV rectangle for a frame.
const COLS = Object.values(POSES).reduce((a, b) => a + b, 0);
const START = {};
{ let i = 0; for (const [k, n] of Object.entries(POSES)) { START[k] = i; i += n; } }

export function bakeSheet(L) {
  const c = document.createElement('canvas');
  c.width = COLS * CW; c.height = DIRS.length * CH;
  const g = c.getContext('2d');
  DIRS.forEach((dir, row) => {
    for (const [pose, n] of Object.entries(POSES)) for (let f = 0; f < n; f++) {
      g.save(); g.translate((START[pose] + f) * CW, row * CH);
      g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
      drawChibi(g, L, dir, pose, f);
      g.restore();
    }
  });
  return c;
}
// UV rect {u, v, w, h} (v from the bottom, as WebGL expects) for a frame. mirror flips it horizontally.
export function frameRect(dir, pose, frame, mirror = false) {
  const col = START[pose] + (frame % POSES[pose]);
  const row = DIRS.indexOf(dir);
  const w = 1 / COLS, h = 1 / DIRS.length;
  const u = col * w, v = 1 - (row + 1) * h;
  return mirror ? { u: u + w, v, w: -w, h } : { u, v, w, h };
}

// ---------------------------------------------------------------- props (same pen as the characters)
// 128×160 canvas, base at the bottom centre.
export const PW = 128, PH = 160;
export const PROPS = {
  plant(g) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    const leaf = '#6cc47c';
    for (const [x, y, rx, ry, a] of [[40, 74, 16, 34, -0.6], [88, 74, 16, 34, 0.6], [52, 56, 15, 36, -0.25], [76, 56, 15, 36, 0.25], [64, 64, 16, 40, 0]])
      part(g, E(g, x, y, rx, ry, a), leaf, { sx: -4, sy: -5, hi: () => { g.beginPath(); g.ellipse(x - 5, y - 14, 4, 10, a, 0, Math.PI * 2); } });
    part(g, P(g, () => { g.moveTo(34, 104); g.lineTo(94, 104); g.lineTo(86, 152); g.lineTo(42, 152); }), '#e8875f');
    part(g, R(g, 28, 96, 72, 16, 6), '#f39c74', { sx: -3, sy: -3 });
  },
};
