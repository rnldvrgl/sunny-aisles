// The shop renderer (docs/PLAN.md step 5, DESIGN_RULES §2): a 2.5D painted view like Fresh Today. A fixed
// perspective camera stands in front of the open shop front, raised and tilted down into it, so the floor
// is a deep area with rows going back. Fixtures, characters, products and props are painted 2D boards
// standing upright on the floor (shadows, messes and rugs lie flat). The camera pans and zooms, never turns.
//
// Game space -> world space: a tile (x, depth y) on floor f, h above the floor, is X = x, Y = base(f) + h,
// Z = y (the back wall is at the far end, the open front nearest the camera). Only the floor you're
// looking at is shown. The World class keeps the interface main.js uses (update, pick, project, floorAt, ...).
import * as THREE from 'three';
import * as D from '../shared/data.ts';
import { productCanvas } from './art.js';
import { sprCanvas, hasSpr } from './sheet.js';
import { fl, fixtureCenter } from '../shared/sim.ts';
import { Chibi, Cat, playerSpec, customerSpec, staffSpec, buildFixtureModel, buildDecorModel, buildCounter, buildBox, buildPallet, buildBasketStack, buildCatBed, buildBowl, buildBag, makePack, setPack, pickBox, blobShadow, PackBatch } from './toon3d.js';

const { W, H } = D;
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
export const STOREY = 6.2;         // floor to floor (floors stack in the scene; only the one in view is shown)
const SLAB = 0.32;
const WALL_H = STOREY - SLAB;      // the walls' height
const WALL_Z = 0.9;                // the back wall's face (row 0 is the wall)
const FRONT = H - 1;               // the open front edge of the floor (row H - 1 is outside)
const CHAR_H = 1.5;
const FOV = 30, PITCH = 35;        // the camera: a gentle perspective, tilted down into the shop
const base = (f) => (f || 0) * STOREY;
const depthY = () => 0;            // everything stands on the floor (kept so placements read as before)
const zOf = (y) => y;              // depth in the scene is the tile row
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
const easeOut = (u) => 1 - (1 - u) * (1 - u);

// ---------------------------------------------------------------- textures
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.aspect = w / h;
  texCache.set(key, t);
  return t;
}
// A painted sprite from the atlas (sheet.js). Crisp edges, no mipmaps (DESIGN_RULES §2.C).
function sprTex(name) {
  const k = 's:' + name;
  let t = texCache.get(k);
  if (!t) {
    const c = sprCanvas(name);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    t.userData.aspect = c.width / Math.max(1, c.height); t.userData.spr = name;
    texCache.set(k, t);
  }
  return t;
}
// The same drawing repeated sideways (walls, floors, pavement): `tileW` world units per copy.
function repTex(name, draw) {
  const k = 'r:' + name;
  if (texCache.has(k)) return texCache.get(k);
  const c = draw ? (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; draw(cv.getContext('2d'), 256, 256); return cv; })() : sprCanvas(name);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.userData.aspect = c.width / Math.max(1, c.height);
  texCache.set(k, t);
  return t;
}
function productTex(id) {
  const k = 'p:' + id;
  if (!texCache.has(k)) { const c = productCanvas(id); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.aspect = c.width / c.height; texCache.set(k, t); }
  return texCache.get(k);
}
const bubbleTex = (e) => canvasTex('b:' + e, 128, 148, (g) => {
  g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(90,61,46,.35)'; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 62, 54, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(48, 108); g.lineTo(64, 140); g.lineTo(80, 108); g.fill();
  g.font = `64px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 66);
});
const bubbleProd = (id) => canvasTex('bp:' + id, 128, 148, (g) => {
  g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(90,61,46,.45)'; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 62, 54, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(48, 108); g.lineTo(64, 140); g.lineTo(80, 108); g.fill();
  g.drawImage(productCanvas(id), 22, 20, 84, 84);
});
// Labels hold changing text, so they live in a small LRU; an evicted texture is disposed.
const labelCache = new Map();
document.fonts?.ready.then(() => { for (const t of labelCache.values()) t.dispose(); labelCache.clear(); });
function label(text, fg = '#5a4636', bg = 'rgba(255,250,240,.96)') {
  const k = `${text}|${fg}|${bg}`, hit = labelCache.get(k);
  if (hit) { labelCache.delete(k); labelCache.set(k, hit); return hit; }
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = `600 44px Fredoka, ${EMOJI_FONT}, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 48, h = 72;
  c.width = w; c.height = h; g.font = font;
  g.fillStyle = 'rgba(90,60,40,.18)'; g.beginPath(); g.roundRect(4, 8, w - 8, h - 10, 30); g.fill();
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 3, w - 8, h - 12, 30); g.fill();
  g.strokeStyle = 'rgba(176,140,100,.35)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, (h - 12) / 2 + 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.aspect = w / h;
  labelCache.set(k, t);
  if (labelCache.size > 160) { const [k0, t0] = labelCache.entries().next().value; t0.dispose(); labelCache.delete(k0); }
  return t;
}
export const labelCacheSize = () => labelCache.size;
const MOOD_STEPS = [['#e8625a', '😠'], ['#f4a261', '😕'], ['#ffd166', '🙂'], ['#9fd36b', '😊'], ['#4fb38c', '😍']];
const moodTex = (mood) => {
  const i = Math.max(0, Math.min(4, Math.floor(mood / 20.0001)));
  return canvasTex('mood:' + i, 160, 48, (g) => {
    g.fillStyle = 'rgba(255,250,240,.95)'; g.beginPath(); g.roundRect(4, 8, 152, 32, 16); g.fill();
    g.strokeStyle = 'rgba(74,53,41,.35)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#eadccb'; g.beginPath(); g.roundRect(14, 18, 96, 12, 6); g.fill();
    g.fillStyle = MOOD_STEPS[i][0]; g.beginPath(); g.roundRect(14, 18, 96 * (i + 1) / 5, 12, 6); g.fill();
    g.font = '28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(MOOD_STEPS[i][1], 133, 25);
  });
};
const puffTex = () => canvasTex('puff', 64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,247,238,.95)'); r.addColorStop(1, 'rgba(230,213,195,0)');
  g.fillStyle = r; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
});
const shadowTex = () => canvasTex('shadow', 128, 40, (g) => {
  const r = g.createRadialGradient(64, 20, 4, 64, 20, 62);
  r.addColorStop(0, 'rgba(90,61,46,.34)'); r.addColorStop(1, 'rgba(90,61,46,0)');
  g.save(); g.scale(1, 40 / 128 * 2); g.fillStyle = r; g.beginPath(); g.arc(64, 10, 62, 0, 7); g.fill(); g.restore();
});
const sudsTex = () => canvasTex('suds', 64, 64, (g) => {
  g.fillStyle = 'rgba(214,238,255,.85)'; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.fill();
  g.strokeStyle = 'rgba(120,170,210,.9)'; g.lineWidth = 4; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(23, 22, 7, 0, 7); g.fill();
});
const arrowTex = () => canvasTex('arrow', 96, 96, (g) => {
  g.fillStyle = '#ffd166'; g.strokeStyle = '#5a3d2e'; g.lineWidth = 7; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(48, 88); g.lineTo(12, 44); g.lineTo(34, 44); g.lineTo(34, 8); g.lineTo(62, 8); g.lineTo(62, 44); g.lineTo(84, 44); g.closePath(); g.fill(); g.stroke();
});
const ringTex = () => canvasTex('ring', 128, 48, (g) => {
  g.strokeStyle = 'rgba(255,209,102,.95)'; g.lineWidth = 7; g.beginPath(); g.ellipse(64, 24, 56, 17, 0, 0, 7); g.stroke();
});
// Messes lying on the floor, drawn flat.
const messTex = (type) => canvasTex('mess:' + type, 192, 72, (g) => {
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#5a3d2e';
  if (type === 'spill') {
    g.fillStyle = 'rgba(159,216,245,.9)';
    g.beginPath(); g.ellipse(84, 44, 70, 20, 0, 0, 7); g.ellipse(132, 50, 40, 14, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(64, 40, 20, 5, -0.1, 0, 7); g.fill();
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(140, 22, 40, 26, 6); g.fill(); g.stroke();
    g.fillStyle = '#e8625a'; g.fillRect(150, 24, 10, 22);
  } else if (type === 'mud') {
    g.fillStyle = '#8a6142';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(26 + i * 34, 36 + (i % 2 ? -8 : 8), 13, 7, 0, 0, 7); g.fill(); }
  } else {
    for (const [x, y, r, c] of [[50, 44, 18, '#fffdf6'], [96, 36, 15, '#f3ead8'], [138, 48, 17, '#fffdf6']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
    g.fillStyle = '#ff8fb1'; g.beginPath(); g.roundRect(160, 50, 26, 12, 4); g.fill(); g.stroke();
  }
});
const catBedTex = () => canvasTex('catbed', 192, 96, (g) => {
  g.lineWidth = 6; g.strokeStyle = '#5a3d2e';
  g.fillStyle = '#e8a0b4'; g.beginPath(); g.ellipse(96, 60, 86, 30, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#fff1f4'; g.beginPath(); g.ellipse(96, 54, 62, 17, 0, 0, 7); g.fill();
});
const bowlTex = (fed) => canvasTex('bowl:' + fed, 128, 72, (g) => {
  g.lineWidth = 5; g.strokeStyle = '#5a3d2e';
  if (fed) { g.fillStyle = '#c98a4a'; g.beginPath(); g.ellipse(64, 28, 40, 12, 0, 0, 7); g.fill(); }
  g.fillStyle = '#6fb7d8'; g.beginPath(); g.moveTo(16, 30); g.lineTo(112, 30); g.lineTo(98, 66); g.lineTo(30, 66); g.closePath(); g.fill(); g.stroke();
});
const switchTex = (on) => canvasTex('switch:' + on, 64, 96, (g) => {
  g.lineWidth = 5; g.strokeStyle = '#5a3d2e';
  g.fillStyle = '#fff7ee'; g.beginPath(); g.roundRect(8, 6, 48, 84, 10); g.fill(); g.stroke();
  g.fillStyle = on ? '#4caf7d' : '#e8775a'; g.beginPath(); g.roundRect(22, on ? 18 : 46, 20, 32, 6); g.fill(); g.stroke();
});
// The money a customer hands over: notes fanned out, coins in front.
const NOTE_COL = { 1000: '#7fb3e0', 500: '#f2c94c', 200: '#8ccf86', 100: '#b9a3e3', 50: '#f08a7a', 20: '#f4a261' };
const moneyCanvas = (v) => {
  const sn = v >= 50 ? 'note_' + v : v === 0.25 ? 'coin_025' : 'coin_' + v;
  if (hasSpr(sn)) return sprCanvas(sn);
  return canvasTex('money:' + v, 240, 132, (g) => {
    g.fillStyle = NOTE_COL[v] || '#9fd3bd'; g.beginPath(); g.roundRect(12, 14, 216, 104, 14); g.fill(); g.lineWidth = 7; g.strokeStyle = '#5a3d2e'; g.stroke();
    g.fillStyle = '#5a3d2e'; g.font = '700 46px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₱' + v, 120, 68);
  }).image;
};
function splitCash(amt) { const out = []; let r = Math.round(amt * 100) / 100; for (const v of D.DENOMS) while (r >= v - 1e-6 && out.length < 7) { out.push(v); r = Math.round((r - v) * 100) / 100; } return out; }
const cashFanTex = (amt) => canvasTex('cashfan:' + amt, 360, 230, (g) => {
  const parts = splitCash(amt), notes = parts.filter(v => v >= 50), coins = parts.filter(v => v < 50);
  notes.forEach((v, i) => {
    const c = moneyCanvas(v), w = 210, h = w * c.height / c.width, a = notes.length > 1 ? -0.28 + 0.56 * i / (notes.length - 1) : -0.08;
    g.save(); g.translate(160, 150); g.rotate(a); g.drawImage(c, -w / 2, -h - 6, w, h); g.restore();
  });
  coins.forEach((v, i) => { const c = moneyCanvas(v), d = 78; g.drawImage(c, 190 + i * 36 - (coins.length - 1) * 8, 140 - (i % 2) * 10, d, d * c.height / c.width); });
});
const cardTex = () => canvasTex('card', 254, 160, (g) => {
  g.lineJoin = 'round';
  const grd = g.createLinearGradient(0, 0, 254, 160); grd.addColorStop(0, '#9fd3f0'); grd.addColorStop(1, '#7eb6e8');
  g.fillStyle = grd; g.beginPath(); g.roundRect(6, 6, 242, 148, 18); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#4a2c22'; g.stroke();
  g.fillStyle = '#ffd36b'; g.lineWidth = 4; g.beginPath(); g.roundRect(26, 50, 44, 34, 7); g.fill(); g.stroke();
  g.fillStyle = '#4a2c22'; for (let k = 0; k < 4; k++) for (let d = 0; d < 4; d++) { g.beginPath(); g.arc(30 + k * 46 + d * 9, 118, 3, 0, 7); g.fill(); }
});
// A floor of soft vinyl tiles, one tint per floor (the band in front of the back wall).
const FLOOR_TINT = ['#f7efe2', '#eef4fb', '#eef7f1'];
const floorTex = (f) => repTex('floor' + f, (g, w, h) => {
  const a = FLOOR_TINT[f % FLOOR_TINT.length];
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(214,190,160,.28)'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
  g.strokeStyle = 'rgba(170,140,110,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(120,90,60,.16)'); sh.addColorStop(0.25, 'rgba(120,90,60,0)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
});
const WALL_SPR = ['b_wall_grocery', 'b_wall_toys', 'b_wall_home'];
const SIGN_SPR = ['sign_grocery', 'sign_toys', 'sign_home'];

// ---------------------------------------------------------------- boards: flat painted quads
const QUAD = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);      // anchored at the bottom middle
const QUAD_C = new THREE.PlaneGeometry(1, 1);                          // anchored at the middle
function board(tex, w, h, opts = {}) {
  const m = new THREE.Mesh(opts.center ? QUAD_C : QUAD, new THREE.MeshBasicMaterial({ map: tex || null, transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.01, color: opts.color || '#ffffff', opacity: opts.opacity ?? 1 }));
  m.scale.set(w, h, 1);
  if (opts.order != null) m.renderOrder = opts.order;
  return m;
}
// Set a board's picture at height h (width from the picture's shape; negative flips it).
function show(m, tex, h, flip = false, wOverride) {
  if (m.material.map !== tex) { m.material.map = tex; m.material.needsUpdate = true; }
  const w = wOverride ?? h * (tex ? tex.userData.aspect || 1 : 1);
  m.scale.set(flip ? -w : w, h, 1);
  m.visible = true;
}
function rect(color, w, h, opacity = 1, geo = QUAD) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.scale.set(w, h, 1);
  return m;
}
// Lay a board flat on the floor (its picture's top edge pointing away from the camera).
function flat(m) { m.rotation.x = -Math.PI / 2; return m; }
function tag(h) {   // a label over things: always on top, like UI
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  s.renderOrder = 20; s.userData.h = h; s.visible = false;
  return s;
}
function setTag(s, tex, h = s.userData.h) {
  if (s.material.map !== tex) { s.material.map = tex; s.material.needsUpdate = true; }
  s.scale.set(h * (tex.userData.aspect || 1), h, 1); s.visible = true;
}

