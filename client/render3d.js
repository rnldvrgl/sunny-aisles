// three.js renderer: a cozy shop diorama with a follow camera and close-up views
// (shelf, till, edit). Everything is built from code — no model files.
import * as THREE from 'three';
import * as D from '../shared/data.ts';
import { floorView } from '../shared/sim.ts';
import { productCanvas } from './art.js';
import { sprCanvas, hasSpr, sprScale } from './sheet.js';
import { drawChibi, drawCat, PROPS, ART, SKIN, HAIR_COLORS, EYE_COLORS, CW, CH } from './sprites.js';

const { W, H } = D;
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
const WALL_H = 3.2;

// ---------------------------------------------------------------- helpers
// Cel shading: three soft light bands instead of smooth gradients (anime look).
const TOON = (() => {
  const t = new THREE.DataTexture(new Uint8Array([190, 232, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const matCache = new Map();
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({ color, gradientMap: TOON, ...opts }));
  return matCache.get(k);
}
function mesh(geo, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, opts) : color);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Ink outline: a slightly bigger back-faced copy in dark brown, like a drawn line.
const INK_MAT = new THREE.MeshBasicMaterial({ color: '#5a3d2e', side: THREE.BackSide });
const INK_T = 0.016;
function hull(m, geo) {
  const h = new THREE.Mesh(geo, INK_MAT);
  h.userData.hull = true; h.castShadow = false; h.receiveShadow = false; h.raycast = () => {};
  m.add(h);
  return m;
}
function box(w, h, d, c, x, y, z, o) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
  if (o && o.transparent) return m;
  const t = Math.min(INK_T, Math.min(w, h, d) * 0.35 + 0.004);
  return hull(m, new THREE.BoxGeometry(w + t * 2, h + t * 2, d + t * 2));
}
function cyl(rt, rb, h, c, x, y, z, o, seg = 18) {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, o);
  if ((o && o.transparent) || Math.max(rt, rb) < 0.02) return m;
  return hull(m, new THREE.CylinderGeometry(rt + INK_T, rb + INK_T, h + INK_T * 2, seg));
}

const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.aspect = w / h;
  texCache.set(key, t);
  return t;
}
export const emojiTex = (e) => canvasTex('e:' + e, 128, 128, (g) => {
  g.font = `100px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 72);
});
// Product package drawings (from art.js) as textures.
function productTex(id) {
  const k = 'p:' + id;
  if (!texCache.has(k)) { const t = new THREE.CanvasTexture(productCanvas(id)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.aspect = 1; texCache.set(k, t); }
  return texCache.get(k);
}
const bubbleProd = (id) => canvasTex('bp:' + id, 128, 148, (g) => {
  g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(90,61,46,.45)'; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 62, 54, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(48, 108); g.lineTo(64, 140); g.lineTo(80, 108); g.fill();
  g.drawImage(productCanvas(id), 22, 20, 84, 84);
});
const CAT_COLORS = { pantry: '#e8a35a', snacks: '#f39a4a', sweets: '#ff8fb1', drinks: '#5fb3e6', dairy: '#6fb7d8', produce: '#6bbf5a', bakery: '#c98a4a', frozen: '#7fc8ef' };
// A wooden-framed aisle sign hanging from the ceiling on two strings.
function signTex(cat, prodId, label) {
  return canvasTex('sign:' + cat + ':' + prodId + ':' + (label || ''), 384, 112, (g, w, h) => {
    const col = CAT_COLORS[cat] || '#e8a35a';
    g.fillStyle = col; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill();
    if (prodId) g.drawImage(productCanvas(prodId), 22, 12, 88, 88);
    g.fillStyle = '#5a3d2e'; g.font = '600 50px Fredoka, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    const text = label || D.CATS[cat].name, room = prodId ? 250 : w - 50;
    g.font = '600 50px Fredoka, sans-serif';
    const tw = g.measureText(text).width; if (tw > room) g.font = `600 ${Math.floor(50 * room / tw)}px Fredoka, sans-serif`;
    g.fillText(text, prodId ? 236 : w / 2, h / 2 + 3);
  });
}
const bubbleTex = (e) => canvasTex('b:' + e, 128, 148, (g) => {
  g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(74,59,50,.25)'; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 62, 54, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(48, 108); g.lineTo(64, 140); g.lineTo(80, 108); g.fill();
  g.font = `64px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 66);
});
// Labels hold changing text (sale amounts, box counts, hearts), so they live in a small LRU: an evicted
// texture is disposed, and three.js re-uploads it if a sprite is still showing it.
const labelCache = new Map();
const LABEL_CAP = 160;
document.fonts?.ready.then(() => { for (const t of labelCache.values()) t.dispose(); labelCache.clear(); });