// ---------------------------------------------------------------- characters (DESIGN_RULES §2.C)
// Chibi 3D people (toon3d.js). They turn for real (no sprite flip): towards where they're walking, or,
// standing still for a moment, the way the sim says they face (back = at a shelf).
export const CUSTOMER_SETS = ['beanie', 'kid', 'office', 'mum', 'grandma'];
const HOME_X = 9, HOME_Z = 4.4;   // where the shop view starts: the door, the tills, the first shelves
function customerLook(c) { const n = c.look; return { spec: customerSpec(c.rain ? 'raincoat' : CUSTOMER_SETS[n % CUSTOMER_SETS.length], n) }; }
const staffLook = (role) => ({ spec: staffSpec(role, D.STAFF[role]?.color || '#ff8fab') });
const playerLook = (L, color) => ({ spec: playerSpec(L, color) });

class Char {
  constructor(look) {
    this.model = new Chibi(look.spec);
    this.root = new THREE.Group(); this.root.add(this.model.root);
    this.set = { h: this.model.h };
    this.bubble = tag(0.62); this.tag = tag(0.28); this.mood = tag(0.26);
    this.root.add(this.bubble, this.tag, this.mood);
    this.px = null; this.py = null; this.yaw = 0; this.spd = 0; this.still = 0; this.lastStep = 0;
  }
  update(dt, o, w) {
    // smooth the position; a long jump (a climb, a teleport) snaps
    const inst = o.instant || this.px == null || Math.hypot(this.px - o.x, this.py - o.y) > 3 || this.f !== o.f;
    const ox = this.px, oy = this.py;
    if (inst) { this.px = o.x; this.py = o.y; } else { const k = 1 - Math.exp(-dt * 14); this.px += (o.x - this.px) * k; this.py += (o.y - this.py) * k; }
    this.f = o.f;
    const mx = inst ? 0 : this.px - ox, my = inst ? 0 : this.py - oy;
    const sp = dt > 0 ? Math.hypot(mx, my) / dt : 0;
    this.spd += (sp - this.spd) * Math.min(1, dt * 12);
    const moving = this.spd > 0.35 || !!o.climbing;
    this.still = moving || Math.hypot(mx, my) > 1e-4 ? 0 : this.still + dt;
    if (o.climbing) this.yaw = Math.PI;
    else if (moving && Math.hypot(mx, my) > 1e-4) this.yaw = Math.atan2(mx, my);
    else if (this.still > 0.25 && o.fx != null && (o.fx || o.fy)) this.yaw = Math.atan2(o.fx, o.fy);
    this.model.update(dt, { moving, speed: this.spd, yaw: this.yaw, carry: !!o.carry, basket: !!o.basket, reach: !moving && Math.abs(Math.abs(this.yaw) - Math.PI) < 0.3 && this.still > 0.4 });
    // footstep dust
    const step = Math.floor(this.model.phase / Math.PI);
    if (moving && step !== this.lastStep && w) w.puff(this.root.position.x, this.root.position.y + 0.03, this.root.position.z);
    this.lastStep = step;
  }
}

// ---------------------------------------------------------------- fixtures
const fxHeight = (type) => (D.FIXTURES[type].low ? (type === 'produce' ? 1.8 : 1.15) : 2.0);

export const QUALITY = { high: { dpr: 2 }, medium: { dpr: 1.5 }, low: { dpr: 1 } };