function label(text, fg = '#5a4636', bg = 'rgba(255,250,240,.96)') {
  const k = `L:${text}|${fg}|${bg}`;
  const hit = labelCache.get(k);
  if (hit) { labelCache.delete(k); labelCache.set(k, hit); return hit; }
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `600 44px Fredoka, ${EMOJI_FONT}, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 48, h = 72;
  c.width = w; c.height = h;
  g.font = font;
  // soft drop shadow, paper fill, warm outline
  g.fillStyle = 'rgba(90,60,40,.18)';
  g.beginPath(); g.roundRect(4, 8, w - 8, h - 10, 30); g.fill();
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(4, 3, w - 8, h - 12, 30); g.fill();
  g.strokeStyle = 'rgba(176,140,100,.35)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, (h - 12) / 2 + 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.aspect = w / h;
  labelCache.set(k, t);
  if (labelCache.size > LABEL_CAP) { const [k0, t0] = labelCache.entries().next().value; t0.dispose(); labelCache.delete(k0); }
  return t;
}
export const labelCacheSize = () => labelCache.size;

// Upright billboards for things standing on the floor (characters, props, decor, the cat). A plain
// THREE.Sprite turns fully to the camera, so seen from above it tips backwards and its top pokes into
// whatever stands behind it (a shelf, another shopper) and draws in the wrong order. These turn only
// around the vertical: the sprite's up is the world's up. Dividing by its on-screen part keeps the
// sprite exactly as tall on screen as before. Everything else about sprites (center, rotation, scale)
// works the same.
const UPRIGHT_VERT = 'vec3 upV = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; upV /= max( upV.y, 0.35 ); mvPosition.xyz += vec3( rotatedPosition.x, 0.0, 0.0 ) + upV * rotatedPosition.y;';
function upright(mat) {
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('mvPosition.xy += rotatedPosition;', UPRIGHT_VERT); };
  mat.customProgramCacheKey = () => 'upright-billboard';
  return mat;
}
function sprite(tex, h, opts = {}) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, ...opts }));
  s.scale.set(h * (tex?.userData.aspect || 1), h, 1);
  s.userData.h = h;
  return s;
}
function setSprite(s, tex, h = s.userData.h) {
  if (s.material.map !== tex) { s.material.map = tex; s.material.needsUpdate = true; }
  if (h !== s.userData.h || Math.abs(s.scale.x - h * tex.userData.aspect) > 1e-6) { s.userData.h = h; s.scale.set(h * tex.userData.aspect, h, 1); }
  s.visible = true;
}

// ---------------------------------------------------------------- fixture & decor models
// Local space: x across the fixture (centered), z depth with the front at +0.5, y up.
const PAL = {
  wood:    { body: '#d9a46c', trim: '#8fcfb5', board: '#f0c993' },
  wide:    { body: '#f5b8c4', trim: '#fff3f5', board: '#ffe1e7' },
  bread:   { body: '#b98557', trim: '#f3d9a6', board: '#d6a46f' },
  toyshelf: { body: '#9fc8ef', trim: '#ffd166', board: '#e3f0fb' },
};

export function buildFixtureModel(type) {
  const def = D.FIXTURES[type], w = def.w;
  const g = new THREE.Group();
  const rows = [];
  const xr = [-w / 2 + 0.22, w / 2 - 0.22];
  if (type === 'wood' || type === 'wide' || type === 'bread' || type === 'toyshelf') {
    const c = PAL[type];
    g.add(box(w - 0.04, 0.14, 0.86, c.body, 0, 0.07, 0));
    g.add(box(w - 0.04, 1.75, 0.06, c.body, 0, 0.9, -0.4));
    for (const sx of [-1, 1]) g.add(box(0.07, 1.8, 0.86, c.body, sx * (w / 2 - 0.05), 0.9, 0));
    const ys = type === 'bread' ? [0.22, 0.7, 1.18] : [0.2, 0.68, 1.16];
    ys.forEach((y) => {
      g.add(box(w - 0.12, 0.05, 0.74, c.board, 0, y, -0.02));
      g.add(box(w - 0.12, 0.07, 0.03, c.trim, 0, y + 0.02, 0.36));
      rows.push({ y: y + 0.15, z: 0.1, x0: xr[0], x1: xr[1] });
    });
    g.add(box(w + 0.04, 0.09, 0.92, c.trim, 0, 1.82, 0));
    if (type === 'bread') for (const y of ys) g.add(box(w - 0.2, 0.1, 0.5, '#e9c48b', 0, y + 0.07, 0.05));
  } else if (type === 'candy') {
    g.add(box(w - 0.04, 0.5, 0.88, '#f7a8b8', 0, 0.25, 0));
    g.add(box(w - 0.04, 0.06, 0.9, '#9ed9c0', 0, 0.52, 0));
    g.add(box(w - 0.04, 0.4, 0.44, '#f7a8b8', 0, 0.75, -0.22));
    g.add(box(w - 0.04, 0.06, 0.46, '#9ed9c0', 0, 0.97, -0.22));
    g.add(box(w - 0.1, 0.03, 0.02, '#ff7fa8', 0, 0.3, 0.45));
    rows.push({ y: 0.66, z: 0.2, x0: xr[0], x1: xr[1] }, { y: 1.1, z: -0.22, x0: xr[0], x1: xr[1] });
    g.add(cyl(0.025, 0.025, 1.0, '#fff', w / 2 - 0.08, 1.45, -0.3));
    const pop = cyl(0.2, 0.2, 0.05, '#ffb3c7', w / 2 - 0.08, 2.0, -0.3); pop.rotation.x = Math.PI / 2; g.add(pop);
    const pop2 = cyl(0.11, 0.11, 0.06, '#9ed9c0', w / 2 - 0.08, 2.0, -0.28); pop2.rotation.x = Math.PI / 2; g.add(pop2);
  } else if (type === 'cooler' || type === 'fridge') {
    const body = type === 'cooler' ? '#e8f4fb' : '#fbf6ea', head = type === 'cooler' ? '#5fb3e6' : '#78c2a4';
    g.add(box(w - 0.02, 1.95, 0.88, body, 0, 0.975, 0));
    g.add(box(w - 0.2, 1.6, 0.05, '#2f4858', 0, 1.0, -0.3));
    [0.28, 0.78, 1.28].forEach((y) => {
      g.add(box(w - 0.2, 0.04, 0.6, '#dfeff7', 0, y, 0.02));
      rows.push({ y: y + 0.15, z: 0.12, x0: xr[0] + 0.05, x1: xr[1] - 0.05 });
    });
    const glass = box(w - 0.14, 1.6, 0.03, '#cfefff', 0, 1.0, 0.45, { transparent: true, opacity: 0.22, depthWrite: false });
    glass.castShadow = false; g.add(glass);
    g.add(box(w - 0.02, 0.22, 0.9, head, 0, 1.92, 0.01));
    g.add(box(w - 0.3, 0.05, 0.02, '#ffffff', 0, 1.92, 0.47, { emissive: '#bfe9ff' }));
    // The inside needs to read as a hollow box: clear the front of the white body.
    g.children[0].scale.z = 0.12; g.children[0].position.z = -0.39;
    for (const sx of [-1, 1]) g.add(box(0.08, 1.95, 0.88, body, sx * (w / 2 - 0.05), 0.975, 0));
    g.add(box(w - 0.02, 0.12, 0.88, body, 0, 0.06, 0));
  } else if (type === 'produce') {
    g.add(box(w - 0.04, 0.5, 0.8, '#b98557', 0, 0.25, 0));
    const c1 = box(w - 0.1, 0.18, 0.42, '#d8a066', 0, 0.58, 0.18); c1.rotation.x = 0.22; g.add(c1);
    const c2 = box(w - 0.1, 0.18, 0.42, '#d8a066', 0, 0.92, -0.2); c2.rotation.x = 0.22; g.add(c2);
    g.add(box(w - 0.1, 0.5, 0.4, '#b98557', 0, 0.62, -0.2));
    rows.push({ y: 0.74, z: 0.2, x0: xr[0], x1: xr[1] }, { y: 1.08, z: -0.18, x0: xr[0], x1: xr[1] });
    for (const sx of [-1, 1]) g.add(cyl(0.03, 0.03, 1.7, '#fff', sx * (w / 2 - 0.06), 0.85, 0.38));
    const stripes = canvasTex('awning', 128, 32, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#8fcfb5'; c.fillRect(i * 16, 0, 16, 32); } });
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.06, 0.6), new THREE.MeshLambertMaterial({ map: stripes }));
    aw.position.set(0, 1.72, 0.25); aw.rotation.x = 0.3; aw.castShadow = true; g.add(aw);
  } else if (type === 'freezer') {
    g.add(box(w - 0.04, 0.72, 0.86, '#eef6fb', 0, 0.36, 0));
    g.add(box(w - 0.14, 0.03, 0.76, '#bfe6ff', 0, 0.7, 0, { emissive: '#4f9fd0' }));
    g.add(box(w - 0.04, 0.06, 0.04, '#8fd3ff', 0, 0.74, 0.43));
    g.add(box(w - 0.04, 0.06, 0.04, '#8fd3ff', 0, 0.74, -0.43));
    const lid = box(w - 0.1, 0.02, 0.8, '#d6f2ff', 0, 0.98, 0, { transparent: true, opacity: 0.3, depthWrite: false });
    lid.castShadow = false; g.add(lid);
    rows.push({ y: 0.84, z: 0.2, x0: xr[0], x1: xr[1] }, { y: 0.84, z: -0.2, x0: xr[0], x1: xr[1] });
  }
  return { group: g, rows };
}

// A drawn prop standing on the floor, with a soft shadow.
function propSprite(name, h, w = h * 0.75) {
  const g = new THREE.Group();
  const sp = new THREE.Sprite(upright(new THREE.SpriteMaterial({ map: propTex(name), transparent: true, alphaTest: 0.2 })));
  sp.center.set(0.5, 0.02); sp.scale.set(w, h, 1);
  g.add(sp, blobShadow(w * 1.1));
  return g;
}
export function buildDecorModel(type) {
  const g = new THREE.Group();
  const w = D.DECOR[type].w;
  if (type === 'plant') g.add(propSprite('plant', 1.15));
  else if (type === 'flowers') g.add(propSprite('flowers', 0.85));
  else if (type === 'rug') {
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), mat('#f6b8a8'));
    r.rotation.x = -Math.PI / 2; r.scale.set(w * 0.95, 0.95, 1); r.position.y = 0.012; r.receiveShadow = true; g.add(r);
    const r2 = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), mat('#ffe0cc'));
    r2.rotation.x = -Math.PI / 2; r2.scale.set(w * 0.95, 0.95, 1); r2.position.y = 0.016; r2.receiveShadow = true; g.add(r2);
  } else if (type === 'lamp') {
    g.add(cyl(0.18, 0.2, 0.06, '#4a3b32', 0, 0.03, 0));
    g.add(cyl(0.025, 0.025, 1.5, '#4a3b32', 0, 0.78, 0));
    g.add(mesh(new THREE.ConeGeometry(0.28, 0.32, 18, 1, true), '#ffcf8a', 0, 1.6, 0, { side: THREE.DoubleSide, emissive: '#7a4a10' }));
    g.add(cyl(0.07, 0.07, 0.08, '#fff3c4', 0, 1.48, 0, { emissive: '#ffd166' }));
  } else if (type === 'bench') {
    g.add(box(w - 0.2, 0.08, 0.42, '#c58f5a', 0, 0.42, 0.05));
    g.add(box(w - 0.2, 0.36, 0.06, '#c58f5a', 0, 0.68, -0.16));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.06, 0.4, 0.06, '#8a5a35', sx * (w / 2 - 0.2), 0.2, sz * 0.15 + 0.05));
    g.add(box(0.36, 0.12, 0.32, '#f7a8b8', -0.35, 0.52, 0.05));
  } else if (type === 'gumball') g.add(propSprite('gumball', 1.25));
  else if (type === 'jukebox') {
    g.add(box(0.7, 1.1, 0.5, '#8b5cf6', 0, 0.55, 0));
    const top = cyl(0.35, 0.35, 0.5, '#a78bfa', 0, 1.1, 0); top.rotation.x = Math.PI / 2; g.add(top);
    ['#ffd166', '#ff8fab', '#7ec4cf'].forEach((c, i) => g.add(box(0.55 - i * 0.1, 0.05, 0.02, c, 0, 0.35 + i * 0.18, 0.26, { emissive: c })));
  } else if (type === 'tank') {
    g.add(box(w - 0.1, 0.6, 0.6, '#8a5a35', 0, 0.3, 0));
    const water = box(w - 0.15, 0.7, 0.55, '#7fd4ff', 0, 0.96, 0, { transparent: true, opacity: 0.45, depthWrite: false, emissive: '#1f6f9f' });
    water.castShadow = false; g.add(water);
    g.add(box(w - 0.1, 0.06, 0.6, '#5b3b22', 0, 1.33, 0));
    ['🐠', '🐟', '🐡'].forEach((f, i) => { const s = sprite(emojiTex(f), 0.22); s.position.set(-0.5 + i * 0.5, 0.85 + (i % 2) * 0.2, 0.05); s.userData.fish = i; g.add(s); });
  }
  return g;
}

// ---- 2D sprite characters (drawn in sprites.js), standing in the 3D shop as billboards.
const CHAR_H = 1.5;
const texLRU = new Map();
function lruTex(key, w, h, draw) {
  let t = texLRU.get(key);
  if (t) { texLRU.delete(key); texLRU.set(key, t); return t; }
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  draw(g);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texLRU.set(key, t);
  if (texLRU.size > 600) { const [k0, t0] = texLRU.entries().next().value; t0.dispose(); texLRU.delete(k0); }
  return t;
}
// view: front | back | right | left (left = mirrored side)
function charTex(L, view, frame, face, carry, basket) {
  const f = view === 'front' ? face : 'normal';
  return lruTex(`c|${L.key}|${view}|${frame}|${f}|${carry ? 1 : 0}${basket ? 1 : 0}`, CW, CH, (g) => {
    if (view === 'left') { g.translate(CW, 0); g.scale(-1, 1); }
    drawChibi(g, L, view === 'left' || view === 'right' ? 'side' : view, frame, f, carry, basket);
  });
}
const CAT_SPR = { sit: ['cat_sit'], walk: ['cat_walk'], nap: ['cat_nap'] };   // walk faces right, like the drawn cat
const catTex = (pose, mirror) => {
  const s = CAT_SPR[pose];
  if (s && hasSpr(s[0])) return sprTex(s[0], mirror);
  return lruTex(`cat|${pose}|${mirror ? 1 : 0}`, 96, 96, (g) => { if (mirror) { g.translate(96, 0); g.scale(-1, 1); } drawCat(g, pose); });
};
const propTex = (name) => lruTex('prop|' + name, 96, 128, (g) => PROPS[name](g));
const artTex = (name) => canvasTex('art:' + name, ART[name][0] * 2, ART[name][1] * 2, (g) => { g.scale(2, 2); ART[name][2](g); });
function artSprite(name, h, cy = 0.02) {
  const [w0, h0] = ART[name];
  const sp = new THREE.Sprite(upright(new THREE.SpriteMaterial({ map: artTex(name), transparent: true, alphaTest: 0.1 })));
  sp.center.set(0.5, cy); sp.scale.set(h * w0 / h0, h, 1); sp.userData.h = h;
  return sp;
}
const NOTE_COL = { 1000: '#7fb3e0', 500: '#f2c94c', 200: '#8ccf86', 100: '#b9a3e3', 50: '#f08a7a', 20: '#f4a261' };
const moneyTex = (v) => canvasTex('money:' + v, 240, 132, (g) => {
  g.lineJoin = 'round';
  const sn = v >= 50 ? 'note_' + v : v === 0.25 ? 'coin_025' : 'coin_' + v;
  if (sn && hasSpr(sn)) { const c = sprCanvas(sn), k = Math.min(232 / c.width, 124 / c.height); g.drawImage(c, 120 - c.width * k / 2, 66 - c.height * k / 2, c.width * k, c.height * k); return; }
  if (v === 'card') { g.fillStyle = '#7ec4e8'; g.beginPath(); g.roundRect(8, 10, 224, 112, 16); g.fill(); g.lineWidth = 7; g.strokeStyle = '#5a3d2e'; g.stroke(); g.fillStyle = '#5a3d2e'; g.fillRect(8, 34, 224, 20); g.fillStyle = '#ffd36b'; g.beginPath(); g.roundRect(28, 70, 46, 32, 6); g.fill(); g.stroke(); return; }
  g.save(); g.translate(120, 66); g.rotate(-0.12);
  g.fillStyle = NOTE_COL[v] || '#9fd3bd'; g.beginPath(); g.roundRect(-108, -52, 216, 104, 14); g.fill(); g.lineWidth = 7; g.strokeStyle = '#5a3d2e'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 4; g.beginPath(); g.roundRect(-94, -38, 188, 76, 8); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(-52, 0, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a3d2e'; g.font = '700 46px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(v), 40, 4);
  g.font = '700 30px Fredoka, sans-serif'; g.fillText('₱', -52, 3);
  g.restore();
});
// A bank card (credit-card shape, 1.586:1): pastel face, chip, contactless waves and a row of dots.
const cardTex = () => canvasTex('card', 254, 160, (g) => {
  g.lineJoin = 'round';
  const grd = g.createLinearGradient(0, 0, 254, 160); grd.addColorStop(0, '#9fd3f0'); grd.addColorStop(1, '#7eb6e8');
  g.fillStyle = grd; g.beginPath(); g.roundRect(6, 6, 242, 148, 18); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(130, 6); g.lineTo(248, 6); g.lineTo(248, 70); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#4a2c22'; g.beginPath(); g.roundRect(6, 6, 242, 148, 18); g.stroke();
  g.fillStyle = '#ffd36b'; g.lineWidth = 4; g.beginPath(); g.roundRect(26, 50, 44, 34, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(26, 67); g.lineTo(70, 67); g.moveTo(48, 50); g.lineTo(48, 84); g.lineWidth = 2.5; g.stroke();
  g.lineWidth = 4; for (const r of [10, 17, 24]) { g.beginPath(); g.arc(88, 67, r, -0.6, 0.6); g.stroke(); }
  g.fillStyle = '#4a2c22'; for (let k = 0; k < 4; k++) for (let d = 0; d < 4; d++) { g.beginPath(); g.arc(30 + k * 46 + d * 9, 118, 3, 0, 7); g.fill(); }
  g.fillStyle = '#ff8fab'; g.beginPath(); g.arc(206, 38, 15, 0, 7); g.fill(); g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(224, 38, 15, 0, 7); g.fill();
});
// The money a customer hands over: every note fanned out, coins in front (same split as the change).
function splitCash(amt) { const out = []; let r = Math.round(amt * 100) / 100; for (const v of D.DENOMS) while (r >= v - 1e-6 && out.length < 7) { out.push(v); r = Math.round((r - v) * 100) / 100; } return out; }
const cashFanTex = (amt) => canvasTex('cashfan:' + amt, 360, 230, (g) => {
  const parts = splitCash(amt), notes = parts.filter(v => v >= 50), coins = parts.filter(v => v < 50);
  const piece = (v) => { const sn = v === 0.25 ? 'coin_025' : (v >= 50 ? 'note_' : 'coin_') + v; return hasSpr(sn) ? sprCanvas(sn) : moneyTex(v).image; };
  notes.forEach((v, i) => {
    const c = piece(v), w = 210, h = w * c.height / c.width, a = notes.length > 1 ? -0.28 + 0.56 * i / (notes.length - 1) : -0.08;
    g.save(); g.translate(160, 150); g.rotate(a); g.drawImage(c, -w / 2, -h - 6, w, h); g.restore();
  });
  coins.forEach((v, i) => { const c = piece(v), d = 78; g.drawImage(c, 190 + i * 36 - (coins.length - 1) * 8, 140 - (i % 2) * 10, d, d * c.height / c.width); });
});
const bez3 = (out, a, b, c, d, u) => {
  const v = 1 - u;
  return out.set(
    v * v * v * a.x + 3 * v * v * u * b.x + 3 * v * u * u * c.x + u * u * u * d.x,
    v * v * v * a.y + 3 * v * v * u * b.y + 3 * v * u * u * c.y + u * u * u * d.y,
    v * v * v * a.z + 3 * v * v * u * b.z + 3 * v * u * u * c.z + u * u * u * d.z);
};

// Look options (from the creator, or generated for customers / staff) -> drawing options.
export function lookSpec(L, color) {
  L = L || {};
  const apron = L.apron || color || '#ff8fab';
  const o = { body: L.body === 'boy' ? 'boy' : 'girl', skin: SKIN[L.skin ?? 0] || SKIN[0], hair: L.hair ?? 0, hairColor: L.hairColor || '#5b3a29', eye: L.eye || EYE_COLORS[1],
    shirt: L.shirt || '#fff7ee', apron, acc: L.acc || 'clip', cap: L.acc === 'cap' ? apron : null, spr: L.spr || (L.body === 'boy' ? 'boy' : 'girl') };
  o.key = JSON.stringify(o);
  return o;
}
// A small mood bar: five steps from cross (red) to delighted (green), with a face at the end.
const MOOD_STEPS = [['#e8625a', '😠'], ['#f4a261', '😕'], ['#ffd166', '🙂'], ['#9fd36b', '😊'], ['#4fb38c', '😍']];
function moodTex(mood) {
  const i = Math.max(0, Math.min(4, Math.floor(mood / 20.0001)));
  return canvasTex('mood:' + i, 160, 48, (g) => {
    g.fillStyle = 'rgba(255,250,240,.95)'; g.beginPath(); g.roundRect(4, 8, 152, 32, 16); g.fill();
    g.strokeStyle = 'rgba(74,53,41,.35)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#eadccb'; g.beginPath(); g.roundRect(14, 18, 96, 12, 6); g.fill();
    g.fillStyle = MOOD_STEPS[i][0]; g.beginPath(); g.roundRect(14, 18, 96 * (i + 1) / 5, 12, 6); g.fill();
    g.font = '28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(MOOD_STEPS[i][1], 133, 25);
  });
}
function customerLook(c) {
  const n = c.look, boy = Math.floor(n / 7) % 2 === 1;
  const o = { body: boy ? 'boy' : 'girl', skin: SKIN[n % SKIN.length], hair: boy ? [6, 7, 4, 2][n % 4] : [0, 1, 3, 5, 2][n % 5], hairColor: HAIR_COLORS[(n * 3) % HAIR_COLORS.length], eye: EYE_COLORS[n % EYE_COLORS.length],
    shirt: new THREE.Color().setHSL(n / 360, 0.55, 0.78).getStyle(), apron: null,
    acc: n % 5 === 0 ? 'glasses' : !boy && n % 3 === 0 ? 'bow' : !boy && n % 11 === 0 ? 'clip' : null, cap: n % 9 === 0 ? new THREE.Color().setHSL(((n + 120) % 360) / 360, 0.5, 0.6).getStyle() : null,
    spr: c.rain ? 'raincoat' : CUSTOMER_SETS[n % CUSTOMER_SETS.length] };
  o.key = JSON.stringify(o);
  return o;
}
function staffLook(role) {
  const st = D.STAFF[role], ri = Object.keys(D.STAFF).indexOf(role);
  const boy = ri % 2 === 0;
  const o = { body: boy ? 'boy' : 'girl', skin: SKIN[(ri * 2) % SKIN.length], hair: boy ? [6, 7, 4][ri % 3] : [1, 3, 5, 0][ri % 4], hairColor: HAIR_COLORS[(ri * 2 + 1) % HAIR_COLORS.length], eye: EYE_COLORS[ri % EYE_COLORS.length],
    shirt: '#fffaf0', apron: st.color, acc: null, cap: role === 'porter' || role === 'janitor' ? st.color : null, spr: SPR_SETS[role] ? role : null };
  o.key = JSON.stringify(o);
  return o;
}
export { SKIN, HAIR_COLORS, EYE_COLORS };

const SHADOW_GEO = new THREE.CircleGeometry(0.3, 20);
// a soft sepia contact shadow under everyone (DESIGN_RULES §2.C)
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: '#5a3d2e', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function blobShadow(r = 1) {
  const m = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.005; m.scale.setScalar(r);
  return m;
}
// ---- turned fixtures: rot 0 faces the front (+z), 1 right (+x), 2 the back wall, 3 left
const ROT_DIR3 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const ROT_Y = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const centerOf = (o, w) => ((o.rot || 0) & 1 ? { x: o.x + 0.5, z: o.y + w / 2 } : { x: o.x + w / 2, z: o.y + 0.5 });
function placeObj(group, o, w, y = 0) { const c = centerOf(o, w); group.position.set(c.x, y, c.z); group.rotation.y = ROT_Y[o.rot || 0]; }

// ---- painted characters from the sprite sheet (sheet.js), standing in the shop as billboards
const SPR_PX = 1.5 / 178;                  // world units per sheet pixel (the boy is ~178 px tall)
// Each set lists the drawings a character has. The rig (diagSet, buildSpriteChar) shows four screen diagonals:
//   fr: ¾ front idle   frWalk: [walk_a, walk_b]   frCarry / frCarryWalk: the same holding a box
//   br: ¾ back idle    brWalk: [walk_a, walk_b]   brCarry / brCarryWalk
//   mop: [frames]      base: which way the drawings face ('right' or 'left'; walkBase if the walk frames differ)
// The other two diagonals are the same drawings mirrored. Older sets name front / q34 / back / walk / carry
// instead: q34 stands in for fr and the straight back view for br, until clay frames replace them.
const SPR_SETS = {
  boy: { front: 'boy_front', q34: 'boy_3q', side: 'boy_side', back: 'boy_back', walk: ['boy_walk1', 'boy_walk2'], carry: ['boy_carry1'], mop: ['boy_mop'], base: 'right', walkBase: 'left' },
  girl: { front: 'girl_front', q34: 'girl_3q', side: 'girl_side', sideBase: 'left', back: 'girl_back', walk: ['girl_walk1', 'girl_walk2'], carry: ['girl_carry1'], mop: ['girl_mop', 'girl_mop2'], base: 'right' },
  cashier: { front: 'staff_cashier', base: 'right' },
  janitor: { front: 'staff_janitor', base: 'left' }, porter: { front: 'staff_porter', base: 'left' }, stocker: { front: 'staff_stocker', base: 'right' },
  buyer: { front: 'staff_buyer', base: 'right' }, opener: { front: 'staff_opener', base: 'left' }, bagger: { front: 'staff_bagger', base: 'right' }, courier: { front: 'staff_courier', base: 'left' },
  grandma: { front: 'cust_grandma', base: 'right', hasBasket: true }, beanie: { front: 'cust_beanie', base: 'left' }, mum: { front: 'cust_mum', base: 'right', hasBasket: true },
  kid: { front: 'cust_kid', base: 'right' }, office: { front: 'cust_office', base: 'right' }, raincoat: { front: 'cust_raincoat', base: 'right' },
};
// (the grandma and mum drawings come with a cart / basket already in hand, so they wait for new art)
// everyday outfits; the raincoat is only for shoppers who came in from the rain (c.rain, see spawnCustomer)
export const CUSTOMER_SETS = ['beanie', 'kid', 'office'];
const sprTexCache = new Map();
function sprTex(name, mirror) {
  const k = name + (mirror ? '|m' : '');
  let t = sprTexCache.get(k);
  if (!t) {
    t = new THREE.CanvasTexture(sprCanvas(name, mirror)); t.colorSpace = THREE.SRGBColorSpace; t.userData.spr = name;
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;   // crisp edges, no halo (DESIGN_RULES §2.C)
    sprTexCache.set(k, t);
  }
  return t;
}
function sprBoard(name, mirror = false) {
  const sp = new THREE.Sprite(upright(new THREE.SpriteMaterial({ map: sprTex(name, mirror), alphaTest: 0.5 })));
  sp.center.set(0.5, 0.01); sizeBoard(sp, name);
  return sp;
}
function sizeBoard(sp, name) { const c = sprCanvas(name), k = SPR_PX * sprScale(name); sp.scale.set(c.width * k, c.height * k, 1); }
// The drawings a character has, in the 4-diagonal form the rig uses (DESIGN_RULES §2): ¾ front (fr) and ¾ back
// (br), each idle with two walk frames, plus carry and mop variants. Older sets (front / q34 / back / walk) map
// onto it: the ¾ front stands in for fr, and the straight back view (symmetric, never mirrored) for br.
function diagSet(s) {
  return {
    fr: s.fr || s.q34 || s.front,
    br: s.br || s.back || null,
    brSym: !s.br && !!s.back,
    frWalk: s.frWalk || s.walk || null,
    brWalk: s.brWalk || null,
    frCarry: s.frCarry || (s.carry && s.carry[0]) || null, frCarryWalk: s.frCarryWalk || null,
    brCarry: s.brCarry || null, brCarryWalk: s.brCarryWalk || null,
    mop: s.mop ? [].concat(s.mop) : null,
    base: s.base || 'right', walkBase: s.walkBase || s.base || 'right', hasBasket: !!s.hasBasket,
  };
}
const useSprites = (L) => L && L.spr && SPR_SETS[L.spr] && hasSpr(diagSet(SPR_SETS[L.spr]).fr);
const STEP = 0.11;        // seconds per walk step: walk_a (contact), passing (idle drawing), walk_b (contact), passing
const FLIP = 0.12;        // the damped turn when a character changes diagonal
// A soft dust puff kicked up by a footstep.
const puffTex = () => canvasTex('puff', 64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,247,238,.95)'); r.addColorStop(1, 'rgba(230,213,195,0)');
  g.fillStyle = r; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
});
// The squash-and-stretch of the damped turn, u from 0 to 1: narrow to 15%, swap at the thinnest, overshoot, settle.
const turnWidth = (u) => {
  if (u < 0.5) return 1 - (u / 0.5) * 0.85;
  const v = (u - 0.5) / 0.5;
  return v < 0.6 ? 0.15 + (v / 0.6) * 0.89 : 1.04 - ((v - 0.6) / 0.4) * 0.04;
};
function buildSpriteChar(L) {
  const set = diagSet(SPR_SETS[L.spr]), root = new THREE.Group();
  let shadow = null;
  const body = sprBoard(set.fr); root.add(body);
  // held props are their own sprites, so they can trail the body by a frame or two
  const box = hasSpr('x_box') ? sprBoard('x_box') : null;
  if (box) { box.scale.multiplyScalar(0.8); box.center.set(0.5, 0.5); box.position.set(0, 0.62, 0.02); box.visible = false; box.renderOrder = 2; root.add(box); }
  const bsk = hasSpr('x_basket') ? sprBoard('x_basket') : null;
  if (bsk) { bsk.scale.multiplyScalar(0.62); bsk.center.set(0.5, 0.5); bsk.position.set(0.22, 0.48, 0.02); bsk.visible = false; bsk.renderOrder = 2; root.add(bsk); }
  // no mopping drawing: hold the painted broom instead
  const brm = !set.mop && hasSpr('x_broom') ? sprBoard('x_broom') : null;
  if (brm) { brm.scale.multiplyScalar(0.75); brm.center.set(0.5, 0.05); brm.position.set(0.2, 0, 0.03); brm.visible = false; brm.renderOrder = 2; root.add(brm); }
  // soap suds by the mop head while mopping
  const suds = [];
  if (set.mop) for (let k = 0; k < 5; k++) { const b = sprite(sudsTex(), 0.09); b.visible = false; b.renderOrder = 3; b.userData.t = k / 5; root.add(b); suds.push(b); }
  // footstep dust, left behind in the world
  const puffs = [];
  for (let k = 0; k < 4; k++) { const p = sprite(puffTex(), 0.12); p.visible = false; p.userData.life = 0; p.renderOrder = 1; puffs.push(p); }
  let puffAt = 0;

  let t = Math.random() * 6, amt = 0, cyc = 0, lastK = -1, lean = 0, propY = 0;
  let side = '', flip = 0, shownKey = '';
  const show = (name, mirror) => {
    const key = name + (mirror ? '|m' : '');
    if (key === shownKey) return;
    shownKey = key; body.material.map = sprTex(name, mirror); body.material.needsUpdate = true;
  };
  return {
    root, sprite: true,
    setShadow(m) { shadow = m; },
    update(dt, o = {}) {
      const walking = !!o.walk;
      t += dt;
      amt += ((walking ? 1 : 0) - amt) * Math.min(1, dt * 10);
      // the 4-step cycle: 0 walk_a, 1 passing, 2 walk_b, 3 passing; stopping finishes the step onto a contact
      if (walking) cyc += dt / STEP;
      else cyc += (Math.ceil(cyc / 2) * 2 - cyc) * Math.min(1, dt * 10);
      const k = Math.floor(cyc) % 4;
      const away = !!o.away && !!set.br, right = o.right !== false;
      const mopping = o.action === 'mop' && !!set.mop, sweeping = o.action === 'mop' && !set.mop && !!brm;
      const carrying = !!o.carry;
      let idle = set.fr, walkF = set.frWalk, sym = false;
      if (carrying && set.frCarry) { idle = set.frCarry; walkF = set.frCarryWalk; }
      if (away) {
        const c = carrying && set.brCarry;
        idle = c || set.br; walkF = c ? set.brCarryWalk : set.brWalk; sym = !c && set.brSym;
      }
      let name = idle, base = set.base;
      if (mopping) name = set.mop[Math.floor(t * 2.6) % set.mop.length];            // push, pull
      else if (walking && walkF && (k === 0 || k === 2)) { name = walkF[k === 0 ? 0 : 1]; base = set.walkBase; }
      const mirror = !sym && (right ? base === 'left' : base === 'right');
      // a change of diagonal turns with a quick damped flip; frames within a diagonal swap at once
      const nowSide = (away ? 'b' : 'f') + (right ? 'r' : 'l');
      if (side && nowSide !== side && flip <= 0) flip = FLIP;
      if (flip > 0) {
        flip = Math.max(0, flip - dt);
        if (flip <= FLIP / 2) { side = nowSide; show(name, mirror); }
      } else { side = nowSide; show(name, mirror); }
      const turnX = flip > 0 ? turnWidth(1 - flip / FLIP) : 1;
      // one soft arc per step: low and squashed on contact, high and stretched when passing
      const hop = Math.abs(Math.sin(cyc * Math.PI / 2));
      const breath = Math.sin(t * 2.4) * (1 - amt);
      const sy = (1 + (0.94 + 0.10 * hop - 1) * amt) * (1 + breath * 0.015);
      const sx = (1 + (1.05 - 0.08 * hop - 1) * amt) * (1 - breath * 0.01);
      body.position.y = hop * amt * 0.06;
      body.position.x = mopping ? Math.sin(t * 2.6 * Math.PI) * 0.03 : 0;
      lean += ((walking ? (right ? -0.04 : 0.04) : 0) - lean) * Math.min(1, dt * 10);   // lean into the walk
      body.material.rotation = lean + (mopping ? Math.sin(t * 2.6 * Math.PI) * 0.025 : 0);
      const shownName = shownKey.split('|')[0], c = sprCanvas(shownName), kpx = SPR_PX * sprScale(shownName);
      body.scale.set(c.width * kpx * sx * turnX, c.height * kpx * sy, 1);
      if (shadow) shadow.scale.setScalar(1 - hop * amt * 0.15);
      // footstep dust on each contact
      if (walking && amt > 0.5 && k !== lastK && (k === 0 || k === 2) && root.parent) {
        const p = puffs[puffAt++ % puffs.length];
        if (p.parent !== root.parent) root.parent.add(p);
        p.position.set(root.position.x + (k === 0 ? -0.07 : 0.07), 0.04, root.position.z + 0.05);
        p.userData.life = 0.4; p.visible = true;
      }
      lastK = k;
      for (const p of puffs) {
        if (!p.visible) continue;
        p.userData.life -= dt;
        if (p.userData.life <= 0) { p.visible = false; continue; }
        const q = 1 - p.userData.life / 0.4, r = 0.08 + q * 0.12;
        p.material.opacity = 0.55 * (1 - q); p.scale.set(r, r * 0.7, 1); p.position.y = 0.04 + q * 0.06;
      }
      // suds rise by the mop head
      const mopX = (shownKey.endsWith('|m') ? 1 : -1) * 0.32;
      for (const b of suds) {
        b.visible = mopping;
        if (!mopping) continue;
        b.userData.t = (b.userData.t + dt * 0.9) % 1;
        const uu = b.userData.t, j = suds.indexOf(b);
        b.position.set(mopX + Math.sin(j * 2.1 + uu * 4) * 0.12, 0.05 + uu * 0.35, 0.08);
        b.material.opacity = Math.sin(uu * Math.PI) * 0.9;
        const r = 0.05 + 0.05 * Math.sin(uu * Math.PI); b.scale.set(r, r, 1);
      }
      // held props follow the body a beat late, and go behind it seen from the back
      propY += (body.position.y - propY) * Math.min(1, dt * 22);
      if (box) { box.visible = carrying && !set.frCarry; box.position.y = 0.62 + propY; box.position.z = away ? -0.02 : 0.02; }
      if (brm) {
        brm.visible = sweeping;
        if (sweeping) { brm.material.rotation = Math.sin(t * 2.6 * Math.PI) * 0.3 + (right ? -0.25 : 0.25); brm.position.x = (right ? 0.22 : -0.22) + Math.sin(t * 2.6 * Math.PI) * 0.05; }
      }
      if (bsk) { bsk.visible = !!o.basket && !set.hasBasket; bsk.position.y = 0.48 + propY; bsk.position.x = right ? 0.22 : -0.22; }
    },
    dispose() { for (const p of puffs) if (p.parent) p.parent.remove(p); },
  };
}
// A soap bubble: pale blue with a white shine.
const sudsTex = () => canvasTex('suds', 64, 64, (g) => {
  g.fillStyle = 'rgba(214,238,255,.85)'; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.fill();
  g.strokeStyle = 'rgba(120,170,210,.9)'; g.lineWidth = 4; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(23, 22, 7, 0, 7); g.fill();
});
const easeOut = (u) => 1 - (1 - u) * (1 - u);
// Without the art (the sheets failed to load), a plain capsule in the character's colour stands in.
function buildPlaceholder(L) {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 12), mat((L && (L.apron || L.shirt)) || '#e8a0b4'));
  body.position.y = 0.52; root.add(body);
  return { root, update() {}, setShadow() {} };
}
function buildModel(L) { return useSprites(L) ? buildSpriteChar(L) : buildPlaceholder(L); }
// ---- messes as little 3D scenes (they shrink as they're cleaned)
const rnd = (a, b) => a + Math.random() * (b - a);
const WATER = new THREE.MeshPhongMaterial({ color: '#9fd8f5', shininess: 90, specular: '#ffffff', transparent: true, opacity: 0.82 });
const MUD = new THREE.MeshLambertMaterial({ color: '#8a6142' });
function buildMess(type) {
  const o = new THREE.Group();
  if (type === 'spill') {
    // a puddle of a few overlapping blobs, a shine, and the cup that tipped over
    for (let i = 0; i < 4; i++) {
      const r = rnd(0.13, 0.24), b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 22), WATER);
      b.scale.z = rnd(0.7, 1.1); b.position.set(rnd(-0.16, 0.16), 0.008, rnd(-0.12, 0.12)); b.receiveShadow = true; o.add(b);
    }
    const shine = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
    shine.rotation.x = -Math.PI / 2; shine.scale.x = 2.2; shine.position.set(-0.05, 0.016, -0.04); o.add(shine);
    const cup = new THREE.Group();
    const cm = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });   // own materials (mat() is shared)
    cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.15, 14, 1, true), cm('#fffaf0')));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.04, 14, 1, true), cm('#e8625a')); band.position.y = 0.02; cup.add(band);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.045, 14), cm('#f1e6d2')); bottom.rotation.x = Math.PI / 2; bottom.position.y = -0.075; cup.add(bottom);
    cup.rotation.z = Math.PI / 2; cup.position.set(0.24, 0.05, 0.08); cup.rotation.y = rnd(-0.6, 0.6); o.add(cup);
  } else if (type === 'mud') {
    // a trail of muddy shoe prints, left-right-left
    const ang = rnd(0, Math.PI * 2), dx = Math.cos(ang), dz = Math.sin(ang);
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1, t = (i - 2) * 0.15;
      const shoe = new THREE.Group();
      const sole = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), MUD); sole.scale.set(0.045, 0.006, 0.07); sole.position.z = 0.02; shoe.add(sole);
      const heel = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), MUD); heel.scale.set(0.035, 0.006, 0.035); heel.position.z = -0.07; shoe.add(heel);
      shoe.position.set(dx * t - dz * side * 0.06, 0.008, dz * t + dx * side * 0.06);
      shoe.rotation.y = -ang + Math.PI / 2;
      shoe.scale.setScalar(1 - Math.abs(i - 2) * 0.04);
      o.add(shoe);
    }
    for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.015, 0.03), 8, 5), MUD); d.scale.y = 0.3; d.position.set(rnd(-0.3, 0.3), 0.006, rnd(-0.3, 0.3)); o.add(d); }
  } else {
    // crumpled paper balls, a candy wrapper and an empty can
    for (let i = 0; i < 3; i++) {
      const g = new THREE.IcosahedronGeometry(rnd(0.055, 0.08), 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * rnd(0.75, 1.15), p.getY(k) * rnd(0.75, 1.15), p.getZ(k) * rnd(0.75, 1.15));
      g.computeVertexNormals();
      const ball = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: i === 1 ? '#f3ead8' : '#fffdf6', flatShading: true }));
      ball.position.set(rnd(-0.22, 0.22), 0.06, rnd(-0.18, 0.18)); ball.castShadow = true; o.add(ball);
    }
    const wrap = new THREE.Group();
    wrap.add(box(0.1, 0.02, 0.06, '#ff8fb1', 0, 0, 0));
    for (const sx of [-1, 1]) { const tw = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.05, 6), mat('#ff8fb1')); tw.rotation.z = sx * Math.PI / 2; tw.position.x = sx * 0.07; wrap.add(tw); }
    wrap.position.set(rnd(-0.2, 0.2), 0.012, rnd(-0.2, 0.2)); wrap.rotation.y = rnd(0, 6); o.add(wrap);
    const can = cyl(0.035, 0.035, 0.12, '#e8625a', 0, 0, 0); can.rotation.z = Math.PI / 2; can.rotation.y = rnd(0, 6); can.position.set(rnd(-0.2, 0.2), 0.036, rnd(-0.2, 0.2)); o.add(can);
  }
  // foam for scrubbing
  o.userData.foam = [];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
    b.position.set(rnd(-0.25, 0.25), 0.05, rnd(-0.2, 0.2)); b.visible = false; o.add(b); o.userData.foam.push(b);
  }
  return o;
}

function makeChar(L) {
  const root = new THREE.Group();
  const model = buildModel(L);           // a painted sprite, or a 3D chibi (char3d.js)
  const shadow = blobShadow();
  root.add(model.root, shadow);
  if (model.setShadow) model.setShadow(shadow);
  // labels over a character (speech bubble, name tag, mood bar) always draw on top, like UI
  const overlay = (s) => { s.material.depthTest = false; s.renderOrder = 8; return s; };
  const bubble = overlay(sprite(null, 0.5)); bubble.position.y = 1.86; bubble.visible = false; root.add(bubble);
  const tag = overlay(sprite(null, 0.24)); tag.position.y = 1.62; tag.visible = false; root.add(tag);
  return { root, model, L, bubble, tag, angle: 0, frame: 0, face: 'normal', blink: Math.random() * 4, walk: 0, carry: false, basket: false };
}
function setFace(ch, kind, dt) {
  ch.blink -= dt;
  if (ch.blink < -0.13) ch.blink = 2.5 + Math.random() * 3;
  ch.face = ch.blink < 0 && kind !== 'happy' ? 'blink' : kind;
}
// Pick the drawing that matches where the character faces, relative to the camera.
function facingView(angle, camPos, camLook) {
  const dx = camLook.x - camPos.x, dz = camLook.z - camPos.z, l = Math.hypot(dx, dz) || 1;
  const fx = Math.sin(angle), fz = Math.cos(angle);
  const toCam = -(fx * dx + fz * dz) / l;          // facing the camera
  const right = (fx * -dz + fz * dx) / l;          // facing screen-right
  if (toCam > 0.45) return 'front';
  if (toCam < -0.55) return 'back';
  return right > 0 ? 'right' : 'left';
}

// The shortest turn from one heading to another, in (-π, π]. (No while loops: an infinite angle hung the page, #39.)
const turnTo = (to, from) => { const d = to - from; return Number.isFinite(d) ? d - Math.PI * 2 * Math.round(d / (Math.PI * 2)) : 0; };
const YAW_MAX = 0.5;   // how far the shop view turns either way (radians)
const DIAG_DEAD = 0.08;   // facing deadzone before a character switches diagonal

// Character preview for the creator: the 3D character on a little stage. Drag to turn it.
export class CharPreview {
  constructor(canvas) {
    this.canvas = canvas; this.spin = 0.35; this.t = 0; this.drag = null; this.blink = 2;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#fff6ea', '#caa27c', 2.2));
    const sun = new THREE.DirectionalLight('#fff1dc', 1.6); sun.position.set(2, 4, 3); this.scene.add(sun);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.08, 40), mat('#f6dcb8')); ped.position.y = -0.04; this.scene.add(ped);
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    this.camera.position.set(0, 1.05, 3.6); this.camera.lookAt(0, 0.74, 0);
    canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (this.drag != null) { this.spin += (e.clientX - this.drag) * 0.012; this.drag = e.clientX; } });
    canvas.addEventListener('pointerup', () => { this.drag = null; });
  }
  set(look, color) {
    const L = lookSpec(look, color);
    if (this.L && this.L.key === L.key) return;
    this.L = L;
    if (this.model) this.scene.remove(this.model.root);
    this.model = buildModel(L); this.scene.add(this.model.root);
  }
  render(dt) {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight;
    if (!w || !h || !this.model) return;
    if (this._w !== w || this._h !== h) { this._w = w; this._h = h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.t += dt; this.blink -= dt; if (this.blink < -0.13) this.blink = 2.5 + Math.random() * 3;
    if (this.drag == null) this.spin += dt * 0.25;
    this.model.root.rotation.y = this.spin;
    const face = this.blink < 0 ? 'blink' : Math.sin(this.t * 0.7) > 0.6 ? 'happy' : 'normal';
    this.model.update(dt, { walk: false, face, view: 'front' });
    this.renderer.render(this.scene, this.camera);
  }
}

// The shop cat as a sprite: sits, naps or trots.
function buildCat() {
  const root = new THREE.Group();
  const body = new THREE.Sprite(upright(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.2 })));
  body.center.set(0.5, 0.06); body.scale.set(0.62, 0.62, 1);
  root.add(body, blobShadow(0.8));
  return { root, body, angle: 0 };
}

// ---------------------------------------------------------------- world
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const QUALITY = {
  high: { dpr: 2, shadow: 2048, soft: true },
  medium: { dpr: 1.5, shadow: 1024, soft: false },
  low: { dpr: 1, shadow: 1024, soft: false },
};

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    // Multisampling only pays off on low-density screens; on phones (dpr ≥ 2) the pixels are small anyway.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.quality = '';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#bfe3f2');
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    this.camPos = v3(W / 2, 10, H + 6);
    this.camLook = v3(W / 2, 0, H / 2);
    this.raycaster = new THREE.Raycaster();

    this.hemi = new THREE.HemisphereLight('#fff6ea', '#caa27c', 1.8);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff1dc', 2.0);
    this.sun.position.set(W / 2 - 5, 16, H / 2 + 8);
    this.sun.target.position.set(W / 2, 0, H / 2);
    this.sun.castShadow = true;
    this.setQuality('high');
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 11, bottom: -11, near: 1, far: 50 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    this.chars = new Map();
    this.fixtures = new Map();  // id -> {group, rows, sprites, sign, type, key}
    this.decor = new Map();
    this.floats = [];
    this.pickables = [];
    this.t = 0;
    this.buildStatic();
  }

  // ---------------- static scene
  buildStatic() {
    const S = this.scene;
    // Stretch i of the shop: floor tiles FB[i]..FB[i+1], back wall EB[i]..EB[i+1].
    const FB = [1, ...D.EXPANSIONS.map(e => e.x0), W - 1];
    const EB = FB.map((x, i) => (i === 0 ? 0.75 : x + 0.25));
    this.segs = FB.slice(0, -1).map(() => { const g = new THREE.Group(); S.add(g); return g; });
    const segPlane = (tex, i, y, opts = {}) => {
      const w = FB[i + 1] - FB[i], t = tex.clone();
      t.repeat.set(w / (W - 2), 1); t.offset.set((FB[i] - 1) / (W - 2), 0); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H - 2), opts.basic ? new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }) : new THREE.MeshLambertMaterial({ map: t }));
      m.rotation.x = -Math.PI / 2; m.position.set(FB[i] + w / 2, y, H / 2); m.receiveShadow = !opts.basic;
      return m;
    };
    // Floor: supermarket vinyl tiles with checkout lane markings
    const PX = 64;
    const floorTex = canvasTex('floor', (W - 2) * PX, (H - 2) * PX, (g) => {
      for (let y = 0; y < H - 2; y++) for (let x = 0; x < W - 2; x++) {
        g.fillStyle = (x + y) % 2 ? '#f7efe2' : '#e6efe4';
        g.fillRect(x * PX, y * PX, PX, PX);
        // vinyl speckles
        g.fillStyle = 'rgba(150,120,90,.08)';
        for (let i = 0; i < 6; i++) g.fillRect(x * PX + ((x * 31 + y * 17 + i * 23) % 60), y * PX + ((x * 13 + y * 29 + i * 37) % 60), 3, 3);
      }
      g.strokeStyle = 'rgba(160,130,100,.16)'; g.lineWidth = 2;
      for (let x = 0; x <= W - 2; x++) { g.beginPath(); g.moveTo(x * PX, 0); g.lineTo(x * PX, (H - 2) * PX); g.stroke(); }
      for (let y = 0; y <= H - 2; y++) { g.beginPath(); g.moveTo(0, y * PX); g.lineTo((W - 2) * PX, y * PX); g.stroke(); }
      // checkout queue lanes
      for (const t of D.TILLS) {
        const [qx, qy] = t.queue[0];
        g.fillStyle = 'rgba(232,119,90,.13)';
        g.fillRect((qx - 1) * PX + 6, (qy - 1) * PX, PX - 12, PX * Math.min(4, t.queue.length));
        t.queue.forEach(([x, y], i) => {
          g.fillStyle = i === 0 ? 'rgba(232,108,62,.45)' : 'rgba(232,108,62,.2)';
          g.beginPath(); g.arc((x - 1) * PX + PX / 2, (y - 1) * PX + PX / 2, 8, 0, Math.PI * 2); g.fill();
        });
      }
      // welcome mat
      g.fillStyle = '#d96f55'; g.beginPath(); g.roundRect((8 - 1) * PX + 8, 4, PX * 2 - 16, PX - 8, 10); g.fill();
      g.strokeStyle = '#f6c9a8'; g.lineWidth = 3; g.beginPath(); g.roundRect((8 - 1) * PX + 14, 10, PX * 2 - 28, PX - 20, 7); g.stroke();
      g.fillStyle = '#fff3e0'; g.font = '700 18px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('WELCOME', (8 - 1) * PX + PX, 4 + (PX - 8) / 2);
    });
    this.segs.forEach((G, i) => G.add(segPlane(floorTex, i, 0)));

    // ---- Outside: sidewalk, street, the neighbourhood across the road
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat('#cfe3bf'));
    ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -0.04, H / 2); ground.receiveShadow = true;
    S.add(ground);
    const paving = canvasTex('paving', 256, 256, (g) => {
      g.fillStyle = '#ece3d4'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(150,120,90,.25)'; g.lineWidth = 3;
      for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    });
    const pv = paving.clone(); pv.wrapS = pv.wrapT = THREE.RepeatWrapping; pv.repeat.set((W + 12) / 1, 4); pv.needsUpdate = true;
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, 4), new THREE.MeshLambertMaterial({ map: pv }));
    sidewalk.rotation.x = -Math.PI / 2; sidewalk.position.set(W / 2, 0.01, -1.3); sidewalk.receiveShadow = true; S.add(sidewalk);
    S.add(box(W + 12, 0.14, 0.25, '#d6cbbb', W / 2, 0.05, -3.35));
    const road = canvasTex('road', 512, 256, (g) => {
      g.fillStyle = '#8e8a95'; g.fillRect(0, 0, 512, 256);
      g.fillStyle = '#fff3c4'; for (let x = 0; x < 512; x += 64) g.fillRect(x + 8, 124, 36, 8);
    });
    const rd = road.clone(); rd.wrapS = THREE.RepeatWrapping; rd.repeat.set((W + 40) / 8, 1); rd.needsUpdate = true;
    const street = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, 6), new THREE.MeshLambertMaterial({ map: rd }));
    street.rotation.x = -Math.PI / 2; street.position.set(W / 2, 0.005, -6.5); street.receiveShadow = true; S.add(street);
    for (let i = 0; i < 6; i++) { const c = box(0.35, 0.012, 2.6, '#fbf6ea', 7.6 + i * 0.55, 0.012, -6.5); c.castShadow = false; S.add(c); } // crossing
    S.add(box(W + 40, 0.14, 0.25, '#d6cbbb', W / 2, 0.05, -9.6));
    const far = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, 3), mat('#e6dccb')); far.rotation.x = -Math.PI / 2; far.position.set(W / 2, 0.006, -11); S.add(far);
    const town = canvasTex('town', 1536, 400, (g, w, h) => {
      const cols = ['#f6c3a8', '#bfe0d0', '#f7e1a8', '#d7c6ef', '#f5b8c4', '#cfe3bf', '#ffd9b0'];
      for (let i = 0; i < 12; i++) {
        const x = i * 128 - 10, hh = 210 + (i * 53) % 110, c = cols[i % cols.length];
        g.fillStyle = c; g.fillRect(x, h - hh, 122, hh);
        g.fillStyle = 'rgba(90,61,46,.18)'; g.fillRect(x, h - hh, 122, 10);
        g.fillStyle = ['#e8775a', '#6fb7a0', '#7f9fd8', '#e0a050'][i % 4];
        for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fffaf0' : ['#e8775a', '#6fb7a0', '#7f9fd8', '#e0a050'][i % 4]; g.fillRect(x + 6 + k * 18.5, h - 96, 18.5, 22); }
        g.fillStyle = '#fff7e0';
        for (let r = 0; r < Math.floor((hh - 120) / 62); r++) for (let k = 0; k < 3; k++) { g.fillRect(x + 14 + k * 36, h - hh + 26 + r * 62, 24, 34); }
        g.fillStyle = '#8a5a44'; g.fillRect(x + 46, h - 64, 30, 64);
        g.fillStyle = '#b9e0f5'; g.fillRect(x + 8, h - 66, 32, 40); g.fillRect(x + 82, h - 66, 32, 40);
      }
    });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, 10.4), new THREE.MeshBasicMaterial({ map: town, transparent: true, alphaTest: 0.05 }));
    backdrop.position.set(W / 2, 5.2, -12.4); S.add(backdrop);
    const tree = (x, z, s = 1) => { const t = propSprite('tree', 2.8 * s, 2.1 * s); t.add(cyl(0.45, 0.45, 0.06, '#b9a27f', 0, 0.03, 0)); t.position.set(x, 0, z); S.add(t); };
    const lamp = (x, z) => {
      const l = new THREE.Group();
      l.add(cyl(0.05, 0.07, 2.6, '#4f6b64', 0, 1.3, 0));
      l.add(box(0.3, 0.32, 0.3, '#4f6b64', 0, 2.7, 0));
      l.add(box(0.22, 0.24, 0.31, '#fff3c4', 0, 2.68, 0, { emissive: '#ffd166' }));
      l.position.set(x, 0, z); S.add(l);
    };
    tree(1.2, -2.6, 1.05); tree(16.8, -2.6, 1.1); tree(4, -10.6, 1.3); tree(13, -10.6, 1.2);
    // The title view's framing, like the intro art: soft clouds in the sky over the shop, leafy trees at
    // both edges of the pavement and low bushes in the corners. Only shown on the title and creator.
    this.titleDeco = new THREE.Group(); S.add(this.titleDeco);
    const softCloud = canvasTex('softcloud', 512, 220, (g) => {
      g.fillStyle = 'rgba(255,255,255,.96)';
      for (const [x, y, r] of [[120, 150, 70], [200, 110, 90], [300, 100, 100], [390, 140, 72], [250, 160, 80], [160, 170, 55], [440, 170, 45]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(214,232,245,.6)'; g.fillRect(60, 178, 420, 40);
    });
    for (const [x, y, z, s] of [[3.5, 7.6, 18, 5], [13.5, 8.8, 24, 6.5], [21.5, 7.4, 17, 4.2]]) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.43), new THREE.MeshBasicMaterial({ map: softCloud, transparent: true, depthWrite: false }));
      c.position.set(x, y, z); c.rotation.y = Math.PI; this.titleDeco.add(c);
    }
    const leafy = (x, z, h, name = 'o_tree') => {
      let sp;
      if (hasSpr(name)) { sp = new THREE.Sprite(upright(new THREE.SpriteMaterial({ map: sprTex(name), alphaTest: 0.4 }))); sp.center.set(0.5, 0.02); const c = sprCanvas(name); sp.scale.set(h * c.width / c.height, h, 1); }
      else sp = propSprite('tree', h, h * 0.75);
      sp.position.set(x, 0, z); this.titleDeco.add(sp);
    };
    leafy(2.6, -1.6, 4.6); leafy(0.9, -3.2, 4.0); leafy(18.4, -1.4, 4.4); leafy(19.6, -3.0, 3.8);   // trees framing the shop
    leafy(6.2, -6.0, 1.3); leafy(16.2, -6.2, 1.5);                                                   // bushes in the near corners
    lamp(5.5, -3.0); lamp(12.8, -3.0);
    // bench + bike rack + planters + chalkboard in front of the shop
    const bench = new THREE.Group();
    bench.add(box(1.3, 0.08, 0.36, '#c58f5a', 0, 0.42, 0), box(1.3, 0.3, 0.06, '#c58f5a', 0, 0.62, -0.16));
    for (const sx of [-0.55, 0.55]) bench.add(box(0.06, 0.42, 0.32, '#4f6b64', sx, 0.21, 0));
    bench.position.set(3.4, 0, -2.4); S.add(bench);
    for (const x of [14.2, 14.8]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 16, Math.PI), mat('#4f6b64')); r.position.set(x, 0, -2.4); r.castShadow = true; S.add(r); }
    const planter = (x) => {
      const p = new THREE.Group();
      p.add(box(1.6, 0.42, 0.42, '#c58f5a', 0, 0.21, 0));
      p.add(box(1.5, 0.06, 0.34, '#7a5a3a', 0, 0.42, 0));
      const fl = new THREE.Sprite(upright(new THREE.SpriteMaterial({ map: propTex('planterFlowers'), transparent: true, alphaTest: 0.2 })));
      fl.center.set(0.5, 0.18); fl.scale.set(1.6, 2.1, 1); fl.position.y = 0.4; p.add(fl);
      p.position.set(x, 0, 0.35); S.add(p);
    };
    planter(4); planter(14);
    const chalk = new THREE.Group();
    const chalkTex = canvasTex('chalk', 256, 320, (g) => {
      g.fillStyle = '#3e5450'; g.fillRect(0, 0, 256, 320);
      g.strokeStyle = '#c58f5a'; g.lineWidth = 16; g.strokeRect(0, 0, 256, 320);
      g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.font = '700 40px Fredoka, sans-serif'; g.fillText('TODAY', 128, 70);
      g.font = '600 30px Fredoka, sans-serif'; g.fillStyle = '#ffd166'; g.fillText('Fresh bread', 128, 130); g.fillStyle = '#ffb3c7'; g.fillText('Sweet treats', 128, 180);
      g.fillStyle = '#9fe0c4'; g.fillText('Cold drinks', 128, 230); g.fillStyle = '#fffaf0'; g.font = '600 28px Fredoka, sans-serif'; g.fillText('♡ come in!', 128, 285);
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshBasicMaterial({ map: chalkTex }));
    board.position.set(0, 0.55, -0.12); board.rotation.x = -0.18; board.rotation.y = Math.PI; chalk.add(board);
    const back = box(0.66, 0.82, 0.03, '#c58f5a', 0, 0.55, -0.1); back.rotation.x = -0.18; chalk.add(back);
    chalk.position.set(11.0, 0, -1.0); chalk.rotation.y = -0.2; S.add(chalk);

    // ---- Storefront: glass front with mullions, sliding doors, awning and a lit sign
    const frameC = '#5f9e8a', fasciaC = '#fbe9d0', trimC = '#e8775a';
    // weather you can see from inside: rain running down the glass, sunbeams on the floor
    const rainGlassTex = canvasTex('rainglass', 256, 512, (g, w, h) => {
      for (let i = 0; i < 70; i++) {
        const x = (i * 97) % w, y = (i * 173) % h, l = 18 + (i * 31) % 60;
        g.strokeStyle = 'rgba(210,232,250,.55)'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + l / 2, x + 1, y + l); g.stroke();
        g.fillStyle = 'rgba(235,246,255,.7)'; g.beginPath(); g.arc(x + 1, y + l, 3.2, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(225,240,255,.55)'; g.beginPath(); g.arc((i * 53) % w, (i * 211) % h, 1.6 + (i % 3), 0, Math.PI * 2); g.fill(); }
    });
    const beamTex = canvasTex('sunbeam', 128, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,214,120,.95)'); gr.addColorStop(1, 'rgba(255,214,120,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(16, 0); g.lineTo(112, 0); g.lineTo(80, h); g.lineTo(-16, h); g.closePath(); g.fill();
    });
    this.rainGlass = []; this.beams = [];
    const glass = (x0, x1, G = S) => {
      const w = x1 - x0, cx = (x0 + x1) / 2;
      const rt = rainGlassTex.clone(); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(w / 1.4, 1); rt.needsUpdate = true;
      const rg = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.4), new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, opacity: 0.9 }));
      rg.position.set(cx, 1.27, 0.84); rg.visible = false; G.add(rg); this.rainGlass.push(rg);
      for (let x = x0 + 0.5; x < x1 - 0.4; x += 1.7) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, opacity: 0.45 }));
        b.rotation.x = -Math.PI / 2; b.position.set(x + 0.6, 0.015, 2.2); b.visible = false; G.add(b); this.beams.push(b);
      }
      const g = box(w, 2.42, 0.03, '#d6f1ff', cx, 1.27, 0.86, { transparent: true, opacity: 0.14, depthWrite: false });
      g.castShadow = false; G.add(g);
      for (let x = x0; x <= x1 + 0.01; x += w / Math.max(1, Math.round(w / 1.8))) G.add(box(0.07, 2.44, 0.1, frameC, x, 1.26, 0.86));
      G.add(box(w, 0.06, 0.14, frameC, cx, 0.03, 0.86));                  // thin sill at the floor
      // a soft highlight streak so the glass reads as glass
      for (const [ox, sw] of [[0.25, 0.12], [0.45, 0.05]]) for (let x = x0 + 0.4; x < x1 - 0.5; x += 1.8) {
        const st = box(sw, 1.6, 0.005, '#ffffff', x + ox, 1.35, 0.84, { transparent: true, opacity: 0.22, depthWrite: false });
        st.rotation.z = 0.35; st.castShadow = false; G.add(st);
      }
    };
    glass(0.75, 7.95, this.segs[0]); glass(10.05, EB[1], this.segs[0]);
    for (let i = 1; i < this.segs.length; i++) glass(EB[i], EB[i + 1], this.segs[i]);
    S.add(box(0.36, 0.56, 0.06, fasciaC, D.LIGHT_SWITCH.x + 0.5, 1.25, 0.95));   // small panel holding the light switch
    this.segs.forEach((G, i) => {
      const w = EB[i + 1] - EB[i], cx = (EB[i] + EB[i + 1]) / 2;
      G.add(box(w, WALL_H - 2.5, 0.3, fasciaC, cx, 2.5 + (WALL_H - 2.5) / 2, 0.85)); // fascia band
      G.add(box(w, 0.08, 0.36, frameC, cx, 2.5, 0.85));
    });
    // door frame + glass doors
    S.add(box(0.1, 2.5, 0.34, trimC, 8.0, 1.25, 0.85), box(0.1, 2.5, 0.34, trimC, 10.0, 1.25, 0.85), box(2.1, 0.12, 0.34, trimC, 9, 2.44, 0.85));
    // automatic sliding doors: clear glass with thin frames and a handle bar
    this.doors = [-1, 1].map((sx) => {
      const d = new THREE.Group();
      const pane = box(0.94, 2.3, 0.025, '#e8f8ff', 0, 1.17, 0, { transparent: true, opacity: 0.18, depthWrite: false }); pane.castShadow = false; d.add(pane);
      for (const ex of [-0.46, 0.46]) d.add(box(0.04, 2.32, 0.05, frameC, ex, 1.17, 0));
      d.add(box(0.94, 0.05, 0.05, frameC, 0, 2.31, 0), box(0.94, 0.04, 0.05, frameC, 0, 0.02, 0));
      d.add(box(0.03, 0.5, 0.06, '#d8d2c8', -sx * 0.36, 1.1, 0.04));
      d.position.set(9 + sx * 0.48, 0, 0.85); d.userData.home = 9 + sx * 0.48; d.userData.sx = sx; S.add(d); return d;
    });
    this.openSign = sprite(null, 0.3); this.openSign.position.set(9, 2.05, 1.05); S.add(this.openSign);
    // striped awning outside
    const awTex = canvasTex('awning-front', 256, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fffaf0' : '#e8775a'; g.fillRect(i * 32, 0, 32, 64); } });
    const at = awTex.clone(); at.wrapS = THREE.RepeatWrapping; at.repeat.set(5, 1); at.needsUpdate = true;
    const awnings = [[0, 0.7, 7.95], [0, 10.05, EB[1]], ...this.segs.slice(1).map((_, k) => [k + 1, EB[k + 1], EB[k + 2]])];
    for (const [i, x0, x1] of awnings) {
      const aw = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, 1.2), new THREE.MeshLambertMaterial({ map: at }));
      aw.position.set((x0 + x1) / 2, 2.32, 0.15); aw.rotation.x = -0.42; aw.castShadow = true; this.segs[i].add(aw);
      const val = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.18, 0.03), new THREE.MeshLambertMaterial({ map: at }));
      val.position.set((x0 + x1) / 2, 2.0, -0.4); this.segs[i].add(val);
    }
    // big shop sign on the outside fascia, a small one inside
    // the shop sign: a wooden board (grain, a lighter bevel, nail heads) with cream lettering outlined in cocoa
    this.signTex = (name) => canvasTex('shopsign:' + name, 1024, 200, (g, w, h) => {
      g.lineJoin = 'round';
      g.fillStyle = '#6e4529'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
      const wood = g.createLinearGradient(0, 14, 0, h - 14); wood.addColorStop(0, '#b07a4c'); wood.addColorStop(1, '#94603a');
      g.fillStyle = wood; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill();
      g.strokeStyle = 'rgba(70,40,20,.22)'; g.lineWidth = 3;
      for (let k = 0; k < 6; k++) { const y = 36 + k * 26; g.beginPath(); g.moveTo(24, y); g.bezierCurveTo(w * 0.3, y - 6, w * 0.6, y + 7, w - 24, y - 2); g.stroke(); }
      g.strokeStyle = 'rgba(255,230,190,.35)'; g.lineWidth = 4; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 14); g.stroke();
      g.fillStyle = '#5a3a24'; for (const x of [34, w - 34]) for (const y of [34, h - 34]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
      g.font = '700 108px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 16; g.strokeStyle = '#4a2c1a'; g.strokeText(name, w / 2, h / 2 + 6);
      g.fillStyle = '#fff5e1'; g.fillText(name, w / 2, h / 2 + 6);
    });
    this.outSign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.0), new THREE.MeshBasicMaterial({ map: this.signTex('Sunny Aisles'), transparent: true }));
    this.outSign.position.set(9, 3.74, 0.66); this.outSign.rotation.y = Math.PI; S.add(this.outSign);   // on top of the shop front, above the bunting
    this.inSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: this.signTex('Sunny Aisles'), transparent: true }));
    this.inSign.position.set(9, 2.82, 1.02); S.add(this.inSign);
    // window posters facing in
    const poster = (text, sub, col, x) => {
      const t = canvasTex('poster:' + text, 256, 320, (g) => {
        g.fillStyle = col; g.beginPath(); g.roundRect(0, 0, 256, 320, 26); g.fill();
        g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.font = '700 64px Fredoka, sans-serif'; g.fillText(text, 128, 140);
        g.font = '600 34px Fredoka, sans-serif'; g.fillText(sub, 128, 210);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshBasicMaterial({ map: t }));
      m.position.set(x, 1.75, 0.9); m.rotation.y = Math.PI; S.add(m);         // readable from the street
      const m2 = m.clone(); m2.rotation.y = 0; m2.position.z = 0.82; S.add(m2);
    };
    poster('SALE', 'this week', '#e8775a', 2.2); poster('FRESH', 'every day', '#5fae8e', 12.2);
    // bunting along the inside of the fascia
    // flat, hand-drawn paper flags on a string (banderitas), swagging between pins
    const flagC = ['#ff8fab', '#ffd166', '#7ec4cf', '#95d5b2', '#b39cd0', '#ff9f6b'];
    const swags = 4, bw = 16, PXW = 2048, PXH = 160;   // one drawing = 16 tiles of bunting, repeated
    const bunting = canvasTex('bunting', PXW, PXH, (g) => {
      const sag = (x) => 26 + Math.sin((x / PXW) * Math.PI * swags) ** 2 * 34;
      g.lineJoin = 'round'; g.lineCap = 'round';
      const n = 40;
      for (let i = 0; i < n; i++) {
        const x0 = (i + 0.15) * PXW / n, x1 = (i + 0.85) * PXW / n, xm = (x0 + x1) / 2;
        g.beginPath(); g.moveTo(x0, sag(x0)); g.lineTo(x1, sag(x1)); g.lineTo(xm, sag(xm) + 70); g.closePath();
        g.fillStyle = flagC[i % flagC.length]; g.fill(); g.lineWidth = 5; g.strokeStyle = '#5a3d2e'; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(xm - 6, sag(xm) + 18, 6, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = '#8a6a52'; g.lineWidth = 5; g.beginPath();
      for (let x = 0; x <= PXW; x += 8) (x ? g.lineTo(x, sag(x)) : g.moveTo(x, sag(x)));
      g.stroke();
    });
    this.segs.forEach((G, i) => {
      const w = EB[i + 1] - EB[i], t = bunting.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / bw, 1); t.offset.set((EB[i] - 0.75) / bw, 0); t.needsUpdate = true;
      for (const [z, ry] of [[1.08, 0], [0.62, Math.PI]]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(w, bw * PXH / PXW), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide }));
        b.position.set((EB[i] + EB[i + 1]) / 2, 2.92, z); b.rotation.y = ry; G.add(b);
      }
    });
    // basket stack by the door
    const baskets = new THREE.Group();
    for (let i = 0; i < 5; i++) { const b = box(0.42, 0.12, 0.3, '#e86c6c', 0, 0.08 + i * 0.09, 0); baskets.add(b); }
    baskets.add(box(0.46, 0.05, 0.04, '#c24f4f', 0, 0.55, 0));
    baskets.position.set(10.55, 0, 1.3); S.add(baskets); this.basketStack = baskets;

    // The inside walls carry on above the shop front and side walls, so however far you zoom out you see
    // the shop's own upper wall, not the street and roofs beyond. One-sided (facing in), so from outside
    // (the title screen, the street camera) they are invisible and the town still shows.
    const upperTex = canvasTex('upperwall', 4, 256, (g) => { const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, '#f6e2c6'); gr.addColorStop(1, '#ead2b2'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); });
    this.upperWalls = [];   // shown only while the camera is inside the shop (see update)
    const upperWall = (w, x, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 8), new THREE.MeshBasicMaterial({ map: upperTex }));
      m.position.set(x, WALL_H + 4 - 0.01, z); m.rotation.y = rotY; m.castShadow = false; this.upperWalls.push(m); return m;
    };
    // ---- Side walls: tiled lower half, cream upper, checkout sign over the tills
    const wallC = '#fbe9d0', wainC = '#9fd3bd';
    const tiles = canvasTex('walltiles', 128, 128, (g) => { g.fillStyle = wainC; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } });
    this.rightWall = new THREE.Group(); S.add(this.rightWall);
    this.leftWall = new THREE.Group(); S.add(this.leftWall);
    for (const side of [0, 1]) {
      const G = side ? this.rightWall : this.leftWall;
      const x = side ? 0.15 : 0.85, fx = side ? -0.02 : 1.02;
      G.add(box(0.3, WALL_H, H - 1.3, wallC, x, WALL_H / 2, H / 2 + 0.35));
      const tt = tiles.clone(); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(H - 2, 1.2); tt.needsUpdate = true;
      const wain = new THREE.Mesh(new THREE.PlaneGeometry(H - 2, 1.2), new THREE.MeshLambertMaterial({ map: tt }));
      wain.position.set(fx, 0.6, H / 2); wain.rotation.y = side ? -Math.PI / 2 : Math.PI / 2; G.add(wain);
      G.add(box(0.06, 0.07, H - 2, '#e8775a', fx, 1.22, H / 2));
      G.add(upperWall(H + 0.4, fx, H / 2, side ? -Math.PI / 2 : Math.PI / 2));
    }
    this.segs.forEach((G, i) => G.add(upperWall(EB[i + 1] - EB[i] + 0.02, (EB[i] + EB[i + 1]) / 2, 1.005, 0)));
    // a "this wall can move" sign while there is room to grow
    this.expandSign = sprite(null, 0.34); this.expandSign.position.set(-0.25, 1.9, H / 2); this.rightWall.add(this.expandSign);
    const checkoutTex = canvasTex('checkout', 384, 112, (g, w, h) => {
      g.fillStyle = '#e8775a'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
      g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill();
      g.fillStyle = '#e8775a'; g.font = '700 54px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CHECKOUT', w / 2, h / 2 + 3);
    });
    const co = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), new THREE.MeshBasicMaterial({ map: checkoutTex, transparent: true }));
    co.position.set(2.6, 2.55, 2.4); S.add(co);
    // front ledge (diorama edge)
    this.segs.forEach((G, i) => G.add(box(FB[i + 1] - FB[i] + (i ? 0 : 0.3), 0.16, 0.2, '#e2b78e', (FB[i] + FB[i + 1]) / 2 - (i ? 0 : 0.15), 0.08, H - 0.9)));

    // Stockroom door on the right wall
    const sd = D.STOCKROOM_DOOR;
    const door = new THREE.Group();
    door.add(box(0.06, 2.2, 1.2, trimC, 0, 1.1, 0));
    door.add(box(0.06, 2.0, 1.0, '#c58f5a', -0.03, 1.0, 0));
    door.add(box(0.05, 0.22, 0.05, '#ffd166', -0.08, 1.0, 0.35));
    door.position.set(1.04, 0, sd.y + 0.5); door.rotation.y = Math.PI;
    door.userData.pick = { kind: 'stockroom' };
    S.add(door); this.pickables.push(door);
    const ssign = sprite(label('📦 Stockroom'), 0.28); ssign.position.set(1.25, 2.45, sd.y + 0.5); S.add(ssign);
    this.groundOnly = [door, ssign];
    this.stockLabel = sprite(null, 0.24); this.stockLabel.position.set(1.3, 2.15, sd.y + 0.5); S.add(this.stockLabel);

    // Pallet for deliveries
    const P = D.PALLET;
    this.pallet = new THREE.Group();
    this.pallet.add(box(0.9, 0.06, 0.9, '#c58f5a', 0, 0.12, 0));
    for (const z of [-0.35, 0, 0.35]) this.pallet.add(box(0.9, 0.09, 0.12, '#a8723f', 0, 0.045, z));
    this.palletBoxes = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Group();
      b.add(box(0.38, 0.3, 0.38, '#d9a86c', 0, 0, 0));
      b.add(box(0.06, 0.01, 0.39, '#f2d39f', 0, 0.155, 0));
      b.position.set(i % 2 ? 0.2 : -0.2, 0.31 + Math.floor(i / 4) * 0.31, (i % 4) < 2 ? -0.2 : 0.2);
      b.visible = false; this.pallet.add(b); this.palletBoxes.push(b);
    }
    this.pallet.position.set(P.x + 0.5, 0, P.y + 0.5);
    this.pallet.userData.pick = { kind: 'pallet' };
    S.add(this.pallet); this.pickables.push(this.pallet);
    this.palletLabel = sprite(null, 0.3); this.palletLabel.position.set(P.x + 0.5, 1.4, P.y + 0.5); S.add(this.palletLabel);

    // Light switch (back wall, left of the door)
    const LS = D.LIGHT_SWITCH;
    this.lightSwitch = new THREE.Group();
    this.lightSwitch.add(box(0.26, 0.38, 0.04, '#fffdf8', 0, 0, 0));
    this.switchToggle = box(0.08, 0.14, 0.06, '#e8775a', 0, 0.05, 0.03);
    this.lightSwitch.add(this.switchToggle);
    this.lightSwitch.position.set(LS.x + 0.5, 1.25, 1.04);
    this.lightSwitch.userData.pick = { kind: 'switch' };
    S.add(this.lightSwitch); this.pickables.push(this.lightSwitch);
    this.switchLabel = sprite(null, 0.22); this.switchLabel.position.set(LS.x + 0.5, 1.75, 1.1); S.add(this.switchLabel);
    this.lamps = [];

    // Cat bowl
    const B = D.CAT_BOWL;
    this.bowl = new THREE.Group();
    this.bowl.add(cyl(0.2, 0.15, 0.1, '#7ec4cf', 0, 0.05, 0));
    this.bowlFood = cyl(0.16, 0.16, 0.03, '#b5733d', 0, 0.1, 0);
    this.bowl.add(this.bowlFood);
    this.bowl.position.set(B.x + 0.5, 0, B.y + 0.5);
    this.bowl.userData.pick = { kind: 'bowl' };
    S.add(this.bowl); this.pickables.push(this.bowl);
    this.catBubble = sprite(null, 0.4); S.add(this.catBubble);

    // Messes and locked expansion zones
    this.messes = new Map();
    const tape = canvasTex('tape', 64, 64, (g) => { g.fillStyle = 'rgba(70,55,45,.28)'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(255,209,102,.55)'; g.lineWidth = 8; for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); } });
    void tape;

    // Cat bed
    const bed = new THREE.Group();
    bed.add(cyl(0.38, 0.42, 0.12, '#b39cd0', 0, 0.06, 0));
    bed.add(cyl(0.3, 0.3, 0.05, '#efe6ff', 0, 0.12, 0));
    bed.position.set(D.CAT_BED.x + 0.5, 0, D.CAT_BED.y + 0.5);
    S.add(bed);
    this.cat = buildCat();
    this.cat.root.userData.pick = { kind: 'cat' };
    S.add(this.cat.root); this.pickables.push(this.cat.root);

    // Tills
    this.tills = D.TILLS.map((T, i) => this.buildTill(T, i));
    this.groundOnly.push(bed, this.bowl, this.pallet, this.palletLabel, this.lightSwitch, this.switchLabel, this.cat.root, ...this.tills.flatMap(T => [T.g, T.lab]));
    if (this.basketStack) this.groundOnly.push(this.basketStack);
    // The stairs by the back wall (once there's a floor above): wooden steps rising into the wall.
    const ST = D.STAIRS, stairs = new THREE.Group();
    for (let k = 0; k < 5; k++) stairs.add(box(0.9, 0.16 * (k + 1), 0.22, k % 2 ? '#c58f5a' : '#d9a066', 0, 0.08 * (k + 1), 0.45 - k * 0.22));
    stairs.add(box(0.05, 1.1, 1.2, '#8a5a3b', -0.47, 0.75, 0));
    stairs.position.set(ST.x + 0.5, 0, ST.y + 0.25);
    stairs.userData.pick = { kind: 'stairs' };
    stairs.visible = false;
    S.add(stairs); this.pickables.push(stairs);
    this.stairs = stairs;
    this.stairsSign = sprite(null, 0.26); this.stairsSign.position.set(ST.x + 0.5, 2.0, ST.y + 0.6); this.stairsSign.visible = false; S.add(this.stairsSign);

    // Selected-row highlight (shelf view)
    this.rowGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.36), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.45, depthWrite: false }));
    this.rowGlow.visible = false; S.add(this.rowGlow);

    // Edit grid
    const gridTex = canvasTex('editgrid', (W - 2) * 32, (H - 2) * 32, (g) => {
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (D.RESERVED.has(x + ',' + y)) { g.fillStyle = 'rgba(232,108,62,.22)'; g.fillRect((x - 1) * 32, (y - 1) * 32, 32, 32); }
        g.strokeStyle = 'rgba(80,60,40,.28)'; g.lineWidth = 1.5; g.strokeRect((x - 1) * 32 + 1, (y - 1) * 32 + 1, 30, 30);
      }
    });
    this.editGrid = new THREE.Group(); this.editGrid.visible = false; S.add(this.editGrid);
    this.editGridParts = this.segs.map((_, i) => { const m = segPlane(gridTex, i, 0.02, { basic: true }); this.editGrid.add(m); return m; });
    this.ghost = null; this.ghostKey = '';
    this.selBox = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.5, depthWrite: false }));
    this.selBox.rotation.x = -Math.PI / 2; this.selBox.visible = false; S.add(this.selBox);

    // Destination ring for click-to-walk
    // Focus glow: a warm halo on the floor under the thing you can use, and a little swell
    this.focusGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex('focus-glow', 256, 256, (g) => {
      // a soft warm pool with a bright rounded outline, so it shows around the edges of whatever stands on it
      const grd = g.createRadialGradient(128, 128, 20, 128, 128, 128);
      grd.addColorStop(0, 'rgba(255,214,102,.55)'); grd.addColorStop(1, 'rgba(255,190,90,.15)');
      g.fillStyle = grd; g.beginPath(); g.roundRect(14, 14, 228, 228, 46); g.fill();
      g.shadowColor = 'rgba(255,200,80,.9)'; g.shadowBlur = 16;
      g.strokeStyle = '#ffd166'; g.lineWidth = 14; g.beginPath(); g.roundRect(18, 18, 220, 220, 44); g.stroke();
    }), transparent: true, depthWrite: false }));
    this.focusGlow.rotation.x = -Math.PI / 2; this.focusGlow.visible = false; this.focusGlow.renderOrder = 1; S.add(this.focusGlow);
    this.focus = null;   // { obj, box, base, until }
    this.destRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 32), new THREE.MeshBasicMaterial({ color: '#e8775a', transparent: true, opacity: 0.85, depthWrite: false }));
    this.destRing.rotation.x = -Math.PI / 2; this.destRing.visible = false;
    S.add(this.destRing);

    // Interaction marker
    const arrowTex = canvasTex('arrow', 96, 112, (g) => {
      g.lineJoin = 'round'; g.beginPath(); g.moveTo(30, 8); g.lineTo(66, 8); g.lineTo(66, 52); g.lineTo(88, 52); g.lineTo(48, 104); g.lineTo(8, 52); g.lineTo(30, 52); g.closePath();
      g.fillStyle = '#ff8f6b'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#5a3d2e'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.roundRect(36, 14, 9, 34, 5); g.fill();
    });
    this.arrow = sprite(arrowTex, 0.34); this.arrow.material.depthTest = false; this.arrow.renderOrder = 20; this.arrow.visible = false;
    S.add(this.arrow);

    // ---- Sky & weather: a smiling sun, drifting clouds, rain over the street
    this.sunSprite = artSprite('sun', 2.6, 0.5); this.sunSprite.position.set(W / 2 + 8, 9.2, -13); S.add(this.sunSprite);
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      const c = artSprite('cloud', 1.3 + (i % 3) * 0.45, 0.5);
      c.material = c.material.clone();
      c.position.set(-12 + i * 5.6, 7.2 + (i % 3) * 1.1, -13.2 + (i % 2) * 0.5); c.userData.speed = 0.2 + (i % 3) * 0.1;
      S.add(c); this.clouds.push(c);
    }
    const N = 900;
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    this.rainDrops = Array.from({ length: N }, () => ({ x: -8 + Math.random() * (W + 16), y: Math.random() * 8, z: -13 + Math.random() * 13.5 }));
    this.rain = new THREE.LineSegments(this.rainGeo, new THREE.LineBasicMaterial({ color: '#8fb6dc', transparent: true, opacity: 0.75 }));
    this.rain.frustumCulled = false; this.rain.visible = false; S.add(this.rain);

    // ---- Delivery truck: drives up, drops the boxes by the door, drives off
    this.truck = artSprite('truck', 2.4); this.truck.position.set(-24, 0, -4.3); this.truck.visible = false; S.add(this.truck);
    this.truckState = 'away'; this.truckT = 0; this.lastPallet = null; this.doorHold = 0;
    const cour = makeChar(lookSpec({ body: 'boy', skin: 2, hair: 6, hairColor: '#2d2a3a', eye: '#7a4a2a', shirt: '#7ec4cf', apron: '#f4a261', acc: 'cap', spr: 'courier' }, '#f4a261'));
    cour.root.visible = false; S.add(cour.root);
    cour.stack = [0, 1].map(i => { const b = artSprite('carton', 0.34, 0.5); b.position.set(0, 0.98 + i * 0.27, 0.3); b.visible = false; cour.root.add(b); return b; });
    this.courier = Object.assign(cour, { queue: 0, busy: false, leg: 0, hold: 0, x: 0, y: 0 });
    this.flyers = []; this.toPallet = 0;
  }

  // Something flying along a curve: boxes from the truck, items onto shelves, into baskets.
  fly(sp, pts, dur, delay = 0, onEnd, opts = {}) {
    sp.visible = false; this.scene.add(sp);
    this.flyers.push({ sp, pts, dur, t: -delay, onEnd, shrink: opts.shrink, spin: opts.spin || 0, h: sp.scale.y, w: sp.scale.x });
  }
  updateFlyers(dt) {
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt;
      if (f.t < 0) continue;
      const u = Math.min(1, f.t / f.dur), e = 1 - (1 - u) ** 3;   // ease-out: quick start, gentle landing
      f.sp.visible = true;
      bez3(f.sp.position, ...f.pts, e);
      const sq = 1 + Math.sin(u * Math.PI) * 0.15;
      const sh = f.shrink && u > 0.7 ? 1 - (u - 0.7) / 0.3 * 0.8 : 1;
      f.sp.scale.set(f.w * sh / sq, f.h * sh * sq, 1);
      if (f.spin) f.sp.material.rotation = Math.sin(u * Math.PI) * f.spin;
      if (u >= 1) { this.scene.remove(f.sp); this.flyers.splice(i, 1); if (f.onEnd) f.onEnd(); }
    }
  }
  palletSlot(i) {
    const b = this.palletBoxes[Math.min(i, this.palletBoxes.length - 1)];
    return this.pallet.position.clone().add(b.position);
  }
  // Sim events that deserve a little animation.
  event(ev, s) {
    if (ev.type === 'unload') {
      const sd = D.STOCKROOM_DOOR, n = Math.min(6, Number(String(ev.text).match(/[0-9]+/)?.[0]) || 1);
      for (let i = 0; i < n; i++) {
        const a = this.palletSlot(i), d = v3(1.2, 0.9, sd.y + 0.5);
        this.fly(artSprite('carton', 0.42, 0.5), [a, v3(a.x, a.y + 1.4, a.z + 0.6), v3(d.x - 1, d.y + 1.2, d.z), d], 0.75, i * 0.12, null, { shrink: true, spin: 0.4 });
      }
    } else if (ev.type === 'stock' && ev.slot != null) {
      // one item hops from the box at your feet onto the shelf
      const F = this.fixtures.get(ev.f); if (!F || !F.slots[ev.r]) return;
      const k = Math.max(0, Math.min(F.slots[ev.r].length - 1, ev.slot));
      const to = F.group.position.clone().add(F.slots[ev.r][k].position);
      const from = v3(F.group.position.x + (Math.random() - 0.5) * 0.3, 0.25, F.group.position.z + 1.1);
      F.inflight[ev.r] = (F.inflight[ev.r] || 0) + 1;
      const sp = sprite(productTex(ev.p), 0.24); sp.renderOrder = 5;
      this.fly(sp, [from, v3(from.x, to.y + 0.6, from.z - 0.2), v3(to.x, to.y + 0.45, to.z + 0.2), to], 0.32, 0, () => {
        F.inflight[ev.r] = Math.max(0, F.inflight[ev.r] - 1); F.bump = { r: ev.r, k, t: 0 };
      }, { spin: 0.5 });
    } else if (ev.type === 'take') {
      const F = this.fixtures.get(ev.f), ch = this.chars.get('c' + ev.c);
      if (!F || !ch || !F.slots[ev.r]) return;
      const row = s.fixtures.find(f => f.id === ev.f)?.rows[ev.r];
      for (let i = 0; i < Math.min(3, ev.n || 1); i++) {
        const k = Math.max(0, Math.min(F.slots[ev.r].length - 1, (row ? row.n : 0) + i));
        const a = F.group.position.clone().add(F.slots[ev.r][k].position);
        const b = ch.root.position.clone(); b.y = 0.55;
        this.fly(sprite(productTex(ev.p), 0.22), [a, v3(a.x, a.y + 0.5, a.z + 0.3), v3(b.x, b.y + 0.8, b.z), b], 0.45, i * 0.1, null, { shrink: true });
      }
    }
  }

  buildTill(T, i) {
    const S = this.scene, ty = T.y;
    const g = new THREE.Group();
    g.position.y = -0.2;
    g.add(box(0.9, 0.88 - 0.2, 1.96, '#9fd3bd', 2.5, 0.44 + 0.1, ty + 1));
    g.add(box(0.98, 0.06, 2.02, '#f4c38f', 2.5, 0.9, ty + 1));
    // belt (customer end at +z), scanner, bag (cashier's left)
    const beltTex = canvasTex('belt', 32, 256, (c) => { c.fillStyle = '#4b4048'; c.fillRect(0, 0, 32, 256); c.fillStyle = '#6a5d66'; for (let y = 0; y < 256; y += 32) c.fillRect(0, y, 32, 6); });
    const bt = beltTex.clone(); bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(1, 1.3); bt.needsUpdate = true;
    const belt = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.22), new THREE.MeshLambertMaterial({ map: bt }));
    belt.rotation.x = -Math.PI / 2; belt.position.set(2.62, 0.935, ty + 1.36); belt.receiveShadow = true; g.add(belt);
    g.add(box(0.04, 0.05, 1.24, '#d8d2c8', 2.4, 0.945, ty + 1.36), box(0.04, 0.05, 1.24, '#d8d2c8', 2.84, 0.945, ty + 1.36));
    g.add(box(0.36, 0.02, 0.26, '#7fd4ff', 2.62, 0.935, ty + 0.56, { emissive: '#2f8fbf' }));
    const bag = new THREE.Group();
    { const K = '#d9b38c', bw = 0.36, bh = 0.34, bd = 0.26, t = 0.015;
      bag.add(box(bw, t, bd, K, 0, t / 2, 0));
      for (const s of [-1, 1]) { bag.add(box(t, bh, bd, K, s * bw / 2, bh / 2, 0)); bag.add(box(bw, bh, t, K, 0, bh / 2, s * bd / 2)); }
      const fold = box(bw + 0.01, 0.04, bd + 0.01, '#c99f72', 0, bh - 0.02, 0); bag.add(fold);
      const dot = cyl(0.06, 0.06, 0.006, '#e8625a', -bw / 2 - 0.004, bh * 0.45, 0); dot.rotation.z = Math.PI / 2; bag.add(dot);
      for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 6, 16, Math.PI), mat('#b98557')); hd.position.set(0, bh, s * 0.07); bag.add(hd); }
    }
    bag.position.set(2.55, 0.93, ty + 0.18); bag.visible = false; g.add(bag);
    // register screen on the far edge, facing the cashier
    const scr = document.createElement('canvas'); scr.width = 256; scr.height = 160;
    const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace;
    g.add(cyl(0.03, 0.03, 0.5, '#4a3b32', 2.9, 1.15, ty + 0.3));
    g.add(box(0.06, 0.34, 0.5, '#4a3b32', 2.9, 1.5, ty + 0.3));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.3), new THREE.MeshBasicMaterial({ map: scrTex }));
    screen.rotation.y = -Math.PI / 2; screen.position.set(2.865, 1.5, ty + 0.3); g.add(screen);
    // card reader & drawer
    g.add(box(0.14, 0.06, 0.2, '#4a3b32', 2.22, 0.96, ty + 0.62));
    const readerLight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.12), new THREE.MeshToonMaterial({ color: '#bff0dc', emissive: '#3fb27f', emissiveIntensity: 0.4 }));
    readerLight.position.set(2.22, 0.995, ty + 0.62); g.add(readerLight);
    g.add(box(0.06, 0.05, 0.34, '#3e3640', 2.33, 0.95, ty + 0.62));                 // the swipe slot
    g.add(box(0.012, 0.03, 0.34, '#1f1a22', 2.33, 0.97, ty + 0.62));
    const tcan = document.createElement('canvas'); tcan.width = 256; tcan.height = 176;
    const ttex = new THREE.CanvasTexture(tcan); ttex.colorSpace = THREE.SRGBColorSpace;
    const tscreen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.11), new THREE.MeshBasicMaterial({ map: ttex }));
    tscreen.rotation.set(-Math.PI / 2 + 0.35, 0, -Math.PI / 2); tscreen.position.set(2.2, 1.0, ty + 0.62); g.add(tscreen);
    // the cash drawer: tucked under the counter top, slides out toward the cashier
    const drawer = new THREE.Group();
    drawer.add(box(0.5, 0.12, 0.62, '#e9b98a', 0, 0, 0));
    drawer.add(box(0.46, 0.02, 0.58, '#8a5a35', 0, 0.06, 0));
    [['#7fb3e0', -0.21], ['#f2c94c', -0.07], ['#8ccf86', 0.07], ['#b9a3e3', 0.21]].forEach(([c, z]) => {
      for (let k = 0; k < 3; k++) { const n = box(0.3, 0.012, 0.12, c, 0.04, 0.075 + k * 0.012, z); n.castShadow = false; drawer.add(n); }
    });
    for (const z of [-0.1, 0.1]) for (const x of [-0.17]) { const c = cyl(0.04, 0.04, 0.03, '#e3c35a', x, 0.085, z); drawer.add(c); }
    drawer.position.set(2.27, 0.78, ty + 1.05); g.add(drawer);
    g.add(box(0.04, 0.16, 1.2, '#e9b98a', 2.03, 0.65, ty + 1));
    // customer-facing sign
    const lab = sprite(label(`Till ${i + 1}`), 0.24); lab.position.set(2.9, 1.95, ty + 1.2); g.add(lab);
    S.add(g);
    // staff cashier (hired)
    const staff = makeChar(staffLook('cashier'));
    staff.root.position.set(1.5, 0, ty + 1); staff.root.visible = false; S.add(staff.root);
    const lock = sprite(null, 0.28); lock.position.set(2.5, 1.7, ty + 1); S.add(lock);
    const hand = sprite(moneyTex(100), 0.26); hand.visible = false; hand.renderOrder = 6; S.add(hand);
    g.userData.pick = { kind: 'till', i };
    this.pickables.push(g);
    return { g, lab, belt: bt, screen: scr, scrTex, scrSig: '', bag, staff, lock, hand, items: [], ty, locked: null, drawer, readerLight, open: 0, tcan, ttex, tsig: '' };
  }

  // ---------------- dynamic fixtures / decor
  syncFixtures(s) {
    const seen = new Set();
    for (const f of s.fixtures) {
      seen.add(f.id);
      let F = this.fixtures.get(f.id);
      if (!F || F.type !== f.type) {
        if (F) this.removeObj(F.group);
        const m = buildFixtureModel(f.type);
        F = { group: m.group, rows: m.rows, type: f.type, slots: [], inflight: [], w: D.FIXTURES[f.type].w };
        F.sign = new THREE.Group();
        F.board = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.34), new THREE.MeshBasicMaterial({ transparent: true }));
        F.sign.add(F.board);
        for (const sx of [-0.4, 0.4]) { const str = cyl(0.008, 0.008, 0.7, '#8a6a52', sx, 0.52, 0); str.castShadow = false; F.sign.add(str); }
        F.sign.position.set(0, 2.2, 0.15); m.group.add(F.sign);
        // enough spots for the smallest products; each row is laid out for whatever it holds
        const maxSlots = Math.round(D.FIXTURES[f.type].cap * 1.6) + 2;
        F.layoutKey = [];
        const shelfLike = ['wood', 'wide', 'bread', 'cooler', 'fridge', 'toyshelf'].includes(f.type);
        m.rows.forEach((r, i) => {
          const nx = m.rows[i + 1];
          r.clear = nx && Math.abs(nx.z - r.z) < 0.1 ? nx.y - r.y - 0.06 : shelfLike ? 0.44 : 0.56;
        });
        for (const r of m.rows) {
          const row = [];
          for (let k = 0; k < maxSlots; k++) { const sp = sprite(null, 0.27); sp.visible = false; m.group.add(sp); row.push(sp); }
          F.slots.push(row);
        }
        m.group.userData.pick = { kind: 'fixture', id: f.id };
        this.scene.add(m.group); this.pickables.push(m.group);
        this.fixtures.set(f.id, F);
      }
      placeObj(F.group, f, F.w);
      if (F.bump) F.bump.t += 1 / 60;
      f.rows.forEach((row, ri) => {
        const sps = F.slots[ri];
        if (F.layoutKey[ri] !== (row.p || '')) { F.layoutKey[ri] = row.p || ''; this.layoutRow(F.rows[ri], sps, row.p, f.type); }
        const shown = row.p ? Math.max(0, Math.min(sps.length, row.n - (F.inflight[ri] || 0))) : 0;
        const tex = row.p ? productTex(row.p) : null;
        sps.forEach((sp, k) => {
          if (k < shown) { setSprite(sp, tex); sp.material.opacity = 1; }
          else if (k === 0 && row.p && row.n === 0) { setSprite(sp, tex); sp.material.opacity = 0.28; }
          else sp.visible = false;
          // a little squash when an item lands
          const b = F.bump && F.bump.r === ri && F.bump.k === k && F.bump.t < 0.25 ? Math.sin(F.bump.t / 0.25 * Math.PI) : 0;
          sp.position.y = sp.userData.y0 + b * 0.05;
        });
      });
      const firstP = f.rows.find(r => r.p);
      const catKey = firstP ? D.PRODUCT_BY_ID[firstP.p].cat : D.FIXTURES[f.type].cats[0];
      const st = signTex(catKey, firstP ? firstP.p : null, f.name);
      if (F.board.material.map !== st) { F.board.material.map = st; F.board.material.needsUpdate = true; }
    }
    for (const [id, F] of this.fixtures) if (!seen.has(id)) { this.removeObj(F.group); this.fixtures.delete(id); }

    const seenD = new Set();
    for (const d of s.decor) {
      seenD.add(d.id);
      let o = this.decor.get(d.id);
      if (!o) {
        o = buildDecorModel(d.type);
        o.userData.pick = { kind: 'decor', id: d.id };
        this.scene.add(o); this.pickables.push(o); this.decor.set(d.id, o);
      }
      placeObj(o, d, D.DECOR[d.type].w);
      o.traverse(c => { if (c.userData.fish != null) c.position.x = -0.5 + c.userData.fish * 0.5 + Math.sin(this.t * 0.8 + c.userData.fish * 2) * 0.25; });
    }
    for (const [id, o] of this.decor) if (!seenD.has(id)) { this.removeObj(o); this.decor.delete(id); }
  }
  // Place a row's items by product size: small things three deep and many across,
  // big sacks one deep and stacked two high. Fill left to right, front to back, then up.
  // Stack only as high as the space above the row allows (no poking into the board above); whatever
  // doesn't fit in layers goes further back, like a real shelf. Fill each column front to back, then up.
  layoutRow(r, sps, p, type) {
    const sz = D.sizeOf(p), span = r.x1 - r.x0 + 0.24, clear = r.clear ?? 0.44;
    const h = Math.min(sz.h, clear / 0.92);                                  // tall things shrink to fit
    const cols = Math.max(1, Math.floor(span / sz.w));
    const need = type ? D.rowCap(type, p) : sps.length;
    const fitLayers = Math.max(1, 1 + Math.floor((clear - h * 0.92) / (h * 0.8)));
    const layers = Math.min(fitLayers, Math.max(1, Math.ceil(need / (cols * sz.deep))));
    const deep = Math.max(sz.deep, Math.ceil(need / (cols * layers))), per = cols * deep;
    const dz = Math.min(0.2, 0.5 / deep), base = r.y - 0.125;              // top of the board
    sps.forEach((sp, k) => {
      const layer = Math.floor(k / per), idx = k % per, col = Math.floor(idx / deep), d = idx % deep;
      const x = r.x0 - 0.12 + (col + 0.5) * span / cols + (d % 2 ? sz.w * 0.1 : 0);
      sp.center.set(0.5, 0.055);                                             // stand on the board
      sp.position.set(x, base + Math.min(layer, fitLayers - 1) * h * 0.8 + d * 0.012, r.z + 0.1 - d * dz);
      sp.userData.y0 = sp.position.y;
      sp.userData.h = h * (1 - d * 0.04);
      sp.renderOrder = layer * 8 + (deep - d);
    });
  }
  removeObj(o) {
    this.scene.remove(o);
    const i = this.pickables.indexOf(o);
    if (i >= 0) this.pickables.splice(i, 1);
  }

  // ---------------- graphics quality: high (sharp, soft 2048 shadows) · medium · low (1× pixels, small shadows)
  setQuality(q) {
    if (!QUALITY[q] || q === this.quality) return;
    const Q = QUALITY[q];
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
    if (this._w) this.renderer.setSize(this._w, this._h, false);
    this.renderer.shadowMap.type = Q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.renderer.shadowMap.needsUpdate = true;
  }

  // ---------------- camera
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this._w === w && this._h === h) return;
    this._w = w; this._h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  // Distance needed so that `width` world units fit horizontally.
  fitDist(width, height) {
    const tv = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return Math.max(height / (2 * tv), width / (2 * tv * this.camera.aspect));
  }
  cameraGoal(s, ctx) {
    const a = this.camera.aspect;
    if (ctx.view === 'shelf') {
      const f = s.fixtures.find(f => f.id === ctx.viewArg);
      if (f) {
        const w = D.FIXTURES[f.type].w, c = centerOf(f, w), [dx, dz] = ROT_DIR3[f.rot || 0];
        const d = this.fitDist(w + 1.4, 2.6), off = a > 1 ? 0.35 : 0;
        const lx = c.x - off * dz, lz = c.z + off * dx;          // nudge left (as seen from the front) to make room for the side buttons
        return { look: v3(lx, 0.95, lz), pos: v3(lx + dx * d, 1.5, lz + dz * d) };
      }
    }
    if (ctx.view === 'till') {
      const ty = D.TILLS[ctx.viewArg].y;
      // Portrait: look down more steeply (the camera backs off a lot to fit the width and
      // must stay above the left wall), aimed so the counter sits above the till panel.
      const portrait = a < 1;
      const look = portrait ? v3(2.4, 0.95, ty + 1.05) : v3(2.95, 1.0, ty + 1.05 + (a > 1.2 ? 0.45 : 0));
      const dir = (portrait ? v3(-0.9, 1.25, 0) : v3(-1.55, 1.0, 0)).normalize();   // over the counter, at the customer
      const d = Math.max(2.0, this.fitDist(a > 1.2 ? 3.2 : 2.2, 1.7));
      return { look, pos: look.clone().addScaledVector(dir, d) };
    }
    if (ctx.view === 'title' || ctx.view === 'creator') {
      // Outside on the street, looking at the shop front.
      const far = a < 1 ? 1.7 : 1;
      // on a phone the card fills the lower half, so the shop sits higher in the frame
      const look = v3(ctx.view === 'creator' && a > 1 ? 6.5 : 9.4, a < 1 ? 0.4 : 2.1, -0.5);
      return { look, pos: v3(11.4, 2.7 + far, -9.8 * far) };
    }
    if (ctx.view === 'edit' && ctx.plan) {
      // Plan view: the whole shop from straight above (a hair of tilt keeps "up" pointing to the back wall)
      const R = D.wallX(s.zone) + 1, look = v3(R / 2, 0, H / 2);
      const d = this.fitDist(R + 1, H + 1) * 1.04;
      return { look, pos: look.clone().addScaledVector(v3(0, 1, 0.02).normalize(), d) };
    }
    if (ctx.view === 'edit') {
      // Build mode keeps a comfortable zoom; a wide shop pans sideways (drag the floor).
      const R = D.wallX(s.zone) + 1, fitW = Math.min(R - 0.5, 18.5);
      this.editW = fitW;
      const half = fitW / 2, lo = Math.min(half, R / 2 - 3), hi = Math.max(R - half, R / 2 + 3);
      this.editX = Math.min(hi, Math.max(lo, this.editX ?? lo));
      const look = v3(this.editX, 0, H / 2 - 0.2);
      const d = this.fitDist(fitW, H * 0.75) * 1.02;
      return { look, pos: look.clone().addScaledVector(v3(0, 0.86, 0.5).normalize(), d) };
    }
    if (ctx.view === 'world' && s.story <= 2 && (this.truckState === 'coming' || this.truckState === 'parked' || this.flyers.length || this.courier.busy)) {
      // eye level, looking out through the shop window at the street
      const look = v3(9.6, 1.25, -2.2);
      return { look, pos: look.clone().add(v3(0, 1.3, 9.4 * (a < 1 ? 1.25 : 1))) };
    }
    // Shop view: a low, friendly angle facing the back wall (shelves and the shop window),
    // following you sideways. Drag to look around; walking brings the camera back.
    const p = ctx.selfPos || { x: W / 2, y: H / 2 };
    const zoom = (a < 0.8 ? 1.45 : a < 1.3 ? 1.15 : 1) * (this.zoom || 1);
    const R = D.wallX(s.zone) + 1, halfW = Math.min(R / 2, 5.5 * zoom * Math.max(1, a / 1.6));
    const fx = this.free ? this.free.x : p.x, fz = this.free ? this.free.z : p.y - 2.2;
    // the further out you zoom, the less the camera may slide toward the front, so the floor's near edge stays off screen
    const zMax = H - 4.5 - Math.max(0, (this.zoom || 1) - 1) * 6;
    this.free && (this.free.x = Math.min(R - halfW, Math.max(halfW, this.free.x)), this.free.z = Math.min(zMax, Math.max(2.4, this.free.z)));
    const look = v3(Math.min(R - halfW, Math.max(halfW, fx)), 0.9, Math.min(zMax, Math.max(2.4, fz)));
    // right-drag (or Q / E) turns the view a little either way; the shop's walls frame every angle
    return { look, pos: look.clone().add(v3(0, 5.0 * zoom, 8.6 * zoom).applyAxisAngle(v3(0, 1, 0), this.yaw || 0)) };
  }

  // ---------------- per-frame sync
  // Draw the floor the viewer is on (ctx.floor): only its things and people; the till, pallet, cat and the
  // rest of the downstairs furniture hide upstairs. (The 2D side view replaces this; see docs/PLAN.md.)
  update(s, ctx, dt) {
    const floor = ctx.floor || 0, n = s.floors || 1;
    this.viewFloor = floor;
    this.drawFloor(floorView(s, floor), ctx, dt);
    for (const o of this.groundOnly) if (floor) o.visible = false;
    if (floor) this.catBubble.visible = false;
    this.stairs.visible = n > 1;
    if (n > 1) {
      const to = floor + 1 < n ? floor + 1 : 0, F = D.FLOORS[to];
      setSprite(this.stairsSign, label(`${to > floor ? '⬆' : '⬇'} ${F.icon} ${F.name}`), 0.26);
    } else this.stairsSign.visible = false;
  }
  drawFloor(s, ctx, dt) {
    this.t += dt; this._dt = dt;
    this.resize();
    const t = this.t;
    const { me, selfPos, solo, view } = ctx;

    const goal = this.cameraGoal(s, ctx);
    const k = ctx.snap ? 1 : 1 - Math.exp(-dt * 6);
    this.camPos.lerp(goal.pos, k); this.camLook.lerp(goal.look, k);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);

    // Light: warm evening once the shop has closed for the day
    const tt = s.phase === 'open' ? s.time / D.DAY_LEN : s.phase === 'closed' ? 0 : 1;
    const eve = Math.max(0, (tt - 0.6) / 0.4);
    // Lights off: a dim, blue-ish shop until someone flips the switch.
    const lit = s.lights ? 1 : 0;
    this.lit = (this.lit ?? lit) + (lit - (this.lit ?? lit)) * Math.min(1, dt * 5);
    const L = this.lit;
    this.sun.color.set('#fff1dc').lerp(new THREE.Color('#ffb27a'), eve);
    this.sun.intensity = (2.0 - eve * 0.5) * (0.45 + 0.55 * L);
    this.hemi.intensity = (1.8 - eve * 0.35) * (0.4 + 0.6 * L);
    this.hemi.color.set('#fff6ea').lerp(new THREE.Color('#9fb3d9'), 1 - L);
    const wx = s.weather || 'sunny';
    this.scene.background.set(wx === 'rain' ? '#a9b9c9' : wx === 'cloudy' ? '#c9d7e2' : '#bfe3f2').lerp(new THREE.Color('#f2b79c'), eve * 0.7);
    if (wx === 'rain') { this.sun.intensity *= 0.78; this.hemi.intensity *= 0.88; } else if (wx === 'cloudy') this.sun.intensity *= 0.88;
    this.sunSprite.visible = wx === 'sunny';
    this.clouds.forEach((c, i) => {
      c.visible = i < (wx === 'sunny' ? 3 : 8);
      c.position.x += dt * c.userData.speed * (wx === 'rain' ? 1.6 : 1);
      if (c.position.x > W + 16) c.position.x = -16;
      c.material.color.set(wx === 'rain' ? '#aab5c2' : wx === 'cloudy' ? '#eef2f6' : '#ffffff');
    });
    this.rain.visible = wx === 'rain';
    for (const rg of this.rainGlass) { rg.visible = wx === 'rain'; rg.material.map.offset.y += dt * 0.08; }
    for (const b of this.beams) { b.visible = wx === 'sunny' && eve < 0.85; b.material.opacity = (0.62 - eve * 0.4) * (0.85 + 0.15 * Math.sin(t * 0.8 + b.position.x)); }
    if (this.rain.visible) {
      const a = this.rainGeo.attributes.position.array;
      this.rainDrops.forEach((d, i) => {
        d.y -= dt * 11; d.x -= dt * 1.2;
        if (d.y < 0) { d.y += 8; d.x = -8 + Math.random() * (W + 16); }
        a[i * 6] = d.x; a[i * 6 + 1] = d.y; a[i * 6 + 2] = d.z;
        a[i * 6 + 3] = d.x + 0.05; a[i * 6 + 4] = d.y + 0.38; a[i * 6 + 5] = d.z;
      });
      this.rainGeo.attributes.position.needsUpdate = true;
    }
    for (const b of this.lamps) b.material = mat(s.lights ? '#fff3c4' : '#9a8f80', s.lights ? { emissive: '#ffd166' } : {});
    this.switchToggle.position.y = s.lights ? 0.06 : -0.06;
    this.switchToggle.material = mat(s.lights ? '#4caf7d' : '#e8775a');
    if (!s.lights && (s.phase === 'closed' || s.phase === 'after') && view === 'world') { setSprite(this.switchLabel, label('💡 Lights', '#7a4a10', '#ffe27a'), 0.24); this.switchLabel.position.y = 1.75 + Math.sin(t * 4) * 0.05; }
    else this.switchLabel.visible = false;

    // Cat bowl & hunger
    this.bowlFood.visible = !!s.cat.fed;
    if (!s.cat.fed && s.phase !== 'summary') { setSprite(this.catBubble, bubbleTex('🍽️'), 0.4); this.catBubble.position.set(this.cat.root.position.x, 0.95 + Math.sin(t * 3) * 0.04, this.cat.root.position.z); }
    else this.catBubble.visible = false;

    // the basket stack by the door: one fewer for each basket out on the floor
    if (this.basketStack) {
      const left = Math.max(1, 5 - Math.min(4, s.basketsOut || 0)), kids = this.basketStack.children;
      for (let i = 0; i < 5; i++) kids[i].visible = i < left;
      kids[5].position.y = 0.08 + (left - 1) * 0.09 + 0.1;
    }
    // Messes
    const seenM = new Set();
    for (const m of s.mess) {
      seenM.add(m.id);
      let o = this.messes.get(m.id);
      if (!o) {
        o = buildMess(m.type, m.id);
        o.position.set(m.x + 0.5, 0, m.y + 0.5);
        o.userData.pick = { kind: 'mess', id: m.id };
        this.scene.add(o); this.pickables.push(o); this.messes.set(m.id, o);
      }
      o.scale.setScalar(0.6 + m.hp * 0.15);
      // foam bubbles while someone scrubs it
      const scrubbing = this.scrubs && this.scrubs.some(q => this.t - q.t < 0.7 && Math.abs(q.x - (m.x + 0.5)) < 0.3 && Math.abs(q.y - (m.y + 0.5)) < 0.3);
      o.userData.foam.forEach((b, i) => {
        const u = (this.t * 1.6 + i * 0.37) % 1;
        b.visible = scrubbing;
        b.position.y = 0.04 + u * 0.22; b.scale.setScalar((1 - u) * (0.6 + (i % 3) * 0.25));
      });
    }
    for (const [id, o] of this.messes) if (!seenM.has(id)) { this.removeObj(o); this.messes.delete(id); }

    // Locked expansion zones
    const wallTile = D.wallX(s.zone);
    this.segs.forEach((G, i) => { G.visible = i <= s.zone; });
    this.rightWall.position.x += (wallTile - this.rightWall.position.x) * (this.rightWall.position.x ? Math.min(1, dt * 3) : 1);
    const ex = D.EXPANSIONS[s.zone];
    if (ex && view === 'edit') setSprite(this.expandSign, label(`🏗️ Expand → ${ex.name}`, '#7a4a10', '#ffe27a'), 0.34); else this.expandSign.visible = false;

    this.syncFixtures(s);
    const shop = s.shopName || 'Sunny Aisles';
    if (shop !== this._shop) { this._shop = shop; for (const m of [this.outSign, this.inSign]) { m.material.map = this.signTex(shop); m.material.needsUpdate = true; } }
    for (const [id, F] of this.fixtures) F.sign.visible = !(view === 'shelf' && ctx.viewArg === id);
    setSprite(this.openSign, s.phase === 'open' ? label('OPEN', '#ffffff', '#4caf7d') : label('CLOSED', '#ffffff', '#e86c6c'), 0.26);
    this.updateTruck(s, dt);
    this.updateFlyers(dt);
    if (this.anims) for (let k = this.anims.length - 1; k >= 0; k--) { const a = this.anims[k]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.step(u); if (u >= 1) { this.anims.splice(k, 1); a.end && a.end(); } }
    this.doorHold = Math.max(0, this.doorHold - dt);
    { const inside = this.camera.position.z > 1.2; for (const m of this.upperWalls) m.visible = inside; }
    this.titleDeco.visible = view === 'title' || view === 'creator';
    // automatic doors: they slide open for anyone walking up to them (customers, you, helpers)
    const atDoor = (o) => o && o.y < 2.3 && Math.abs(o.x - 9) < 1.6;
    const near = this.doorHold > 0 || s.customers.some(atDoor) || Object.values(s.players).some(atDoor) || atDoor(ctx.selfPos) || Object.values(s.staff || {}).some(atDoor);
    for (const d of this.doors) d.position.x += ((d.userData.home + (near ? d.userData.sx * 0.8 : 0)) - d.position.x) * Math.min(1, dt * 6);

    // Pallet & stockroom
    this.palletBoxes.forEach((b, i) => { b.visible = i < s.pallet.length - this.toPallet; });
    if (s.pallet.length) {
      setSprite(this.palletLabel, label(`📦 ${s.pallet.length} at the door!`, '#7a4a10', '#ffe27a'), 0.28);
      this.palletLabel.position.y = 1.3 + Math.sin(t * 4) * 0.05;
    } else this.palletLabel.visible = false;
    setSprite(this.stockLabel, label(`${s.stock.length}/${D.UPGRADES.storage.levels[s.up.storage]} boxes`), 0.22);

    // Tills
    s.tills.forEach((st, i) => this.updateTill(s, st, i, dt, view === 'till' && ctx.viewArg === i));

    // Characters
    const alive = new Set();
    for (const c of s.customers) {
      const id = 'c' + c.id;
      alive.add(id);
      const ch = this.getChar(id, () => customerLook(c));
      this.moveChar(ch, c.x, c.y, Math.atan2(c.fx, c.fy), dt, solo);
      setFace(ch, c.state === 'leave' && c.mood >= 60 || (c.emoteT > 0 && /😊|😍|🥰|😻/.test(c.emote || '')) ? 'happy' : c.mood < 40 ? 'sad' : 'normal', dt);
      ch.basket = !!c.hasBasket && c.state !== 'atTill';
      let bub = null;
      if (c.emoteT > 0 && c.emote) bub = c.emote;
      else if (['toShelf', 'pick', 'toEmpty', 'waitStock'].includes(c.state) && c.list[c.idx]) bub = 'P:' + c.list[c.idx].p;
      else if (c.state === 'queue' || c.state === 'atTill') bub = c.mood < 35 ? '😠' : c.mood < 55 ? '😐' : null;
      if (bub && !(view === 'till' && c.state === 'atTill')) setSprite(ch.bubble, bub.startsWith('P:') ? bubbleProd(bub.slice(2)) : bubbleTex(bub), 0.5); else ch.bubble.visible = false;
      if (c.reg && view !== 'till') {
        const h = Math.min(D.MAX_HEARTS, Math.floor((s.friends[c.reg] || 0) / D.HEART_XP));
        setSprite(ch.tag, label(`${c.reg} ${h ? '💛'.repeat(h) : '🤍'}`, '#7a4a10', '#fff1c8'), 0.2);
        ch.tag.position.y = ch.bubble.visible ? 2.32 : 1.55;
      } else ch.tag.visible = false;
      // mood meter: a little bar over shoppers in the shop view (not while leaving)
      if (!ch.mood) { ch.mood = sprite(null, 0.21); ch.mood.material.depthTest = false; ch.mood.renderOrder = 8; ch.root.add(ch.mood); }
      const showMood = view === 'world' && c.state !== 'leave' && c.state !== 'gone' && c.state !== 'toBaskets';
      if (showMood) { setSprite(ch.mood, moodTex(c.mood), 0.21); ch.mood.position.y = ch.tag.visible ? (ch.bubble.visible ? 2.12 : 1.36) : ch.bubble.visible ? 2.12 : 1.5; }
      else ch.mood.visible = false;
    }
    for (const p of Object.values(s.players)) {
      const isMe = p.id === me;
      const pos = isMe && selfPos ? selfPos : p;
      alive.add(p.id);
      const ch = this.getChar(p.id, () => lookSpec(p.look, p.color)); ch.canMop = true;
      this.moveChar(ch, pos.x, pos.y, Math.atan2(pos.ax ?? p.fx, pos.ay ?? p.fy), dt, solo || isMe);
      setFace(ch, p.emote ? 'happy' : 'normal', dt);
      ch.root.visible = !(isMe && (view === 'till' || view === 'shelf'));
      if (p.emote) setSprite(ch.bubble, bubbleTex(p.emote), 0.5); else ch.bubble.visible = false;
      if (!solo) setSprite(ch.tag, label(p.name, '#ffffff', new THREE.Color(p.color).multiplyScalar(0.62).getStyle()), 0.22);
    }
    // Hired staff
    const anyOp = s.tills.some(t => t.op);
    for (const [role, w] of Object.entries(s.staff || {})) {
      const id = 'w' + role, st = D.STAFF[role];
      alive.add(id);
      const ri = Object.keys(D.STAFF).indexOf(role);
      const ch = this.getChar(id, () => staffLook(role)); ch.canMop = role === 'janitor';
      this.moveChar(ch, w.x, w.y, Math.atan2(w.fx, w.fy), dt, solo);
      setFace(ch, w.task ? 'normal' : 'happy', dt);
      ch.root.visible = role !== 'bagger' || (anyOp && view !== 'till');
      ch.carry = !!(w.carry && w.carry.length) && role === 'porter';
      setSprite(ch.tag, label(`${st.icon} ${w.name || st.name}`, '#ffffff', new THREE.Color(st.color).multiplyScalar(0.7).getStyle()), 0.19);
      ch.tag.position.y = 1.55;
      const busy = role === 'janitor' && w.task ? '🧽' : role === 'stocker' && w.carry ? 'P:' + w.carry[0].p : null;
      if (busy) { setSprite(ch.bubble, busy.startsWith('P:') ? bubbleProd(busy.slice(2)) : bubbleTex(busy), 0.38); ch.bubble.position.y = 1.85; } else ch.bubble.visible = false;
    }
    for (const [id, ch] of this.chars) if (!alive.has(id)) { this.scene.remove(ch.root); ch.model.dispose?.(); this.chars.delete(id); }

    // Where you're walking to
    if (ctx.dest && view === 'world') {
      this.destRing.visible = true;
      this.destRing.position.set(ctx.dest[0] + 0.5, 0.03, ctx.dest[1] + 0.5);
      this.destRing.scale.setScalar(0.85 + Math.sin(t * 6) * 0.08);
    } else this.destRing.visible = false;

    // Cat
    const cat = s.cat, C = this.cat;
    const cox = C.root.position.x, coz = C.root.position.z;
    this.smoothPos(C.root, cat.x, cat.y, dt, solo);
    const moving = Math.hypot(C.root.position.x - cox, C.root.position.z - coz) > 0.001;
    if (!Number.isFinite(C.angle)) C.angle = 0;
    C.angle += turnTo(Math.atan2(cat.fx, cat.fy), C.angle) * Math.min(1, dt * 8);
    const cv = facingView(C.angle, this.camPos, this.camLook);
    const pose = moving ? 'walk' : cat.state === 'nap' ? 'nap' : 'sit';
    const ctex = catTex(pose, pose === 'walk' ? cv === 'left' : false);
    if (C.body.material.map !== ctex) {
      C.body.material.map = ctex; C.body.material.needsUpdate = true;
      const im = ctex.image, sheet = im && im.width !== 192;            // sheet drawings keep their own shape
      const ck = SPR_PX * 0.9 * sprScale(ctex.userData.spr || '');
      C.body.scale.set(sheet ? im.width * ck : 0.62, sheet ? im.height * ck : 0.62, 1);
      C.body.center.set(0.5, sheet ? 0.03 : 0.06);
    }
    C.body.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.03 : 0;
    for (const ch of this.chars.values()) this.paintChar(ch);

    // Shelf view highlight
    if (view === 'shelf' && ctx.selRow != null) {
      const F = this.fixtures.get(ctx.viewArg);
      const row = F && F.rows[ctx.selRow];
      if (row) {
        this.rowGlow.visible = true;
        this.rowGlow.scale.x = row.x1 - row.x0 + 0.4;
        this.rowGlow.position.set(F.group.position.x, row.y - 0.02, F.group.position.z + row.z - 0.14);
        this.rowGlow.material.opacity = 0.3 + 0.15 * Math.sin(t * 4);
      } else this.rowGlow.visible = false;
    } else this.rowGlow.visible = false;

    // Focus glow and swell (world view only)
    const F = this.focus;
    if (F && (view !== 'world' || this.t > F.until || !F.obj.parent)) { F.obj.scale.copy(F.base); this.focus = null; }
    this.focusGlow.visible = !!this.focus;
    if (this.focus) {
      const f = this.focus; f.t += dt;
      const size = f.box.getSize(new THREE.Vector3()), mid = f.box.getCenter(new THREE.Vector3());
      const pulse = 0.5 + 0.5 * Math.sin(f.t * 7), pop = Math.min(1, f.t / 0.12);
      this.focusGlow.position.set(mid.x, 0.02, mid.z);
      this.focusGlow.scale.set(size.x + 0.7, size.z + 0.7, 1);
      this.focusGlow.material.opacity = (0.55 + 0.35 * pulse) * pop;
      f.obj.scale.copy(f.base).multiplyScalar(1 + 0.035 * pop * (0.6 + 0.4 * pulse));
    }

    // Foot traffic: where shoppers walked today (reset each morning), shown in plan view
    if (!this.heat || this.heatDay !== s.day) {
      this.heat = new Float32Array(D.W * D.H); this.heatDay = s.day; this.heatDirty = true;
      if (!this.heatMesh) {
        this.heatCanvas = document.createElement('canvas'); this.heatCanvas.width = D.W; this.heatCanvas.height = D.H;
        this.heatTex = new THREE.CanvasTexture(this.heatCanvas); this.heatTex.magFilter = THREE.LinearFilter; this.heatTex.colorSpace = THREE.SRGBColorSpace;
        this.heatMesh = new THREE.Mesh(new THREE.PlaneGeometry(D.W, D.H), new THREE.MeshBasicMaterial({ map: this.heatTex, transparent: true, depthWrite: false }));
        this.heatMesh.rotation.x = -Math.PI / 2; this.heatMesh.position.set(D.W / 2, 0.025, D.H / 2); this.heatMesh.renderOrder = 2;
        this.scene.add(this.heatMesh);
      }
    }
    if (s.phase === 'open' || s.phase === 'closing') for (const c of s.customers) {
      const x = Math.floor(c.x), y = Math.floor(c.y);
      if (x >= 0 && y >= 0 && x < D.W && y < D.H) { this.heat[y * D.W + x] += dt; this.heatDirty = true; }
    }
    this.heatMesh.visible = view === 'edit' && !!ctx.plan;
    if (this.heatMesh.visible && this.heatDirty) {
      this.heatDirty = false;
      const g = this.heatCanvas.getContext('2d'), img = g.createImageData(D.W, D.H);
      let max = 0; for (const v of this.heat) max = Math.max(max, v);
      for (let i = 0; i < this.heat.length; i++) {
        const k = max ? Math.sqrt(this.heat[i] / max) : 0;   // sqrt so quiet paths still show
        img.data[i * 4] = 255; img.data[i * 4 + 1] = Math.round(200 - 140 * k); img.data[i * 4 + 2] = Math.round(90 - 60 * k);
        img.data[i * 4 + 3] = Math.round(k * 170);
      }
      g.putImageData(img, 0, 0); this.heatTex.needsUpdate = true;
    }

    // Edit mode
    this.editGrid.visible = view === 'edit';
    this.leftWall.visible = view !== 'till';   // the till camera stands where the wall is
    this.editGridParts.forEach((m, i) => { m.visible = i <= s.zone; });
    this.updateGhost(ctx.ghost);
    if (view === 'edit' && ctx.editSel) {
      const o = ctx.editSel.kind === 'decor' ? s.decor.find(d => d.id === ctx.editSel.id) : s.fixtures.find(f => f.id === ctx.editSel.id);
      if (o) {
        const w = (ctx.editSel.kind === 'decor' ? D.DECOR : D.FIXTURES)[o.type].w;
        // turned a quarter, the footprint runs front-to-back, so the box swaps its length onto z
        const c = centerOf(o, w), turned = (o.rot || 0) & 1;
        this.selBox.visible = true; this.selBox.scale.set(turned ? 1 : w, turned ? w : 1, 1);   // a floor plane: local y runs along z
        this.selBox.position.set(c.x, 0.03, c.z);
        this.selBox.material.opacity = 0.35 + 0.2 * Math.sin(t * 5);
      } else this.selBox.visible = false;
    } else this.selBox.visible = false;

    // Interaction hint arrow
    if (ctx.hint && view === 'world') {
      this.arrow.visible = true;
      this.arrow.position.set(ctx.hint.x, ctx.hint.h + Math.sin(t * 5) * 0.08, ctx.hint.y);
    } else this.arrow.visible = false;

    // Floating texts
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      if (f.t > 1.8) { this.scene.remove(f.s); this.floats.splice(i, 1); continue; }
      const u = Math.min(1, f.t / 0.35), pop = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;   // ease-out-back
      if (!f.w0) { f.w0 = f.s.scale.x; f.h0 = f.s.scale.y; }
      f.s.scale.set(f.w0 * pop, f.h0 * pop, 1);
      f.s.position.y = f.y0 + Math.sqrt(f.t) * 0.55;
      f.s.material.opacity = Math.min(1, 3.2 - f.t * 1.8);
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateTruck(s, dt) {
    const STOP = 10.2, LEAD = 4.5;
    const pend = s.deliveries.length ? Math.min(...s.deliveries.map(d => d.t)) : null;
    const pal = s.pallet.length;
    if (this.lastPallet == null) this.lastPallet = pal;
    const arrived = Math.max(0, pal - this.lastPallet);
    this.lastPallet = pal;
    const T = this.truck;
    if (arrived) {
      if (this.truckState !== 'coming' && this.truckState !== 'parked') T.position.x = STOP;
      this.truckState = 'parked'; this.truckT = 1.2 + arrived * 0.2;
      // the delivery person walks them in, up to three boxes a trip
      this.toPallet += arrived; this.courier.queue += arrived;
    } else if (pend != null && pend < LEAD && (this.truckState === 'away' || this.truckState === 'leaving')) {
      if (this.truckState === 'leaving') T.position.x = -24;
      this.truckState = 'coming';
    }
    const x0 = T.position.x;
    if (this.truckState === 'coming') {
      if (pend == null) { this.truckState = 'parked'; this.truckT = 1; }
      else { const k = Math.min(1, pend / LEAD); T.position.x = STOP - 34 * k * k; }
    } else if (this.truckState === 'parked') {
      T.position.x += (STOP - T.position.x) * Math.min(1, dt * 6);
      this.truckT -= dt;
      if (this.courier.busy || this.courier.queue) this.truckT = Math.max(this.truckT, 0.8);
      if (this.truckT <= 0 && !(pend != null && pend < LEAD)) { this.truckState = 'leaving'; this.truckV = 0; }
    } else if (this.truckState === 'leaving') {
      this.truckV = Math.min(12, (this.truckV || 0) + dt * 6);
      T.position.x += dt * this.truckV;
      if (T.position.x > W + 28) this.truckState = 'away';
    }
    T.visible = this.truckState !== 'away';
    this.updateCourier(s, dt, STOP, pend);
    const moving = Math.abs(T.position.x - x0) > 0.001;
    T.position.y = moving ? Math.abs(Math.sin(this.t * 18)) * 0.03 : 0;
    // keep the cab pointing the way it drives, whichever side we look from
    const flip = this.camLook.z > this.camPos.z ? -1 : 1;
    T.scale.x = Math.abs(T.scale.x) * flip;
  }

  updateCourier(s, dt, STOP, pend) {
    const C = this.courier, P = D.PALLET;
    // route: truck → shop door → pallet → back
    const path = [[STOP - 1.2, -3.7], [9, -1.2], [9, 1.0], [P.x + 0.5, P.y + 1.25]];
    if (!C.busy && C.queue && this.truckState === "parked" && Math.abs(this.truck.position.x - STOP) < 0.2 && !(pend != null && pend < 1.2)) {
      C.busy = true; C.boxes = Math.min(3, C.queue); C.queue -= C.boxes; C.leg = 1; C.dir = 1; C.hold = 0.35;
      [C.x, C.y] = path[0]; C.root.userData.px = null;
    }
    C.root.visible = C.busy;
    if (!C.busy) return;
    C.stack.forEach((b, i) => { b.visible = C.dir > 0 && i < C.boxes - 1; b.position.y = 0.98 + i * 0.27 + Math.sin(this.t * 9 + i) * 0.015; });
    if (C.hold > 0) { C.hold -= dt; }
    else {
      const [tx, ty] = path[C.leg], dx = tx - C.x, dy = ty - C.y, d = Math.hypot(dx, dy), sp = 3.4 * dt;
      if (d <= sp) {
        C.x = tx; C.y = ty;
        if (C.dir > 0 && C.leg === path.length - 1) {          // drop the boxes on the pallet
          this.toPallet = Math.max(0, this.toPallet - C.boxes); C.dir = -1; C.hold = 0.45; C.face = 'happy';
          this.floatText(P.x + 0.5, P.y + 0.5, `📦 +${C.boxes}`, '#9a6a12', 1.3);
        } else if (C.dir < 0 && C.leg === 0) { C.busy = false; C.root.visible = false; return; }
        else C.leg += C.dir;
        if (C.dir > 0 && C.leg === 2) this.doorHold = 1.5;
        if (C.dir < 0 && C.leg === 1) this.doorHold = 1.5;
      } else { C.x += dx / d * sp; C.y += dy / d * sp; }
    }
    const [nx, ny] = path[Math.max(0, Math.min(path.length - 1, C.leg))];
    this.moveChar(C, C.x, C.y, Math.atan2(nx - C.x, ny - C.y), dt, false);
    setFace(C, C.dir > 0 ? 'normal' : 'happy', dt);
    C.carry = C.dir > 0; this.paintChar(C);
  }

  updateTill(s, st, i, dt, focused) {
    const T = this.tills[i];
    const want = st.stage === 'change' || T.forceOpen > 0 ? 1 : 0;
    T.forceOpen = Math.max(0, (T.forceOpen || 0) - dt);
    T.open += (want - T.open) * Math.min(1, dt * 7);
    T.drawer.position.x = 2.27 - T.open * 0.42;
    T.readerLight.material.emissiveIntensity = 0.4 + (T.glow || 0) * 2; T.glow = Math.max(0, (T.glow || 0) - dt * 1.5);
    { const card = st.stage === 'pay' && st.method === 'card', tsig = card + '|' + st.total + '|' + (T.cardPhase || '') + '|' + (T.dots || 0) + '|' + (T.glow > 0.6);
      if (tsig !== T.tsig) {
        T.tsig = tsig; const g2 = T.tcan.getContext('2d');
        g2.fillStyle = T.cardPhase === 'ok' || T.glow > 0.6 ? '#c9f2d6' : T.cardPhase === 'wait' ? '#fff4d6' : '#e3f6ef'; g2.fillRect(0, 0, 256, 176);
        g2.fillStyle = '#2f4858'; g2.textAlign = 'center';
        if (T.cardPhase === 'ok' || T.glow > 0.6) { g2.font = '700 40px Fredoka, sans-serif'; g2.fillText('Approved ✓', 128, 104); }
        else if (T.cardPhase === 'wait') { g2.font = '700 34px Fredoka, sans-serif'; g2.fillText('Processing' + '.'.repeat(T.dots || 1), 128, 100); }
        else if (card) { g2.font = '600 24px Fredoka, sans-serif'; g2.fillText('AMOUNT', 128, 46); g2.font = '700 46px Fredoka, sans-serif'; g2.fillText(D.peso(st.total), 128, 104); g2.font = 'italic 600 24px Fredoka, sans-serif'; g2.fillText(this.paying ? 'Reading…' : 'Swipe card', 128, 150); }
        else { g2.font = '600 30px Fredoka, sans-serif'; g2.fillText('Card ready', 128, 100); }
        T.ttex.needsUpdate = true;
      } }
    const locked = !st.open;
    if (T.locked !== locked) {
      T.locked = locked;
      T.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = locked; o.material.opacity = locked ? 0.35 : 1; } });
    }
    if (locked) setSprite(T.lock, label(`🔒 Till ${i + 1} · ${D.peso(D.TILLS[i].cost, false)}`, '#8a7566'), 0.26); else T.lock.visible = false;
    T.lab.visible = !locked && !focused;
    T.staff.root.visible = st.staff && !st.op;
    if (T.staff.root.visible) { this.moveChar(T.staff, 1.5, T.ty + 1, Math.PI / 2, dt, true); setFace(T.staff, 'happy', dt); this.paintChar(T.staff); }

    // belt items
    const belt = st.belt || [];
    while (T.items.length < belt.length) {
      const sp = sprite(null, 0.17); sp.userData.belt = T.items.length; sp.userData.till = i; sp.renderOrder = 3;
      sp.position.set(2.62, 0.79, T.ty + 1.95); this.scene.add(sp); T.items.push(sp);
    }
    const unscanned = belt.map((b, k) => (b.sc ? -1 : k)).filter(k => k >= 0);
    const bagged = belt.map((b, k) => [b, k]).filter(([b]) => b.sc).sort((a, b) => (a[0].bg || 99) - (b[0].bg || 99)).map(([, k]) => k);
    const bagTop = v3(2.55, 1.08, T.ty + 0.18);
    const gap = Math.min(0.16, 1.1 / Math.max(1, unscanned.length));
    let moving = false;
    T.items.forEach((sp, k) => {
      const b = belt[k];
      if (!b) { sp.visible = false; sp.userData.belt = -1; return; }
      setSprite(sp, productTex(b.p), focused ? 0.19 : 0.22);
      sp.userData.belt = k;
      if (sp.userData.fresh !== st.cust) { sp.userData.fresh = st.cust; sp.userData.hop = null; sp.userData.inBag = false; sp.position.set(2.62, 0.79, T.ty + 1.95); }
      sp.material.opacity = 1; sp.material.rotation = 0;
      if (b.sc) {
        // beep → a little hop over the scanner → into the bag
        const j = bagged.indexOf(k), shownFrom = Math.max(0, bagged.length - 3);
        const rest = v3(2.55 + ((j % 3) - 1) * 0.08, 0.83 + Math.min(4, Math.floor(j / 3)) * 0.035, T.ty + 0.18 + ((j % 2) - 0.5) * 0.08);   // inside the bag
        if (!sp.userData.inBag) {
          if (!sp.userData.hop) sp.userData.hop = { t: 0, from: sp.position.clone() };
          const h = sp.userData.hop; h.t += dt;
          const u = Math.min(1, h.t / 0.38);
          bez3(sp.position, h.from, v3(h.from.x, h.from.y + 0.45, h.from.z - 0.2), v3(bagTop.x, bagTop.y + 0.4, bagTop.z + 0.15), rest, u);
          sp.material.rotation = Math.sin(u * Math.PI) * 0.6;
          if (u >= 1) { sp.userData.inBag = true; T.pop = 1; }
        } else sp.position.copy(rest);
        setSprite(sp, productTex(b.p), sp.userData.inBag ? 0.17 : 0.19);
        sp.visible = !sp.userData.inBag || j >= shownFrom;
        sp.renderOrder = sp.userData.inBag ? 0 : 3;
        return;
      }
      const gx = 2.62, gy = 0.79, gz = T.ty + 0.82 + unscanned.indexOf(k) * gap;
      if (st.stage === 'belt' && sp.position.z > T.ty + 1.9) moving = true;
      const kk = Math.min(1, dt * 8);
      sp.position.x += (gx - sp.position.x) * kk; sp.position.y += (gy - sp.position.y) * kk; sp.position.z += (gz - sp.position.z) * kk;
      if (Math.abs(gz - sp.position.z) > 0.02) moving = true;
      sp.visible = true;
    });
    if (moving) T.belt.offset.y -= dt * 0.8;
    // the bag shows up for each customer and gives a happy wobble when something lands
    T.bag.visible = !!st.cust && st.stage !== 'idle';
    T.pop = Math.max(0, (T.pop || 0) - dt * 4);
    const wob = Math.sin((1 - T.pop) * Math.PI * 2) * T.pop * 0.12;
    T.bag.scale.set(1 - wob * 0.6, 1 + wob, 1 - wob * 0.6);

    // the customer holds out their note (or card), wiggling it a little
    const cust = st.cust != null && this.chars.get('c' + st.cust);
    if (this.paying && T.hand.visible) { /* animating */ }
    else if (cust && st.stage === 'pay') {
      // a palm-sized card, or the actual notes and coins they're paying with
      const card = st.method === 'card';
      setSprite(T.hand, card ? cardTex() : cashFanTex(st.given), card ? (focused ? 0.12 : 0.1) : (focused ? 0.19 : 0.16));
      T.hand.position.set(cust.root.position.x - 0.45, 0.8 + Math.sin(this.t * 5) * 0.025, cust.root.position.z + 0.15);
      T.hand.material.rotation = Math.sin(this.t * 3) * 0.08;
    } else T.hand.visible = false;
    // register screen
    const sig = `${st.stage}|${st.total}|${st.method}|${st.given}|${st.gave}|${belt.length}|${s.up.pos}`;
    if (sig !== T.scrSig) {
      T.scrSig = sig;
      const g = T.screen.getContext('2d');
      g.fillStyle = '#d9f5e8'; g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#2f4858'; g.textAlign = 'center';
      g.font = '600 26px Fredoka, sans-serif';
      if (st.stage === 'idle') { g.font = '600 38px Fredoka, sans-serif'; g.fillText('Welcome', 128, 92); }
      else {
        g.fillText(`${belt.filter(b => b.sc).length}/${belt.length} items`, 128, 40);
        g.font = '700 48px Fredoka, sans-serif'; g.fillText(D.peso(st.total), 128, 98);
        g.font = '600 22px Fredoka, sans-serif';
        if (st.stage === 'pay') g.fillText(st.method === 'card' ? 'CARD' : `CASH  ${D.peso(st.given, false)}`, 128, 138);
        if (st.stage === 'change') g.fillText(s.up.pos ? `CHANGE  ${D.peso(st.given - st.total - st.gave)}` : `CASH  ${D.peso(st.given, false)}`, 128, 138);
      }
      T.scrTex.needsUpdate = true;
    }
  }

  updateGhost(ghost) {
    const key = ghost ? ghost.kind + ':' + ghost.type : '';
    if (key !== this.ghostKey) {
      if (this.ghost) this.scene.remove(this.ghost);
      this.ghost = null; this.ghostKey = key;
      if (ghost) {
        this.ghost = ghost.kind === 'decor' ? buildDecorModel(ghost.type) : buildFixtureModel(ghost.type).group;
        this.ghostMat = new THREE.MeshBasicMaterial({ color: '#4caf7d', transparent: true, opacity: 0.45, depthWrite: false });
        this.ghostSprites = [];
        this.ghost.traverse(o => {
          if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; if (o.userData.hull) o.visible = false; }
          if (o.isSprite) { o.material = o.material.clone(); o.material.opacity = 0.65; o.material.transparent = true; this.ghostSprites.push(o); }
        });
        this.scene.add(this.ghost);
      }
    }
    if (this.ghost && ghost) {
      const w = (ghost.kind === 'decor' ? D.DECOR : D.FIXTURES)[ghost.type].w;
      this.ghost.visible = ghost.x != null;
      placeObj(this.ghost, ghost, w, 0.02);
      this.ghostMat.color.set(ghost.ok ? '#4caf7d' : '#e86c6c');
      for (const sp of this.ghostSprites) sp.material.color.set(ghost.ok ? '#c8f5dc' : '#ffc4c4');
    }
  }

  // ---------------- picking & projection
  setRay(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
  }
  pick(cx, cy) {
    this.setRay(cx, cy);
    this.lastPicked = null;
    const hits = this.raycaster.intersectObjects(this.pickables, true);
    for (const h of hits) {
      let o = h.object;
      let shown = true;
      for (let a = h.object; a; a = a.parent) if (!a.visible) { shown = false; break; }
      if (!shown) continue;
      while (o && !o.userData.pick) o = o.parent;
      if (o) { this.lastPicked = o; return o.userData.pick; }
    }
    const f = this.floorAt(cx, cy, true);
    return f ? { kind: 'floor', ...f } : null;
  }
  // Glow under the last picked thing: while hovered (no `flash`), or briefly after a tap (`flash` seconds).
  setFocus(obj, flash = 0) {
    if (this.focus && this.focus.obj !== obj) { this.focus.obj.scale.copy(this.focus.base); this.focus = null; }
    if (!obj) return;
    if (!this.focus) {
      const box = new THREE.Box3().setFromObject(obj);
      this.focus = { obj, box, base: obj.scale.clone(), t: 0, until: 0 };
    }
    this.focus.until = flash ? this.t + flash : Infinity;
  }
  pickBelt(cx, cy, i) {
    this.setRay(cx, cy);
    const items = this.tills[i].items.filter(s => s.visible && s.userData.belt >= 0 && s.material.opacity > 0.9);
    const hits = this.raycaster.intersectObjects(items, false);
    if (hits.length) return hits[0].object.userData.belt;
    // generous fallback: nearest item on screen
    let best = -1, bd = 60;
    for (const sp of items) {
      const p = this.project(sp.position.x, sp.position.y, sp.position.z);
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < bd) { bd = d; best = sp.userData.belt; }
    }
    return best;
  }
  floorAt(cx, cy, already) {
    if (!already) this.setRay(cx, cy);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
    return { x: hit.x, y: hit.z };
  }
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, behind: v.z > 1 };
  }
  // drag in the shop view: look around (until you walk again)
  panWorld(dx, dy, s, selfPos) {
    if (!this.free) this.free = { x: this.camLook.x, z: this.camLook.z };
    const k = (8 * (this.zoom || 1)) / Math.max(1, this.canvas.clientWidth) * 1.6;
    const c = Math.cos(this.yaw || 0), n = Math.sin(this.yaw || 0), ex = dx * k, ez = dy * k * 1.4;   // screen drag, turned with the view
    this.free.x -= ex * c + ez * n; this.free.z -= -ex * n + ez * c;
  }
  follow() { this.free = null; }
  turnBy(a) { this.yaw = Math.min(YAW_MAX, Math.max(-YAW_MAX, (this.yaw || 0) + a)); }
  resetView() { this.yaw = 0; this.free = null; }
  zoomBy(f) { this.zoom = Math.min(1.2, Math.max(0.7, (this.zoom || 1) * f)); }   // capped so you never see past the walls
  panEdit(px) { if (this.editX != null) this.editX += px * (this.editW || 18) / Math.max(1, this.canvas.clientWidth); }
  // A point on a shelf row, for the guide's pointing hand.
  rowPoint(fid, r) {
    const F = this.fixtures.get(fid), row = F && F.rows[r];
    if (!row) return null;
    const p = F.group.position;
    return [p.x, row.y + 0.05, p.z + row.z + 0.15];
  }
  // the customer's money / card under the pointer (till view)
  pickHand(cx, cy, i) {
    const h = this.tills[i] && this.tills[i].hand;
    if (!h || !h.visible || this.paying) return false;
    const p = this.project(h.position.x, h.position.y, h.position.z);
    return Math.hypot(p.x - cx, p.y - cy) < 110;
  }
  // card: a little scene in four beats. The card arcs from the customer's hand to the reader, lying
  // along the slot; one quick swipe (dipping into the slot, with a motion trail); the screen reads
  // "Processing" with counting dots while the light breathes; "Approved ✓" and a green flash (done() fires
  // here: beep, sale done); then the card hops back to the customer and is put away.
  payCard(i, done) {
    const T = this.tills[i], h = T.hand, from = h.position.clone();
    const slot = v3(2.33, 0.97, T.ty + 0.46), slotEnd = v3(2.33, 0.97, T.ty + 0.8);   // the swipe slot runs across the screen
    this.paying = true; T.cardPhase = 'read';
    if (!T.trail) T.trail = [0.35, 0.15].map(o => { const s = sprite(cardTex(), 0.1); s.material = s.material.clone(); s.material.opacity = o; s.material.transparent = true; s.renderOrder = 5; s.visible = false; this.scene.add(s); return s; });
    const w0 = h.scale.x, h0 = h.scale.y, ease = (k) => 1 - (1 - k) ** 3;
    const hist = [];
    this.anim(0.75, (u) => {
      if (u < 0.6) {                                                    // 1) to the reader
        const k = ease(u / 0.6);
        h.position.lerpVectors(from, slot, k); h.position.y += Math.sin(k * Math.PI) * 0.18;
        h.material.rotation = -0.15 * (1 - k);                          // straightens to run along the slot
        const f = 1 - 0.2 * k; h.scale.set(w0 * f, h0 * f, 1);
      } else {                                                          // 2) one quick swipe
        const k = (u - 0.6) / 0.4, e = k * k * (3 - 2 * k);
        h.position.lerpVectors(slot, slotEnd, e); h.position.y -= Math.sin(k * Math.PI) * 0.03;
        hist.unshift(h.position.clone());
        T.trail.forEach((s, j) => { const p = hist[(j + 1) * 2]; s.visible = !!p; if (p) { s.position.copy(p); s.scale.copy(h.scale); s.material.rotation = h.material.rotation; } });
      }
    }, () => {
      T.trail.forEach(s => { s.visible = false; });
      T.cardPhase = 'wait';                                             // 3) processing
      this.anim(0.7, (u) => { T.dots = 1 + Math.floor(u * 6) % 3; T.glow = 0.25 + 0.25 * Math.sin(u * Math.PI * 4); }, () => {
        T.cardPhase = 'ok'; T.glow = 1; done();                          // approved
        const back = from.clone(), at = h.position.clone();             // 4) back to the customer
        this.anim(0.5, (u) => {
          const k = ease(u), f = (0.8 + 0.2 * k) * (1 - u * 0.5);
          h.position.lerpVectors(at, back, k); h.position.y += Math.sin(k * Math.PI) * 0.14;
          h.material.rotation = -0.15 * k; h.scale.set(w0 * f, h0 * f, 1);
        }, () => { h.visible = false; this.paying = false; T.cardPhase = ''; });
      });
    });
  }
  // cash: the note flies into the register drawer, which slides open
  payCash(i, done) {
    const T = this.tills[i], h = T.hand, from = h.position.clone();
    this.paying = true; T.forceOpen = 1.2;
    const w0 = h.scale.x, h0 = h.scale.y;
    this.anim(0.7, (u) => {
      const f = 1 - 0.65 * u; h.scale.set(w0 * f, h0 * f, 1);
      const to = v3(T.drawer.position.x, 0.78 - 0.2 + 0.12, T.drawer.position.z);
      const e = 1 - (1 - u) ** 3;
      h.position.lerpVectors(from, to, e); h.position.y += Math.sin(u * Math.PI) * 0.25;
      h.material.rotation = u * 1.2;
    }, () => { this.paying = false; done(); });
  }
  anim(dur, step, end) { (this.anims = this.anims || []).push({ t: 0, dur, step, end }); }
  // Which shelf row is under the pointer (shelf view), or -1.
  pickRow(fid, cx, cy) {
    const F = this.fixtures.get(fid);
    if (!F) return -1;
    const p = F.group.position;
    let best = -1, bd = 1e9;
    F.rows.forEach((row, r) => {
      const a = this.project(p.x + row.x0 - 0.2, row.y + 0.24, p.z + row.z + 0.2), b = this.project(p.x + row.x1 + 0.2, row.y - 0.12, p.z + row.z + 0.2);
      if (cx < Math.min(a.x, b.x) - 30 || cx > Math.max(a.x, b.x) + 30) return;
      const top = Math.min(a.y, b.y), bot = Math.max(a.y, b.y);
      const d = cy < top ? top - cy : cy > bot ? cy - bot : Math.abs(cy - (top + bot) / 2) * 0.01;
      if (d < bd) { bd = d; best = r; }
    });
    return bd < 50 ? best : -1;
  }
  // World position of a fixture row's front edge (for price tags in the shelf view).
  // a scrub just happened here (from the sim's events): nearby cleaners show the mop, the mess foams
  noteScrub(x, y) { (this.scrubs ||= []).push({ x, y, t: this.t }); if (this.scrubs.length > 12) this.scrubs.shift(); }
  rowAnchor(fid, r) {
    const F = this.fixtures.get(fid);
    if (!F || !F.rows[r]) return null;
    const row = F.rows[r], p = F.group.position;
    F.group.updateMatrixWorld();
    const at = (x, y, z) => { const q = F.group.localToWorld(v3(x, y, z)); return this.project(q.x, q.y, q.z); };
    return { left: at(row.x0, row.y - 0.14, row.z + 0.25), right: at(row.x1, row.y - 0.14, row.z + 0.25), mid: at(0, row.y, row.z + 0.2) };
  }

  floatText(x, y, text, color, h = 1.4) {
    const s = sprite(label(text, color, 'rgba(255,253,248,.92)'), 0.34);
    s.position.set(x, h, y);
    s.renderOrder = 10;
    this.scene.add(s);
    this.floats.push({ s, t: 0, y0: h });
  }
  fixtureCenter(fid) {
    const F = this.fixtures.get(fid);
    return F ? { x: F.group.position.x, y: F.group.position.z } : null;
  }

  getChar(id, spec) {
    let ch = this.chars.get(id);
    if (!ch) { ch = makeChar(spec()); this.chars.set(id, ch); this.scene.add(ch.root); }
    return ch;
  }
  smoothPos(obj, x, y, dt, instant) {
    if (instant || obj.userData.px == null || Math.hypot(obj.userData.px - x, obj.userData.py - y) > 3) {
      obj.userData.px = x; obj.userData.py = y;
    } else {
      const k = 1 - Math.exp(-dt * 14);
      obj.userData.px += (x - obj.userData.px) * k; obj.userData.py += (y - obj.userData.py) * k;
    }
    obj.position.set(obj.userData.px, 0, obj.userData.py);
  }
  moveChar(ch, x, y, angle, dt, instant) {
    const ox = ch.root.userData.px, oy = ch.root.userData.py;
    this.smoothPos(ch.root, x, y, dt, instant);
    const moved = ox != null && Math.hypot(ch.root.userData.px - ox, ch.root.userData.py - oy) > 0.002;
    ch.walk = moved ? (ch.walk || 0) + dt * 9 : 0;
    ch.frame = moved ? [1, 0, 2, 0][Math.floor(ch.walk) % 4] : 0;
    if (!Number.isFinite(ch.angle)) ch.angle = 0;
    ch.angle += turnTo(angle, ch.angle) * (1 - Math.exp(-Math.max(0, dt) * 14));
    // the screen diagonal (DESIGN_RULES §2.A): heading away from the camera or towards it, to screen-right or
    // left, measured against the camera's own forward and right. A small deadzone keeps it from flickering.
    const dx = this.camLook.x - this.camPos.x, dz = this.camLook.z - this.camPos.z, l = Math.hypot(dx, dz) || 1;
    const fx = Math.sin(ch.angle), fz = Math.cos(ch.angle);
    const fwd = (fx * dx + fz * dz) / l, rgt = (fx * -dz + fz * dx) / l;
    if (Math.abs(fwd) > DIAG_DEAD || ch.away == null) ch.away = fwd > 0;
    if (Math.abs(rgt) > DIAG_DEAD || ch.right == null) ch.right = rgt >= 0;
  }
  // Draw the sprite frame that matches the character's view, step and mood.
  paintChar(ch) {
    if (!ch.model.sprite) ch.model.root.rotation.y = ch.angle;
    const sc = this.scrubs && this.scrubs.length ? this.scrubs.some(q => this.t - q.t < 0.8 && Math.hypot(q.x - ch.root.position.x, q.y - ch.root.position.z) < 1.9) : false;
    ch.model.update(this._dt || 0.016, { walk: ch.walk > 0, face: ch.face, carry: ch.carry, basket: ch.basket, away: ch.away, right: ch.right, action: sc && ch.canMop ? 'mop' : null });
    return;
    // a soft bounce while walking, a slow breath while standing
    ch.phase = (ch.phase ?? Math.random() * 6) + 0.016 * (ch.walk ? 11 : 2.2);
    const bob = ch.walk ? Math.abs(Math.sin(ch.phase)) * 0.045 : 0;
    const breathe = ch.walk ? 1 : 1 + Math.sin(ch.phase) * 0.018;
    ch.body.position.y = bob;
    ch.body.scale.set(CHAR_H * CW / CH * (2 - breathe), CHAR_H * breathe, 1);
  }
}