// ---------------------------------------------------------------- the world
export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    this.quality = '';
    this.setQuality('high');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#bfe3f2');
    // a soft sky fill and one warm key light from the front left (toon shading needs light; no shadow maps)
    this.scene.add(new THREE.HemisphereLight('#fff8ee', '#e6d2bc', 1.7));
    const sun = new THREE.DirectionalLight('#fff3e0', 1.9); sun.position.set(-5, 12, 10); this.scene.add(sun);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
    this.scene.add(this.camera);   // the lights-off shade rides on it
    this.cam = { x: 9, y: 0.5, z: 4.5, h: 10, p: PITCH };   // what it looks at, how much height it shows there, its tilt
    this.ray = new THREE.Raycaster();
    this.packs = new PackBatch(this.scene);
    this.zoom = 1; this.yaw = 0; this.free = null;
    this.chars = new Map(); this.fixtures = new Map(); this.decor = new Map(); this.messes = new Map();
    this.floats = []; this.anims = []; this.puffs = []; this.flyers = [];
    this.t = 0; this.viewFloor = 0;
    this.courier = { busy: false, queue: 0 }; this.toPallet = 0;
    this.paying = false;
    this.layer = new THREE.Group(); this.scene.add(this.layer);
    this.built = '';
    this.buildFixed();
  }

  // --- the parts that never move: street, neighbours, sky things
  buildFixed() {
    const S = this.scene;
    // the street in front of the open shop front, lying flat: pavement, then the road
    const paveTex = repTex('pave-flat', (g, w, h) => { g.fillStyle = '#e4d8cc'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,120,100,.35)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); });
    paveTex.wrapT = THREE.RepeatWrapping; paveTex.repeat.set((W + 60) / 1.1, 2);
    const pave = flat(new THREE.Mesh(QUAD_C, new THREE.MeshBasicMaterial({ map: paveTex, side: THREE.DoubleSide })));
    pave.scale.set(W + 60, 2.2, 1); pave.position.set(W / 2, -0.03, FRONT + 1.1); S.add(pave);
    const kerb = flat(rect('#b9a998', W + 60, 0.18, 1, QUAD_C)); kerb.position.set(W / 2, -0.025, FRONT + 2.25); S.add(kerb);
    const road = flat(rect('#8f8a93', W + 60, 40, 1, QUAD_C)); road.position.set(W / 2, -0.06, FRONT + 22.2); S.add(road);
    const line = flat(rect('#f3ead8', W + 60, 0.1, 1, QUAD_C)); line.position.set(W / 2, -0.05, FRONT + 5.2); S.add(line);
    const ground = flat(rect('#a7c98b', W + 60, 30, 1, QUAD_C)); ground.position.set(W / 2, -0.07, WALL_Z - 15 + FRONT); S.add(ground);   // grass beside the shop
    // neighbours
    this.bakery = hasSpr('b_bakery') ? board(sprTex('b_bakery'), 1, 1) : null;
    if (this.bakery) { show(this.bakery, sprTex('b_bakery'), 5.2); this.bakery.position.set(-4.4, 0, WALL_Z); S.add(this.bakery); }
    this.flowers = hasSpr('b_flowershop') ? board(sprTex('b_flowershop'), 1, 1) : null;
    if (this.flowers) { show(this.flowers, sprTex('b_flowershop'), 4.8); this.flowers.position.z = WALL_Z; S.add(this.flowers); }
    this.lamps = [];
    for (const x of [-1.2, 0]) { if (!hasSpr('b_lamp')) break; const l = board(sprTex('b_lamp'), 1, 1); show(l, sprTex('b_lamp'), 3.1); l.position.set(x, 0, FRONT + 1.9); S.add(l); this.lamps.push(l); }
    // the delivery truck
    this.truck = hasSpr('o_truck') ? board(sprTex('o_truck'), 1, 1) : rect('#e8775a', 3, 1.6);
    if (this.truck.material.map) show(this.truck, sprTex('o_truck'), 2.1, true);
    this.truck.position.set(-30, 0, FRONT + 3.4); this.truck.visible = false; S.add(this.truck);
    this.truckState = 'away'; this.truckT = 0;
    // clouds and the sun
    this.clouds = [];
    for (let i = 0; i < 6; i++) { const c = board(hasSpr('o_cloud') ? sprTex('o_cloud') : null, 1, 1, { center: true }); show(c, c.material.map, 1 + (i % 3) * 0.35); c.position.set(-10 + i * 11, 0, -12); c.userData.speed = 0.15 + (i % 3) * 0.08; c.userData.k = i; S.add(c); this.clouds.push(c); }
    // hint arrow, walk target ring, focus glow, row glow, ghost, selection
    this.arrow = board(arrowTex(), 0.5, 0.5, { center: true, order: 19 }); this.arrow.material.depthTest = false; this.arrow.visible = false; S.add(this.arrow);
    this.ring = flat(board(ringTex(), 0.9, 0.6, { center: true })); this.ring.visible = false; S.add(this.ring);
    this.rowGlow = rect('#ffe27a', 1, 0.08, 0.5); this.rowGlow.visible = false; S.add(this.rowGlow);
    this.selBox = rect('#4caf7d', 1, 1, 0.22); this.selBox.visible = false; S.add(this.selBox);
    this.ghost = board(null, 1, 1, { opacity: 0.65 }); this.ghost.visible = false; S.add(this.ghost);
    this.expandSign = tag(0.42); S.add(this.expandSign);
    this.catBubble = tag(0.5); S.add(this.catBubble);
    this.palletLabel = tag(0.32); S.add(this.palletLabel);
    this.stockLabel = tag(0.26); S.add(this.stockLabel);
    this.switchLabel = tag(0.3); S.add(this.switchLabel);
    this.openSign = tag(0.34); S.add(this.openSign);
    this.nameSign = tag(0.55); S.add(this.nameSign);
    // the cat
    this.catModel = new Cat();
    this.cat = { root: this.catModel.root, body: pickBox(0.55, 0.5, 0.7) };
    this.cat.body.userData.pick = { kind: 'cat' }; this.cat.body.userData.focus = this.cat.root; this.cat.root.add(this.cat.body);
    S.add(this.cat.root);
  }

  // --- the building: rebuilt when the shop grows sideways or gets a floor
  buildShop(s) {
    const floors = s.floors || 1, zone = s.zone, key = floors + '|' + zone;
    if (key === this.built) return;
    this.built = key;
    for (const o of [...this.layer.children]) this.layer.remove(o);
    const R = D.wallX(zone);   // the right wall's tile: the shop runs from x = 0 to R
    this.R = R; this.floors = floors;
    const pickables = [];
    const deep = FRONT - WALL_Z;   // the floor's depth, back wall to the open front
    this.floorGroups = [];
    for (let f = 0; f < floors; f++) {
      const b = base(f), L = new THREE.Group();
      this.layer.add(L); this.floorGroups.push(L);
      // the floor: a deep plane of square tiles
      const ft = floorTex(f); ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(R, deep); ft.needsUpdate = true;
      const floor = flat(new THREE.Mesh(QUAD_C, new THREE.MeshBasicMaterial({ map: ft, side: THREE.DoubleSide })));
      floor.scale.set(R, deep, 1); floor.position.set(R / 2, b, WALL_Z + deep / 2); L.add(floor);
      // the back wall: the painted wall (wainscot, panels) along the bottom, plain plaster above
      const wallName = WALL_SPR[f % WALL_SPR.length], paintH = 3.2;
      const wall = new THREE.Mesh(QUAD, new THREE.MeshBasicMaterial({ map: hasSpr(wallName) ? repTex(wallName) : null, color: hasSpr(wallName) ? '#ffffff' : '#fbeee0', side: THREE.DoubleSide }));
      if (wall.material.map) wall.material.map.repeat.set(R / (paintH * wall.material.map.userData.aspect), 1);
      wall.scale.set(R, paintH, 1); wall.position.set(R / 2, b, WALL_Z); L.add(wall);
      const upper = rect('#f6e7d4', R, WALL_H - paintH); upper.position.set(R / 2, b + paintH, WALL_Z); L.add(upper);
      const trim = rect('#c9a27c', R + 0.4, 0.22); trim.position.set(R / 2, b + WALL_H - 0.22, WALL_Z + 0.01); L.add(trim);
      if (hasSpr('b_window')) for (let x = 6; x < R - 2; x += 7) {
        if (Math.abs(x + 1 - (D.STAIRS.x + 1)) < 3) continue;
        const win = board(sprTex('b_window'), 1, 1); show(win, sprTex('b_window'), 1.6); win.position.set(x + 1, b + 2.75, WALL_Z + 0.02); L.add(win);
      }
      const sg = SIGN_SPR[f % SIGN_SPR.length];
      if (hasSpr(sg)) { const sign = board(sprTex(sg), 1, 1); show(sign, sprTex(sg), 1.1); sign.position.set(f ? 4.2 : 7.2, b + paintH + 0.5, WALL_Z + 0.03); L.add(sign); }
      // the side walls, running from the back wall to the open front (seen at an angle, like a room)
      for (const [x, ry] of [[0, Math.PI / 2], [R, -Math.PI / 2]]) {
        const sw = rect('#efdcc6', deep, WALL_H, 1, QUAD_C); sw.rotation.y = ry; sw.position.set(x, b + WALL_H / 2, WALL_Z + deep / 2); L.add(sw);
        const base0 = rect('#c9a27c', deep, 0.35, 1, QUAD_C); base0.rotation.y = ry; base0.position.set(x + (ry > 0 ? 0.01 : -0.01), b + 0.175, WALL_Z + deep / 2); L.add(base0);
        const edge = rect('#c9a27c', 0.3, WALL_H, 1, QUAD_C); edge.position.set(x, b + WALL_H / 2, FRONT); L.add(edge);   // the cut wall's end
      }
      // the stairs (to the floor above, or back down): a flight against the back wall you tap
      if (floors > 1) {
        const st = board(hasSpr('b_stairs') ? sprTex('b_stairs') : null, 1, 1, { color: hasSpr('b_stairs') ? '#ffffff' : '#c98a4a' });
        st.scale.set(2.6, 3.4, 1); st.position.set(D.STAIRS.x + 1, b, WALL_Z + 0.25);
        st.userData.pick = { kind: 'stairs' }; L.add(st); pickables.push(st);
        const to = f + 1 < floors ? f + 1 : 0, F = D.FLOORS[to];
        const t = tag(0.3); setTag(t, label(`${to > f ? '⬆' : '⬇'} ${F.icon} ${F.name}`), 0.3); t.position.set(D.STAIRS.x + 1, b + 3.8, WALL_Z + 0.3); L.add(t);
      }
    }
    const L = this.floorGroups[0];
    // the ground floor: street door (in the left wall), stockroom door, light switch, pallet, baskets, cat corner
    const doorZ = (D.DOOR[0][1] + D.DOOR[D.DOOR.length - 1][1] + 1) / 2;
    if (hasSpr('b_door')) { const door = board(sprTex('b_door'), 1, 1); show(door, sprTex('b_door'), 2.4); door.rotation.y = Math.PI / 2; door.position.set(0.03, 0, doorZ); L.add(door); }
    if (hasSpr('b_awning')) { const aw = board(sprTex('b_awning'), 1, 1); show(aw, sprTex('b_awning'), 0.7, false, 2.2); aw.rotation.y = Math.PI / 2; aw.position.set(0.05, 2.45, doorZ); L.add(aw); }
    this.doorZ = doorZ;
    const sd = D.STOCKROOM_DOOR;
    this.stockDoor = board(hasSpr('fx_stockdoor') ? sprTex('fx_stockdoor') : null, 1, 1, { color: hasSpr('fx_stockdoor') ? '#ffffff' : '#d8c3a8' });
    show(this.stockDoor, this.stockDoor.material.map, 2.25, false, hasSpr('fx_stockdoor') ? undefined : 1);
    this.stockDoor.position.set(sd.x + 0.45, 0, WALL_Z + 0.03); this.stockDoor.userData.pick = { kind: 'stockroom' }; L.add(this.stockDoor); pickables.push(this.stockDoor);
    const ls = D.LIGHT_SWITCH;
    this.switch = board(switchTex(false), 0.22, 0.33); this.switch.position.set(ls.x + 0.5, 1.2, WALL_Z + 0.04); this.switch.userData.pick = { kind: 'switch' }; L.add(this.switch); pickables.push(this.switch);
    const P = D.PALLET;
    this.pallet = buildPallet(); this.pallet.position.set(P.x + 0.5, 0, P.y + 0.5); L.add(this.pallet);
    this.palletBoxes = [];
    for (let i = 0; i < 6; i++) {
      const b = buildBox(); b.position.set(P.x + 0.29 + (i % 2) * 0.43, 0.15 + Math.floor(i / 2) * 0.35, P.y + 0.5); b.rotation.y = ((i * 0.37) % 0.3) - 0.15; L.add(b);
      const pb = pickBox(0.44, 0.36, 0.4); pb.userData.pick = { kind: 'pallet' }; pb.userData.focus = b; b.add(pb);
      this.palletBoxes.push(b); pickables.push(pb);
    }
    const B = D.BASKET_STACK;
    this.baskets = buildBasketStack(); this.baskets.position.set(B.x + 0.5, 0, B.y + 0.5); L.add(this.baskets);
    const bed = buildCatBed(); bed.position.set(D.CAT_BED.x + 0.5, 0, D.CAT_BED.y + 0.5); L.add(bed);
    this.bowl = buildBowl(); this.bowl.position.set(D.CAT_BOWL.x + 0.5, 0, D.CAT_BOWL.y + 0.5); L.add(this.bowl);
    const bp = pickBox(0.4, 0.25, 0.4); bp.userData.pick = { kind: 'bowl' }; bp.userData.focus = this.bowl; this.bowl.add(bp); pickables.push(bp);
    // the shop's name along the top of the back wall
    this.nameSign.position.set(Math.min(R / 2, 9), WALL_H - 0.75, WALL_Z + 0.1);
    if (this.flowers) this.flowers.position.set(R + 3.2, 0, WALL_Z);
    if (this.lamps[1]) this.lamps[1].position.x = R + 1.2;
    // the tills
    this.tills = D.TILLS.map((T, i) => this.buildTill(T, i, pickables));
    this.staticPick = pickables;
  }
  buildTill(T, i, pickables) {
    const old = this.tills && this.tills[i];
    const g = new THREE.Group(); this.floorGroups[0].add(g);
    const cx = T.x + 0.5, z = 2.9;
    const c = buildCounter(); c.group.position.set(cx + 0.25, 0, z); g.add(c.group);   // the cashier stands clear of its left end
    const counter = pickBox(1.5, 1.1, 0.85); counter.position.set(cx + 0.25, 0.55, z); counter.userData.pick = { kind: 'till', i }; counter.userData.focus = c.group; g.add(counter); pickables.push(counter);
    const bag = buildBag(); bag.position.set(cx - 0.12, c.top, z + 0.12); bag.visible = false; g.add(bag);
    const lock = tag(0.3); lock.position.set(cx, 1.75, z); g.add(lock);
    const screen = tag(0.3); screen.position.set(cx - 0.25, 1.55, z); g.add(screen);
    const hand = tag(0.32); hand.renderOrder = 21; this.scene.add(hand);
    if (old && old.hand) this.scene.remove(old.hand);
    const staff = new Char(staffLook('cashier')); staff.root.visible = false; g.add(staff.root);
    return { g, counter, model: c.group, bag, lock, screen, hand, staff, items: [], cx, yb: 0, top: c.top, ty: 2, z };   // top: the belt's surface
  }
  setQuality(q) {
    if (!QUALITY[q] || q === this.quality) return;
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[q].dpr));
    if (this._w) this.renderer.setSize(this._w, this._h, false);
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this._w === w && this._h === h) return;
    this._w = w; this._h = h;
    this.renderer.setSize(w, h, false);
  }
  get aspect() { return (this._w || 1) / (this._h || 1); }

  // --- game space to screen space
  at(x, y, h = 0, f = this.viewFloor) { return { X: x, Y: base(f) + depthY(y) + h, Z: zOf(y) }; }
  place(obj, x, y, h = 0, f = this.viewFloor, dz = 0) { const p = this.at(x, y, h, f); obj.position.set(p.X, p.Y, p.Z + dz); }

  // --- camera
  cameraGoal(s, ctx) {
    const a = this.aspect, view = ctx.view, R = this.R || D.wallX(s.zone), floors = s.floors || 1;
    const vfit = (w, h) => Math.max(h, w / a);           // view height that fits w x h world units
    if (view === 'shelf') {
      const f = s.fixtures.find(f => f.id === ctx.viewArg);
      if (f) {
        const w = D.FIXTURES[f.type].w, hh = fxHeight(f.type), p = this.at(f.x + w / 2, f.y + 0.6, 0, fl(f));
        const vh = vfit(w + 2.2, hh * 1.75);
        return { x: p.X + (a > 1 ? vh * a * 0.12 : 0), y: p.Y + hh * 0.5 + (a < 1 ? vh * 0.08 : 0), z: p.Z, h: vh, p: 12 };   // phone: below the row buttons
      }
    }
    if (view === 'till') {
      // the counter, you behind it and the customer in front, left of the till panel (below it on a phone)
      const T = D.TILLS[ctx.viewArg] || D.TILLS[0], vh = vfit(a < 1 ? 3.9 : 6.4, 3.4);
      return { x: T.x + (a < 1 ? 1.0 : 0.6) + (a > 1.2 ? vh * a * 0.17 : 0), y: 0.95 - (a < 1 ? vh * 0.12 : 0), z: 2.7, h: vh, p: 26 };
    }
    if (view === 'title' || view === 'creator') {
      const vh = vfit(a < 1 ? 11 : 19, 8);
      return { x: (a > 1 && view === 'creator' ? 6 : 9.5), y: 1.0 - (a < 1 ? vh * 0.2 : 0), z: 4.6, h: vh, p: PITCH };
    }
    if (view === 'edit' && ctx.plan) {
      const vh = vfit(R + 3, 9) * 1.03;   // the whole floor from high above
      return { x: R / 2, y: base(ctx.floor) - vh * 0.08, z: 4.6, h: vh, p: 62 };
    }
    if (view === 'edit') {
      const fitW = Math.min(R + 1.5, a < 1 ? 7.5 : 18.5), vh = vfit(fitW, 8.5), half = vh * a / 2;   // a phone pans along the shop
      this.editW = vh * a;
      const lo = Math.min(half - 1, R / 2), hi = Math.max(R + 1 - half, R / 2);
      this.editX = clamp(this.editX ?? lo, lo, hi);
      return { x: this.editX, y: base(ctx.floor) - vh * (a < 1 ? 0.26 : 0.17), z: 4.6, h: vh, p: 42 };   // the floor above the catalogue
    }
    // the shop: drag to look around, tap the floor to slide there, pinch / wheel to zoom.
    // No walking keeper to follow: it starts at the door end, and a new floor keeps the same spot along the shop.
    // the whole floor, back wall to front row, between the HUD bars (the target sits low, so the floor rises
    // clear of the bottom buttons); drag pans along the shop and a little in depth
    const vh = vfit(a < 1 ? 6 : 17, a < 1 ? 12.5 : 11.5) * this.zoom;
    const fx = this.free ? this.free.x : HOME_X, fz = this.free ? this.free.z : HOME_Z;
    const g = { x: fx, y: base(ctx.floor) + 1.15 - vh * (a < 1 ? 0.02 : 0.03), z: fz, h: vh, p: PITCH };
    this.clampCam(g, R);
    if (this.free) { this.free.x = g.x; this.free.z = g.z; }
    return g;
  }
  // never show much past the shop's side walls; depth stays between the back wall and the front row
  clampCam(g, R) {
    const hw = g.h * this.aspect / 2, x0 = -1.5, x1 = R + 1.5;
    g.x = x1 - x0 < hw * 2 ? (x0 + x1) / 2 : clamp(g.x, x0 + hw, x1 - hw);
    g.z = clamp(g.z, 2.6, 6.2);
  }
  applyCam() {
    const c = this.cam, d = c.h / (2 * Math.tan(FOV * DEG / 2)), p = c.p * DEG;
    this.camera.aspect = this.aspect;
    this.camera.position.set(c.x, c.y + d * Math.sin(p), c.z + d * Math.cos(p));
    this.camera.lookAt(c.x, c.y, c.z);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
  panWorld(dx, dy) {
    const k = this.cam.h / Math.max(1, this.canvas.clientHeight);
    if (!this.free) this.free = { x: this.cam.x, z: this.cam.z };
    this.free.x -= dx * k; this.free.z -= dy * k * 1.4;
  }
  follow() { this.free = null; }
  // slide the camera along the shop to x (game tiles), keeping the zoom and depth
  lookAt(x) { this.free = { x, z: this.free ? this.free.z : HOME_Z }; }
  turnBy() {}                     // the camera never turns
  resetView() { this.free = null; this.zoom = 1; }
  zoomBy(f) { this.zoom = clamp(this.zoom * f, 0.55, 2.4); }
  panEdit(px) { if (this.editX != null) this.editX += px * (this.editW || 18) / Math.max(1, this.canvas.clientWidth); }

  // --- screen <-> world
  // the camera's ray through a screen point
  rayAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1)), this.camera);
    return this.ray.ray;
  }
  // where a screen point's ray meets the upright plane Z = z (a shelf's face, the belt)
  toPlaneZ(cx, cy, z) {
    const p = this.rayAt(cx, cy).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3());
    return p ? { X: p.x, Y: p.y } : { X: NaN, Y: NaN };
  }
  projectXY(X, Y, Z = 0) {
    const r = this.canvas.getBoundingClientRect(), v = new THREE.Vector3(X, Y, Z).project(this.camera);
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, behind: v.z > 1 };
  }
  // (x, height, depth) on the floor you're looking at, like the 3D view's project(x, y, z)
  project(x, h, y) { const p = this.at(x, y, h); return this.projectXY(p.X, p.Y, p.Z); }
  // the floor tile under a screen point (on the floor in view)
  floorAt(cx, cy) {
    const f = this.viewFloor || 0;
    const p = this.rayAt(cx, cy).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -base(f)), new THREE.Vector3());
    if (!p) return null;
    return { x: p.x, y: clamp(p.z, 1.02, H - 1.02), f };
  }
  pick(cx, cy) {
    this.lastPicked = null;
    const vis = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
    const cands = [...(this.staticPick || []), ...[...this.fixtures.values()].map(F => F.body), ...this.messes.values(), this.cat.body].filter(vis);
    this.rayAt(cx, cy);
    const hits = this.ray.intersectObjects(cands, false);
    if (hits.length) { const best = hits.find(h => h.object.userData.pick)?.object; if (best) { this.lastPicked = best.userData.focus || best; return best.userData.pick; } }
    const f = this.floorAt(cx, cy);
    return f ? { kind: 'floor', ...f } : null;
  }
  // a quick swell on the thing under the pointer, or after a tap (`flash` seconds)
  setFocus(obj, flash = 0) {
    if (this.focus && this.focus.obj !== obj) { this.focus.obj.scale.copy(this.focus.base); this.focus = null; }
    if (!obj) return;
    if (!this.focus) this.focus = { obj, base: obj.scale.clone(), t: 0, until: 0 };
    this.focus.until = flash ? this.t + flash : Infinity;
  }

  // --- the shelf close-up: rows, tags and the guide's pointing hand
  rowGeom(fid, r) {
    const F = this.fixtures.get(fid), R = F && F.model.rows[r];
    if (!R) return null;
    const p = F.g.position;
    return { x0: p.x + R.x0, x1: p.x + R.x1, y: p.y + R.y, hh: 0.34, z: p.z + R.z + 0.08 };
  }
  rowPoint(fid, r) {
    const g = this.rowGeom(fid, r), F = this.fixtures.get(fid);
    if (!g) return null;
    // back into (x, height, depth) for project()
    return [(g.x0 + g.x1) / 2, g.y + 0.12 - base(F.f), g.z];
  }
  pickRow(fid, cx, cy) {
    const F = this.fixtures.get(fid);
    if (!F) return -1;
    const { X, Y } = this.toPlaneZ(cx, cy, F.g.position.z + 0.3);
    let best = -1, bd = Infinity;
    F.rows.forEach((_, r) => {
      const g = this.rowGeom(fid, r);
      if (X < g.x0 - 0.4 || X > g.x1 + 0.4) return;
      const d = Math.abs(Y - (g.y + g.hh / 2));
      if (d < bd) { bd = d; best = r; }
    });
    return bd < 0.6 ? best : -1;
  }
  rowAnchor(fid, r) {
    const g = this.rowGeom(fid, r);
    if (!g) return null;
    return { left: this.projectXY(g.x0 + 0.05, g.y - 0.06, g.z), right: this.projectXY(g.x1 - 0.05, g.y - 0.06, g.z), mid: this.projectXY((g.x0 + g.x1) / 2, g.y + g.hh / 2, g.z) };
  }
  fixtureCenter(fid) { const F = this.fixtures.get(fid); return F ? { x: F.cx, y: F.y + 0.5 } : null; }

  // --- the till close-up
  pickBelt(cx, cy, i) {
    const T = this.tills && this.tills[i];
    if (!T) return -1;
    const { X, Y } = this.toPlaneZ(cx, cy, T.z + 0.2);
    let best = -1, bd = 0.45;
    for (const sp of T.items) {
      if (!sp.visible || sp.userData.belt < 0 || sp.userData.inBag || sp.material.opacity < 0.9) continue;
      const d = Math.hypot(sp.position.x - X, sp.position.y - Y);
      if (d < bd) { bd = d; best = sp.userData.belt; }
    }
    return best;
  }
  pickHand(cx, cy, i) {
    const h = this.tills && this.tills[i] && this.tills[i].hand;
    if (!h || !h.visible || this.paying) return false;
    const p = this.projectXY(h.position.x, h.position.y, h.position.z);
    return Math.hypot(p.x - cx, p.y - cy) < 110;
  }
  payCard(i, done) {
    const T = this.tills[i], h = T.hand, from = h.position.clone();
    const slot = new THREE.Vector3(T.cx + 0.62, T.top + 0.35, T.z + 0.3);
    this.paying = true; T.phase = 'read';
    this.anim(0.75, (u) => {
      const k = easeOut(Math.min(1, u / 0.6));
      h.position.lerpVectors(from, slot, k); h.position.y += Math.sin(k * Math.PI) * 0.25 - (u > 0.6 ? Math.sin((u - 0.6) / 0.4 * Math.PI) * 0.1 : 0);
    }, () => {
      T.phase = 'wait';
      this.anim(0.7, () => {}, () => {
        T.phase = 'ok'; done();
        const at = h.position.clone();
        this.anim(0.5, (u) => { h.position.lerpVectors(at, from, easeOut(u)); h.material.opacity = 1 - u * 0.6; }, () => { h.visible = false; h.material.opacity = 1; this.paying = false; T.phase = ''; });
      });
    });
  }
  payCash(i, done) {
    const T = this.tills[i], h = T.hand, from = h.position.clone(), to = new THREE.Vector3(T.cx - 0.3, T.top + 0.2, T.z + 0.3);
    this.paying = true;
    const s0 = h.scale.clone();
    this.anim(0.7, (u) => {
      const e = easeOut(u);
      h.position.lerpVectors(from, to, e); h.position.y += Math.sin(u * Math.PI) * 0.3;
      h.scale.set(s0.x * (1 - 0.6 * u), s0.y * (1 - 0.6 * u), 1); h.material.rotation = u * 1.2;
    }, () => { h.material.rotation = 0; this.paying = false; done(); });
  }
  anim(dur, step, end) { this.anims.push({ t: 0, dur, step, end }); }
  // where a belt item / the customer's money is, as (x, height, depth) for the guide's pointing hand
  beltPoint(i, k) { const sp = this.tills?.[i]?.items[k]; return sp && sp.visible ? this.backTo(sp.position) : null; }
  handPoint(i) { const h = this.tills?.[i]?.hand; return h && h.visible ? this.backTo(h.position) : null; }
  backTo(p) { return [p.x, p.y - base(this.viewFloor), p.z]; }

  // --- events from the sim
  event(ev, s) {
    if (ev.type === 'stock') { const F = this.fixtures.get(ev.f); if (F) F.bump = { r: ev.r, t: 0 }; }
  }
  noteScrub(x, y) { (this.scrubs ||= []).push({ x, y, t: this.t }); if (this.scrubs.length > 12) this.scrubs.shift(); }
  floatText(x, y, text, color, h = 1.4) {
    const s = tag(0.36); setTag(s, label(text, color, 'rgba(255,253,248,.92)'), 0.36);
    const p = this.at(x, y, h); s.position.set(p.X, p.Y, p.Z); this.scene.add(s);
    this.floats.push({ s, t: 0, y0: p.Y });
  }
  puff(X, Y, Z) {
    let p = this.puffs.find(q => !q.visible);
    if (!p) { if (this.puffs.length > 24) return; p = board(puffTex(), 0.2, 0.14, { center: true }); this.scene.add(p); this.puffs.push(p); }
    p.position.set(X, Y, Z); p.userData.life = 0.4; p.visible = true;
  }

  // ---------------------------------------------------------------- every frame
  update(s, ctx, dt) {
    this.t += dt; this._dt = dt;
    this.resize();
    this.viewFloor = ctx.floor || 0;
    this.buildShop(s);
    const t = this.t, view = ctx.view;
    const goal = this.cameraGoal(s, ctx), k = ctx.snap || !this.camReady ? 1 : 1 - Math.exp(-dt * 6);
    this.camReady = true;
    for (const q of ['x', 'y', 'z', 'h', 'p']) this.cam[q] += (goal[q] - this.cam[q]) * k;
    this.floorGroups.forEach((g, f) => { g.visible = f === this.viewFloor; });
    this.applyCam();

    // sky: evening, weather, clouds
    const tt = s.phase === 'open' ? s.time / D.DAY_LEN : s.phase === 'closed' ? 0 : 1, eve = Math.max(0, (tt - 0.6) / 0.4);
    const wx = s.weather || 'sunny';
    this.scene.background.set(wx === 'rain' ? '#a9b9c9' : wx === 'cloudy' ? '#c9d7e2' : '#bfe3f2').lerp(new THREE.Color('#f2b79c'), eve * 0.7);
    const top = WALL_H + 4;
    for (const c of this.clouds) {
      c.visible = c.userData.k < (wx === 'sunny' ? 3 : 6);
      c.position.x += dt * c.userData.speed * (wx === 'rain' ? 1.6 : 1);
      if (c.position.x > (this.R || 20) + 20) c.position.x = -20;
      c.position.y = top + (c.userData.k % 3) * 1.3;
      c.material.color.set(wx === 'rain' ? '#aab5c2' : '#ffffff');
    }
    setTag(this.nameSign, label(`☀️ ${s.shopName || 'Sunny Aisles'}`, '#7a4a10', '#ffe9b8'), 0.55);
    setTag(this.openSign, s.phase === 'open' ? label('OPEN', '#ffffff', '#4caf7d') : label('CLOSED', '#ffffff', '#e86c6c'), 0.32);
    this.openSign.position.set(0.2, 2.95, this.doorZ); this.openSign.visible = this.viewFloor === 0;

    // lights: a dim blue shop until someone flips the switch
    const lit = s.lights ? 1 : 0;
    this.lit = (this.lit ?? lit) + (lit - (this.lit ?? lit)) * Math.min(1, dt * 5);
    if (!this.shade) {   // a dusky veil over the whole view, carried by the camera
      this.shade = rect('#1d2440', 50, 50, 0.3, QUAD_C); this.shade.material.depthTest = false; this.shade.renderOrder = 18;
      this.shade.position.set(0, 0, -1); this.camera.add(this.shade);
    }
    this.shade.visible = this.lit < 0.99;
    this.shade.material.opacity = 0.36 * (1 - this.lit);
    show(this.switch, switchTex(!!s.lights), 0.33, false, 0.22);
    if (!s.lights && (s.phase === 'closed' || s.phase === 'after') && view === 'world') { setTag(this.switchLabel, label('💡 Lights', '#7a4a10', '#ffe27a'), 0.3); this.switchLabel.position.set(D.LIGHT_SWITCH.x + 0.5, 1.75 + Math.sin(t * 4) * 0.05, WALL_Z + 0.1); }
    else this.switchLabel.visible = false;

    // pallet, stockroom, baskets, cat bowl
    this.palletBoxes.forEach((b, i) => { b.visible = i < s.pallet.length; });
    if (s.pallet.length && view === 'world') { setTag(this.palletLabel, label(`📦 ${s.pallet.length} at the door!`, '#7a4a10', '#ffe27a'), 0.32); this.palletLabel.position.set(D.PALLET.x + 0.7, 1.6 + Math.sin(t * 4) * 0.05, D.PALLET.y + 0.5); }
    else this.palletLabel.visible = false;
    setTag(this.stockLabel, label(`${s.stock.length}/${D.UPGRADES.storage.levels[s.up.storage]} boxes`), 0.26);
    this.stockLabel.position.set(D.STOCKROOM_DOOR.x + 0.45, 2.5, WALL_Z + 0.1);
    this.stockLabel.visible = view === 'world' && this.viewFloor === 0;
    this.baskets.visible = (s.basketsOut || 0) < 5;
    for (const c of this.bowl.children) if (c.userData.food) c.visible = !!s.cat.fed;

    this.updateMesses(s, dt);
    this.syncFixtures(s, ctx, dt);
    s.tills.forEach((st, i) => this.updateTill(s, st, i, dt, view === 'till' && ctx.viewArg === i));
    this.updateTruck(s, dt);
    this.updateChars(s, ctx, dt);
    this.updateCat(s, dt);

    // the edge of the shop and the next extension
    const ex = D.EXPANSIONS[s.zone];
    if (ex && view === 'edit') { setTag(this.expandSign, label(`🏗️ Expand → ${ex.name}`, '#7a4a10', '#ffe27a'), 0.42); this.expandSign.position.set(this.R - 1, base(ctx.floor) + 3.4, 3); }
    else this.expandSign.visible = false;

    // build mode: the ghost, the selection, the rows you can build in
    this.updateEdit(s, ctx, t);

    // where you're walking to, the hint arrow, the row you're filling
    if (ctx.dest && view === 'world') { this.ring.visible = true; this.place(this.ring, ctx.dest[0] + 0.5, ctx.dest[1] + 0.5, 0, ctx.floor, 0.01); this.ring.scale.set(0.9 + Math.sin(t * 6) * 0.06, 0.34, 1); }
    else this.ring.visible = false;
    if (ctx.hint && view === 'world') { this.arrow.visible = true; const p = this.at(ctx.hint.x, ctx.hint.y, 0, ctx.floor); this.arrow.position.set(p.X, p.Y + Math.min(2.6, ctx.hint.h * 0.95) + Math.sin(t * 5) * 0.08, p.Z); }
    else this.arrow.visible = false;
    if (view === 'shelf' && ctx.selRow != null) {
      const g = this.rowGeom(ctx.viewArg, ctx.selRow);
      if (g) { this.rowGlow.visible = true; this.rowGlow.scale.set(g.x1 - g.x0 + 0.2, 0.07, 1); this.rowGlow.position.set((g.x0 + g.x1) / 2, g.y - 0.07, g.z + 0.5); this.rowGlow.material.opacity = 0.45 + 0.25 * Math.sin(t * 4); }
      else this.rowGlow.visible = false;
    } else this.rowGlow.visible = false;

    // focus swell
    const F = this.focus;
    if (F && (view !== 'world' || this.t > F.until || !F.obj.parent)) { F.obj.scale.copy(F.base); this.focus = null; }
    if (this.focus) { const f = this.focus; f.t += dt; const pop = Math.min(1, f.t / 0.12) * (0.6 + 0.4 * Math.sin(f.t * 7)); f.obj.scale.set(f.base.x * (1 + 0.04 * pop), f.base.y * (1 + 0.04 * pop), 1); }

    // animations, dust, floating texts
    for (let i = this.anims.length - 1; i >= 0; i--) { const a = this.anims[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.step(u); if (u >= 1) { this.anims.splice(i, 1); a.end && a.end(); } }
    for (const p of this.puffs) {
      if (!p.visible) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) { p.visible = false; continue; }
      const q = 1 - p.userData.life / 0.4, r = 0.12 + q * 0.16;
      p.material.opacity = 0.55 * (1 - q); p.scale.set(r, r * 0.7, 1); p.position.y += dt * 0.15;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.t += dt;
      if (f.t > 1.8) { this.scene.remove(f.s); this.floats.splice(i, 1); continue; }
      const u = Math.min(1, f.t / 0.35), pop = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
      if (!f.w0) { f.w0 = f.s.scale.x; f.h0 = f.s.scale.y; }
      f.s.scale.set(f.w0 * pop, f.h0 * pop, 1); f.s.position.y = f.y0 + Math.sqrt(f.t) * 0.55;
      f.s.material.opacity = Math.min(1, 3.2 - f.t * 1.8);
    }
    this.renderer.render(this.scene, this.camera);
  }

  updateMesses(s, dt) {
    const seen = new Set();
    for (const m of s.mess) {
      seen.add(m.id);
      let o = this.messes.get(m.id);
      if (!o) { o = flat(board(messTex(m.type), 0.9, 0.6, { center: true })); o.userData.pick = { kind: 'mess', id: m.id }; o.userData.suds = []; this.scene.add(o); this.messes.set(m.id, o); }
      const f = fl(m);
      this.place(o, m.x + 0.5, m.y + 0.5, 0.02, f);
      o.visible = f === this.viewFloor;
      const k = 0.6 + m.hp * 0.15; o.scale.set(0.9 * k, 0.6 * k, 1);
      const scrubbing = this.scrubs && this.scrubs.some(q => this.t - q.t < 0.7 && Math.abs(q.x - (m.x + 0.5)) < 0.4 && Math.abs(q.y - (m.y + 0.5)) < 0.4);
      if (scrubbing) this.puff(o.position.x + (Math.random() - 0.5) * 0.6, o.position.y + 0.1, o.position.z + 0.2);
    }
    for (const [id, o] of this.messes) if (!seen.has(id)) { this.scene.remove(o); this.messes.delete(id); }
  }

  syncFixtures(s, ctx, dt) {
    const seen = new Set(), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3();
    this.packs.begin();
    for (const f of s.fixtures) {
      seen.add(f.id);
      let F = this.fixtures.get(f.id);
      const def = D.FIXTURES[f.type];
      if (!F || F.type !== f.type) {
        if (F) this.scene.remove(F.g);
        const m = buildFixtureModel(f.type), g = new THREE.Group();
        g.add(m.group, blobShadow(def.w * 1.05, 1.1));
        const body = pickBox(def.w, m.h, 0.95); body.userData.pick = { kind: 'fixture', id: f.id }; body.userData.focus = g; g.add(body);
        F = { g, body, type: f.type, model: m, h: m.h, sign: tag(0.28) };
        g.add(F.sign);
        this.scene.add(g); this.fixtures.set(f.id, F);
      }
      const ff = fl(f), w = def.w;
      F.f = ff; F.y = f.y; F.cx = f.x + w / 2;
      const p = this.at(f.x + w / 2, f.y + 0.5, 0, ff);
      F.g.position.set(p.X, p.Y, p.Z);
      F.g.visible = ff === this.viewFloor;
      if (F.bump) F.bump.t += dt;
      // the goods: little packs standing along each row, as many as are left (up to what fits), drawn in batches
      F.g.updateMatrixWorld(true);
      if (F.g.visible) f.rows.forEach((row, ri) => {
        const R = F.model.rows[ri]; if (!R || !row.p) return;
        const sz = row.p ? D.sizeOf(row.p) : null, ph = sz ? Math.min(0.34, 0.17 + sz.h * 0.22) : 0.24;
        const cols = Math.max(1, Math.min(10, Math.floor((R.x1 - R.x0) / (ph * 0.74 + 0.035))));
        const shown = row.p ? Math.min(cols, row.n) : 0;
        SC.set(ph * 0.74, ph, Math.min(0.16, ph * 0.45));
        for (let k = 0; k < shown; k++) {
          const b = F.bump && F.bump.r === ri && F.bump.t < 0.25 && k === shown - 1 ? Math.sin(F.bump.t / 0.25 * Math.PI) * 0.06 : 0;
          P.set(R.x0 + (k + 0.5) * (R.x1 - R.x0) / cols, R.y + b, R.z);
          this.packs.add(row.p, M.compose(P, Q, SC).premultiply(F.g.matrixWorld));
        }
      });
      // the name card over it (not in its own close-up)
      const firstP = f.rows.find(r => r.p);
      const name = f.name || (firstP ? D.PRODUCT_BY_ID[firstP.p].name : def.name);
      if (ctx.view === 'world' || ctx.view === 'edit') { setTag(F.sign, label(name, '#5a3d2e', '#fff7ee'), 0.26); F.sign.position.set(0, F.h + 0.25, 0.3); }
      else F.sign.visible = false;
    }
    for (const [id, F] of this.fixtures) if (!seen.has(id)) { this.scene.remove(F.g); this.fixtures.delete(id); }
    this.packs.end();
    const seenD = new Set();
    for (const d of s.decor) {
      seenD.add(d.id);
      let o = this.decor.get(d.id);
      if (!o || o.userData.type !== d.type) {
        if (o) this.scene.remove(o);
        o = new THREE.Group(); o.add(buildDecorModel(d.type)); o.userData.type = d.type;
        const pb = pickBox(D.DECOR[d.type].w * 0.9, d.type === 'rug' ? 0.1 : 1.2, 0.8); pb.userData.pick = { kind: 'decor', id: d.id }; pb.userData.focus = o; o.add(pb);
        this.scene.add(o); this.decor.set(d.id, o);
      }
      this.place(o, d.x + D.DECOR[d.type].w / 2, d.y + 0.5, 0, fl(d));
      o.visible = fl(d) === this.viewFloor;
    }
    for (const [id, o] of this.decor) if (!seenD.has(id)) { this.scene.remove(o); this.decor.delete(id); }
  }

  updateTill(s, st, i, dt, focused) {
    const T = this.tills[i];
    const locked = !st.open;
    T.model.visible = true;
    if (locked) { setTag(T.lock, label(`🔒 Till ${i + 1} · ${D.peso(D.TILLS[i].cost, false)}`, '#8a7566'), 0.3); } else T.lock.visible = false;
    // the screen: the total while serving
    if (!locked && st.stage !== 'idle' && (focused || s.phase === 'open')) {
      const txt = T.phase === 'ok' ? 'Approved ✓' : T.phase === 'wait' ? 'Processing…' : D.peso(st.total);
      setTag(T.screen, label(txt, '#2f4858', '#d9f5e8'), focused ? 0.24 : 0.3);
    } else T.screen.visible = false;
    // the till's own cashier, when you're not on it
    T.staff.root.visible = st.staff && !st.op;
    if (T.staff.root.visible) { const c = D.tillCashier(D.TILLS[i]); T.staff.update(dt, { x: c.x, y: c.y, f: 0, fx: 1, fy: 0.7, instant: true }, this); this.place(T.staff.root, c.x, c.y, 0, 0, 0.3); }
    // belt items: lined up on the counter, then a hop into the bag once scanned
    const belt = st.belt || [];
    while (T.items.length < belt.length) { const sp = makePack(); sp.userData.belt = -1; this.scene.add(sp); T.items.push(sp); }
    const unscanned = belt.map((b, k) => (b.sc ? -1 : k)).filter(k => k >= 0);
    const bagged = belt.map((b, k) => [b, k]).filter(([b]) => b.sc).map(([, k]) => k);
    const gap = Math.min(0.26, 0.75 / Math.max(1, unscanned.length));
    const ph = focused ? 0.28 : 0.24, zc = T.z + 0.02;
    T.items.forEach((sp, k) => {
      const b = belt[k];
      if (!b) { sp.visible = false; sp.userData.belt = -1; return; }
      setPack(sp, b.p, ph);
      sp.userData.belt = k;
      if (sp.userData.fresh !== st.cust) { sp.userData.fresh = st.cust; sp.userData.hop = null; sp.userData.inBag = false; sp.position.set(T.cx + 1.2, T.top, zc); }
      if (b.sc) {
        const j = bagged.indexOf(k), rest = new THREE.Vector3(T.cx - 0.12 + ((j % 3) - 1) * 0.06, T.top + 0.12, zc + 0.05);
        if (!sp.userData.inBag) {
          if (!sp.userData.hop) sp.userData.hop = { t: 0, from: sp.position.clone() };
          const hp = sp.userData.hop; hp.t += dt;
          const u = Math.min(1, hp.t / 0.38);
          sp.position.lerpVectors(hp.from, rest, u); sp.position.y += Math.sin(u * Math.PI) * 0.45;
          if (u >= 1) { sp.userData.inBag = true; T.pop = 1; }
        } else sp.position.copy(rest);
        sp.visible = !sp.userData.inBag;
        return;
      }
      const gx = T.cx + 0.12 + unscanned.indexOf(k) * gap, kk = Math.min(1, dt * 8);   // first in line by the scanner
      sp.position.x += (gx - sp.position.x) * kk; sp.position.y += (T.top - sp.position.y) * kk; sp.position.z = zc;
      sp.visible = true;
    });
    T.bag.visible = !!st.cust && st.stage !== 'idle';
    T.pop = Math.max(0, (T.pop || 0) - dt * 4);
    const wob = Math.sin((1 - T.pop) * Math.PI * 2) * T.pop * 0.12;
    if (T.bag.visible) T.bag.scale.setScalar(1 + wob);
    // the customer holds out their note (or card)
    const cust = st.cust != null && this.chars.get('c' + st.cust);
    if (this.paying && T.hand.visible) { /* animating */ }
    else if (cust && st.stage === 'pay') {
      const card = st.method === 'card';
      setTag(T.hand, card ? cardTex() : cashFanTex(st.given), card ? (focused ? 0.22 : 0.2) : (focused ? 0.34 : 0.3));
      T.hand.position.set(cust.root.position.x - 0.45, T.top + 0.35 + Math.sin(this.t * 5) * 0.03, T.z + 0.3);
      T.hand.material.rotation = Math.sin(this.t * 3) * 0.08;
    } else T.hand.visible = false;
  }

  updateTruck(s, dt) {
    const STOP = -4.2, LEAD = 4.5;
    const pend = s.deliveries.length ? Math.min(...s.deliveries.map(d => d.t)) : null;
    const pal = s.pallet.length;
    if (this.lastPallet == null) this.lastPallet = pal;
    const arrived = pal > this.lastPallet;
    this.lastPallet = pal;
    const T = this.truck;
    if (arrived) { if (this.truckState !== 'coming' && this.truckState !== 'parked') T.position.x = STOP; this.truckState = 'parked'; this.truckT = 1.6; }
    else if (pend != null && pend < LEAD && (this.truckState === 'away' || this.truckState === 'leaving')) { if (this.truckState === 'leaving') T.position.x = -34; this.truckState = 'coming'; }
    const x0 = T.position.x;
    if (this.truckState === 'coming') { if (pend == null) { this.truckState = 'parked'; this.truckT = 1; } else { const k = Math.min(1, pend / LEAD); T.position.x = STOP - 30 * k * k; } }
    else if (this.truckState === 'parked') { T.position.x += (STOP - T.position.x) * Math.min(1, dt * 6); this.truckT -= dt; if (this.truckT <= 0 && !(pend != null && pend < LEAD)) { this.truckState = 'leaving'; this.truckV = 0; } }
    else if (this.truckState === 'leaving') { this.truckV = Math.min(12, (this.truckV || 0) + dt * 6); T.position.x += dt * this.truckV; if (T.position.x > (this.R || W) + 30) this.truckState = 'away'; }
    T.visible = this.truckState !== 'away';
    T.position.y = (Math.abs(T.position.x - x0) > 0.001 ? Math.abs(Math.sin(this.t * 18)) * 0.03 : 0);
  }

  // Everyone who walks: where they are (with the climb up or down the stairs), which way they face, and what floats over them.
  charPos(c) {
    const f = fl(c);
    if (c._via && c._climb != null) {
      const to = c._via.f || 0, u = clamp(1 - c._climb / D.CLIMB_TIME, 0, 1), up = to > f;
      const lo = up ? f : to, hi = up ? to : f, k = up ? u : 1 - u;
      const x = D.STAIRS.x + 0.1 + k * 1.9, y0 = D.STAIRS.y + 0.6;
      return { x, y: y0, f: lo, lift: (base(hi) - base(lo)) * k, climbing: up ? 1 : -1 };
    }
    return { x: c.x, y: c.y, f };
  }
  drawChar(id, look, o, dt) {
    let ch = this.chars.get(id);
    if (!ch) { ch = new Char(look()); this.chars.set(id, ch); this.scene.add(ch.root); }
    ch.alive = true;
    ch.update(dt, o, this);
    const p = this.at(ch.px, ch.py, 0, o.f);
    ch.root.position.set(p.X, p.Y + (o.lift || 0), p.Z + 0.05);
    ch.root.visible = (o.f || 0) === this.viewFloor && (o.lift || 0) < 1.2;   // one floor in view; a climb leaves it
    return ch;
  }
  updateChars(s, ctx, dt) {
    const { me, selfPos, solo, view } = ctx;
    for (const ch of this.chars.values()) ch.alive = false;
    for (const c of s.customers) {
      const pos = this.charPos(c);
      const atTill = c.state === 'atTill' || c.state === 'queue';   // in line: turned to the cashier, three-quarters to us
      const ch = this.drawChar('c' + c.id, () => customerLook(c), { ...pos, fx: atTill ? -1 : c.fx, fy: atTill ? 0.7 : c.fy, basket: !!c.hasBasket && c.state !== 'atTill' }, dt);
      let bub = null;
      if (c.emoteT > 0 && c.emote) bub = c.emote;
      else if (['toShelf', 'pick', 'toEmpty', 'waitStock'].includes(c.state) && c.list[c.idx]) bub = 'P:' + c.list[c.idx].p;
      else if (c.state === 'queue' || c.state === 'atTill') bub = c.mood < 35 ? '😠' : c.mood < 55 ? '😐' : null;
      const hh = ch.set ? ch.set.h : CHAR_H;
      if (bub && !(view === 'till' && c.state === 'atTill')) { setTag(ch.bubble, bub.startsWith('P:') ? bubbleProd(bub.slice(2)) : bubbleTex(bub), 0.6); ch.bubble.position.set(0, hh + 0.45, 0); } else ch.bubble.visible = false;
      if (c.reg && view !== 'till') {
        const h = Math.min(D.MAX_HEARTS, Math.floor((s.friends[c.reg] || 0) / D.HEART_XP));
        setTag(ch.tag, label(`${c.reg} ${h ? '💛'.repeat(h) : '🤍'}`, '#7a4a10', '#fff1c8'), 0.24);
        ch.tag.position.set(0, ch.bubble.visible ? hh + 0.95 : hh + 0.15, 0);
      } else ch.tag.visible = false;
      const showMood = view === 'world' && c.state !== 'leave' && c.state !== 'gone' && c.state !== 'toBaskets';
      if (showMood) { setTag(ch.mood, moodTex(c.mood), 0.24); ch.mood.position.set(0, ch.tag.visible ? (ch.bubble.visible ? hh + 1.2 : hh + 0.4) : ch.bubble.visible ? hh + 0.95 : hh + 0.15, 0); }
      else ch.mood.visible = false;
    }
    for (const p of Object.values(s.players)) {
      // No walking keeper: a player is drawn only where they're busy. Behind the till they're working, or
      // (a friend) in front of the shelf they have open, with their name tag, so you can see it's taken.
      const isMe = p.id === me, ti = s.tills.findIndex(t => t.op === p.id);
      const sh = !isMe && p.using != null ? s.fixtures.find(f => f.id === p.using) : null;
      let at = null;
      if (ti >= 0 && D.TILLS[ti]) { const c = D.tillCashier(D.TILLS[ti]); at = { x: c.x, y: c.y, f: 0, fx: 1, fy: 0.7 }; }
      else if (sh) { const c = fixtureCenter(sh); at = { x: c.x, y: sh.y + 1.5, f: fl(sh), fx: 0, fy: -1 }; }
      if (!at) { const old = this.chars.get(p.id); if (old) old.root.visible = false, old.alive = true; continue; }
      const ch = this.drawChar(p.id, () => playerLook(p.look, p.color), { ...at, instant: true, carry: false }, dt);
      ch.root.visible = ch.root.visible && !(isMe && view === 'shelf');   // out of the way of the rows and their price tags
      if (p.emote) { setTag(ch.bubble, bubbleTex(p.emote), 0.6); ch.bubble.position.set(0, CHAR_H + 0.45, 0); } else ch.bubble.visible = false;
      if (!solo) { setTag(ch.tag, label(p.name, '#ffffff', p.color || '#e8775a'), 0.26); ch.tag.position.set(0, ch.bubble.visible ? CHAR_H + 0.95 : CHAR_H + 0.18, 0); } else ch.tag.visible = false;
    }
    const anyOp = s.tills.some(t => t.op);
    for (const [role, w] of Object.entries(s.staff || {})) {
      if (!w) continue;
      const st = D.STAFF[role], pos = this.charPos(w);
      const ch = this.drawChar('w' + role, () => staffLook(role), { ...pos, fx: w.fx, fy: w.fy, carry: !!(w.carry && w.carry.length) && role === 'porter' }, dt);
      ch.root.visible = ch.root.visible && (role !== 'bagger' || (anyOp && view !== 'till'));
      setTag(ch.tag, label(`${st.icon} ${w.name || st.name}`, '#ffffff', st.color), 0.22);
      ch.tag.position.set(0, CHAR_H + 0.15, 0);
      const busy = role === 'janitor' && w.task ? '🧽' : role === 'stocker' && w.carry ? 'P:' + w.carry[0].p : null;
      if (busy) { setTag(ch.bubble, busy.startsWith('P:') ? bubbleProd(busy.slice(2)) : bubbleTex(busy), 0.45); ch.bubble.position.set(0, CHAR_H + 0.6, 0); } else ch.bubble.visible = false;
    }
    // in a shelf close-up, nobody stands between you and the shelf
    const SF = view === 'shelf' && this.fixtures.get(ctx.viewArg);
    if (SF) { const hw = D.FIXTURES[SF.type].w / 2 + 0.6; for (const ch of this.chars.values()) if (ch.root.visible && ch.py > SF.y + 0.4 && Math.abs(ch.px - SF.cx) < hw) ch.root.visible = false; }
    for (const [id, ch] of this.chars) if (!ch.alive) { this.scene.remove(ch.root); this.chars.delete(id); }
  }
  updateCat(s, dt) {
    const cat = s.cat, C = this.cat;
    const ox = C.px, oy = C.py;
    if (C.px == null || Math.hypot(C.px - cat.x, C.py - cat.y) > 3) { C.px = cat.x; C.py = cat.y; }
    else { const k = 1 - Math.exp(-dt * 14); C.px += (cat.x - C.px) * k; C.py += (cat.y - C.py) * k; }
    const mx = ox == null ? 0 : C.px - ox, moving = Math.hypot(mx, ox == null ? 0 : C.py - oy) > 0.001;
    if (Math.abs(mx) > 0.0005) C.dir = mx > 0 ? 1 : -1;
    else if (!moving && Math.abs(cat.fx) > 0.1) C.dir = cat.fx > 0 ? 1 : -1;
    C.step = (C.step || 0) + (moving ? dt / 0.16 : 0);
    const pose = moving ? 'walk' : cat.state === 'nap' ? 'nap' : 'sit';
    if (moving && ox != null) C.yaw = Math.atan2(C.px - ox, C.py - oy);
    this.catModel.update(dt, pose, C.yaw ?? 0.5);
    const p = this.at(C.px, C.py, 0, 0);
    C.root.position.set(p.X, p.Y, p.Z + 0.05);
    C.root.visible = this.viewFloor === 0;   // Mochi lives downstairs
    if (!cat.fed && s.phase !== 'summary' && C.root.visible) { setTag(this.catBubble, bubbleTex('🍽️'), 0.5); this.catBubble.position.set(p.X, p.Y + 1.05 + Math.sin(this.t * 3) * 0.04, p.Z); }
    else this.catBubble.visible = false;
  }

  updateEdit(s, ctx, t) {
    const view = ctx.view, ghost = view === 'edit' ? ctx.ghost : null;
    if (!this.rowBands) {
      this.rowBands = ['back', 'island', 'front'].map(() => flat(rect('#4caf7d', 1, 0.95, 0.12, QUAD_C)));
      for (const b of this.rowBands) { b.visible = false; this.scene.add(b); }
    }
    // the rows you can build in glow; with something picked, only the rows it fits
    const gdef = ghost && ghost.kind === 'fixture' ? D.FIXTURES[ghost.type] : null;
    ['back', 'island', 'front'].forEach((row, i) => {
      const b = this.rowBands[i];
      b.visible = view === 'edit' && !ctx.plan && (!gdef || gdef.fits.includes(row));
      if (!b.visible) return;
      const y = D.ROW_Y[row];
      b.scale.set(D.buildMaxX(s.zone), 0.95, 1);
      b.position.set(1 + D.buildMaxX(s.zone) / 2, base(ctx.floor) + 0.015, y + 0.5);
      b.material.opacity = 0.1 + 0.05 * Math.sin(t * 3);
    });
    this.ghost.visible = false;
    if (ghost && ghost.x != null) {
      const isD = ghost.kind === 'decor', def = (isD ? D.DECOR : D.FIXTURES)[ghost.type], key = ghost.kind + ':' + ghost.type;
      if (!this.ghostMat) this.ghostMat = new THREE.MeshBasicMaterial({ color: '#9be3b8', transparent: true, opacity: 0.55, depthWrite: false });
      if (this.ghostKey !== key) {
        if (this.ghost3) this.scene.remove(this.ghost3);
        this.ghost3 = isD ? buildDecorModel(ghost.type) : buildFixtureModel(ghost.type).group;
        this.ghost3.traverse((c) => { if (c.isMesh) { if (c.userData.ink) c.visible = false; else c.material = this.ghostMat; } });
        this.scene.add(this.ghost3); this.ghostKey = key;
      }
      this.ghost3.visible = true;
      this.place(this.ghost3, ghost.x + def.w / 2, ghost.y + 0.5, 0, ctx.floor);
      this.ghostMat.color.set(ghost.ok ? '#9be3b8' : '#ff9b9b');
      this.ghostMat.opacity = 0.45 + 0.15 * Math.sin(t * 6);
    } else if (this.ghost3) this.ghost3.visible = false;
    if (view === 'edit' && ctx.editSel) {
      const isD = ctx.editSel.kind === 'decor', o = (isD ? s.decor : s.fixtures).find(d => d.id === ctx.editSel.id);
      const obj = o && (isD ? this.decor.get(o.id) : this.fixtures.get(o.id)?.g);
      if (obj) {
        this.selBox.visible = true;
        const w = (isD ? D.DECOR : D.FIXTURES)[o.type].w + 0.3;
        this.selBox.rotation.x = -Math.PI / 2;
        this.selBox.scale.set(w, 1.25, 1); this.selBox.position.set(obj.position.x, obj.position.y + 0.02, obj.position.z + 0.62);
        this.selBox.material.opacity = 0.18 + 0.12 * Math.sin(t * 5);
      } else this.selBox.visible = false;
    } else this.selBox.visible = false;
  }
}
