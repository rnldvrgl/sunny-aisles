// three.js renderer: a cozy shop diorama with a follow camera and close-up views
// (shelf, till, edit). Everything is built from code — no model files.
import * as THREE from 'three';
import * as D from './shared/data.js';
import { productCanvas } from './art.js';

const { W, H } = D;
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
const WALL_H = 3.2;
const SKIN = ['#ffe3cc', '#f8d2b0', '#eec19a', '#d9a47c', '#b98361', '#ffe9d6'];

// ---------------------------------------------------------------- helpers
// Cel shading: three soft light bands instead of smooth gradients (anime look).
const TOON = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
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
const box = (w, h, d, c, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, c, x, y, z, o, seg = 18) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x, y, z, o) => mesh(new THREE.SphereGeometry(r, 16, 12), c, x, y, z, o);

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
function signTex(cat, prodId) {
  return canvasTex('sign:' + cat + ':' + prodId, 384, 112, (g, w, h) => {
    const col = CAT_COLORS[cat] || '#e8a35a';
    g.fillStyle = col; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill();
    if (prodId) g.drawImage(productCanvas(prodId), 22, 12, 88, 88);
    g.fillStyle = '#5a3d2e'; g.font = '600 50px Fredoka, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(D.CATS[cat].name, prodId ? 236 : w / 2, h / 2 + 3);
  });
}
const bubbleTex = (e) => canvasTex('b:' + e, 128, 148, (g) => {
  g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(74,59,50,.25)'; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 62, 54, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(48, 108); g.lineTo(64, 140); g.lineTo(80, 108); g.fill();
  g.font = `64px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 66);
});
document.fonts?.ready.then(() => { for (const k of [...texCache.keys()]) if (k.startsWith('L:')) texCache.delete(k); });

function label(text, fg = '#5a4636', bg = 'rgba(255,250,240,.96)') {
  const k = `L:${text}|${fg}|${bg}`;
  if (texCache.has(k)) return texCache.get(k);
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
  texCache.set(k, t);
  return t;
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
};

export function buildFixtureModel(type) {
  const def = D.FIXTURES[type], w = def.w;
  const g = new THREE.Group();
  const rows = [];
  const xr = [-w / 2 + 0.22, w / 2 - 0.22];
  if (type === 'wood' || type === 'wide' || type === 'bread') {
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

export function buildDecorModel(type) {
  const g = new THREE.Group();
  const w = D.DECOR[type].w;
  if (type === 'plant') {
    g.add(cyl(0.24, 0.18, 0.38, '#d9825b', 0, 0.19, 0));
    g.add(ball(0.3, '#6fbf73', 0, 0.64, 0)); g.add(ball(0.22, '#82cf86', 0.15, 0.86, 0.05)); g.add(ball(0.18, '#5daa62', -0.14, 0.82, -0.05));
  } else if (type === 'flowers') {
    g.add(cyl(0.2, 0.15, 0.3, '#7ec4cf', 0, 0.15, 0));
    g.add(ball(0.18, '#6fbf73', 0, 0.38, 0));
    ['#ff8fab', '#ffd166', '#b39cd0', '#ff7a7a', '#ffffff'].forEach((c, i) => { const a = i / 5 * Math.PI * 2; g.add(ball(0.08, c, Math.cos(a) * 0.13, 0.52, Math.sin(a) * 0.13)); });
  } else if (type === 'rug') {
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), mat('#f6b8a8'));
    r.rotation.x = -Math.PI / 2; r.scale.set(w * 0.95, 0.95, 1); r.position.y = 0.012; r.receiveShadow = true; g.add(r);
    const r2 = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), mat('#ffe0cc'));
    r2.rotation.x = -Math.PI / 2; r2.scale.set(w * 0.95, 0.95, 1); r2.position.y = 0.016; r2.receiveShadow = true; g.add(r2);
  } else if (type === 'lamp') {
    g.add(cyl(0.18, 0.2, 0.06, '#4a3b32', 0, 0.03, 0));
    g.add(cyl(0.025, 0.025, 1.5, '#4a3b32', 0, 0.78, 0));
    g.add(mesh(new THREE.ConeGeometry(0.28, 0.32, 18, 1, true), '#ffcf8a', 0, 1.6, 0, { side: THREE.DoubleSide, emissive: '#7a4a10' }));
    g.add(ball(0.08, '#fff3c4', 0, 1.5, 0, { emissive: '#ffd166' }));
  } else if (type === 'bench') {
    g.add(box(w - 0.2, 0.08, 0.42, '#c58f5a', 0, 0.42, 0.05));
    g.add(box(w - 0.2, 0.36, 0.06, '#c58f5a', 0, 0.68, -0.16));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.06, 0.4, 0.06, '#8a5a35', sx * (w / 2 - 0.2), 0.2, sz * 0.15 + 0.05));
    g.add(box(0.36, 0.12, 0.32, '#f7a8b8', -0.35, 0.52, 0.05));
  } else if (type === 'gumball') {
    g.add(cyl(0.16, 0.22, 0.6, '#e35d6a', 0, 0.3, 0));
    const glass = ball(0.27, '#ffffff', 0, 0.86, 0, { transparent: true, opacity: 0.35, depthWrite: false }); glass.castShadow = false; g.add(glass);
    ['#ff8fab', '#ffd166', '#7ec4cf', '#95d5b2', '#b39cd0', '#ff7a7a', '#fff'].forEach((c, i) => g.add(ball(0.06, c, Math.cos(i * 2.4) * 0.12, 0.72 + (i % 3) * 0.08, Math.sin(i * 2.4) * 0.12)));
    g.add(cyl(0.05, 0.08, 0.08, '#e35d6a', 0, 1.13, 0));
  } else if (type === 'jukebox') {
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

// ---- Chibi anime characters: big head, drawn face, hairstyles, swinging arms & legs, ink outlines.
const OUTLINE = new THREE.MeshBasicMaterial({ color: '#5a3d2e', side: THREE.BackSide });
function outline(m, s = 1.07) {
  const o = new THREE.Mesh(m.geometry, OUTLINE);
  o.scale.setScalar(s); o.castShadow = false; o.receiveShadow = false;
  m.add(o);
  return m;
}
const HAIR_COLORS = ['#5b3a29', '#2d2a3a', '#f2c46d', '#e98aa9', '#b79be0', '#8fcfb5', '#e7894f', '#8a5a44', '#f4e3c1'];
const EYE_COLORS = ['#7a4a2a', '#3570b8', '#3b8f62', '#8b5cc7', '#c85a5a', '#d08a2a'];

// Anime face drawn on a canvas: big shiny eyes, blush and a tiny mouth.
function faceTex(eye, kind) {
  return canvasTex(`face:${eye}:${kind}`, 256, 256, (g) => {
    const ex = [84, 172], ey = 128;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // blush
    for (const x of [62, 194]) {
      const grd = g.createRadialGradient(x, 172, 2, x, 172, 30);
      grd.addColorStop(0, 'rgba(255,130,150,.75)'); grd.addColorStop(1, 'rgba(255,130,150,0)');
      g.fillStyle = grd; g.beginPath(); g.ellipse(x, 172, 32, 18, 0, 0, Math.PI * 2); g.fill();
    }
    if (kind === 'happy' || kind === 'blink') {
      // closed, smiling eyes  ^ ^  (or a soft blink line)
      g.strokeStyle = '#3b2a22'; g.lineWidth = 9;
      for (const x of ex) {
        g.beginPath();
        if (kind === 'happy') { g.moveTo(x - 24, ey + 10); g.quadraticCurveTo(x, ey - 22, x + 24, ey + 10); }
        else { g.moveTo(x - 24, ey + 4); g.quadraticCurveTo(x, ey + 14, x + 24, ey + 4); }
        g.stroke();
      }
    } else {
      for (const x of ex) {
        // eye white + big iris
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, ey, 25, 33, 0, 0, Math.PI * 2); g.fill();
        const iris = g.createLinearGradient(0, ey - 30, 0, ey + 30);
        iris.addColorStop(0, '#2a1d18'); iris.addColorStop(0.45, eye); iris.addColorStop(1, '#fff3d6');
        g.fillStyle = iris; g.beginPath(); g.ellipse(x, ey + 3, 21, 29, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#21160f'; g.beginPath(); g.ellipse(x, ey + 4, 10, 14, 0, 0, Math.PI * 2); g.fill();
        // sparkles
        g.fillStyle = '#ffffff';
        g.beginPath(); g.ellipse(x - 8, ey - 11, 8, 10, -0.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + 9, ey + 13, 4, 0, Math.PI * 2); g.fill();
        // upper lash line
        g.strokeStyle = '#2a1d18'; g.lineWidth = 7;
        g.beginPath(); g.moveTo(x - 27, ey - 18); g.quadraticCurveTo(x, ey - 40, x + 27, ey - 20); g.stroke();
        g.lineWidth = 5; g.beginPath(); g.moveTo(x + (x < 128 ? -27 : 27), ey - 19); g.lineTo(x + (x < 128 ? -34 : 34), ey - 26); g.stroke();
      }
      if (kind === 'sad') {
        g.strokeStyle = '#3b2a22'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(60, 74); g.lineTo(100, 84); g.stroke();
        g.beginPath(); g.moveTo(196, 74); g.lineTo(156, 84); g.stroke();
      }
    }
    // mouth
    g.strokeStyle = '#7a3b32'; g.lineWidth = 6;
    g.beginPath();
    if (kind === 'sad') { g.moveTo(116, 196); g.quadraticCurveTo(128, 186, 140, 196); }
    else if (kind === 'happy') { g.fillStyle = '#e8616e'; g.moveTo(112, 184); g.quadraticCurveTo(128, 210, 144, 184); g.closePath(); g.fill(); }
    else { g.moveTo(118, 188); g.quadraticCurveTo(123, 196, 128, 189); g.quadraticCurveTo(133, 196, 138, 188); }
    g.stroke();
  });
}

const HEAD_R = 0.26;
// A patch of sphere in front of the head that carries the face texture.
const FACE_GEO = new THREE.SphereGeometry(HEAD_R * 1.015, 24, 16, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.85, 1.45);

export function buildCharacter({ body, skin, player, hair = 0, hairColor, eye, apron, cap, acc }) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  const hc = hairColor || HAIR_COLORS[hair % HAIR_COLORS.length];
  // legs (pivot at the hip)
  const legs = [-1, 1].map((sx) => {
    const g = new THREE.Group(); g.position.set(sx * 0.075, 0.22, 0);
    g.add(cyl(0.05, 0.045, 0.17, '#f3e6d6', 0, -0.09, 0));
    const shoe = ball(0.065, '#6b4a3a', 0, -0.19, 0.03); shoe.scale.set(1, 0.6, 1.4); g.add(shoe);
    inner.add(g); return g;
  });
  // torso + clothes
  const torso = outline(mesh(new THREE.CapsuleGeometry(0.14, 0.12, 4, 14), body, 0, 0.38, 0), 1.06);
  torso.scale.z = 0.85; inner.add(torso);
  if (apron) {
    // apron that wraps the front of the body, with a bib and a little pocket
    const skirt = mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.24, 20, 1, true, -1.25, 2.5), apron, 0, 0.27, 0, { side: THREE.DoubleSide });
    skirt.scale.z = 0.92; inner.add(skirt);
    const bib = box(0.16, 0.13, 0.03, apron, 0, 0.45, 0.115); bib.rotation.x = -0.12; inner.add(bib);
    inner.add(box(0.07, 0.05, 0.02, '#fffaf0', 0.05, 0.28, 0.172));
    for (const sx of [-1, 1]) { const st = box(0.025, 0.16, 0.02, apron, sx * 0.075, 0.55, 0.06); st.rotation.x = -0.5; inner.add(st); }
  }
  // arms (pivot at the shoulder)
  const arms = [-1, 1].map((sx) => {
    const g = new THREE.Group(); g.position.set(sx * 0.17, 0.48, 0);
    g.add(mesh(new THREE.CapsuleGeometry(0.042, 0.13, 4, 8), body, 0, -0.1, 0));
    g.add(ball(0.05, skin, 0, -0.2, 0));
    g.rotation.z = sx * 0.12;
    inner.add(g); return g;
  });
  // head
  const head = new THREE.Group(); head.position.y = 0.6; inner.add(head);
  const skull = outline(ball(HEAD_R, skin, 0, 0.22, 0), 1.05);
  skull.scale.set(1, 0.94, 0.96); head.add(skull);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex(eye || EYE_COLORS[0], 'normal'), transparent: true, depthWrite: false });
  const face = new THREE.Mesh(FACE_GEO, faceMat); face.position.y = 0.22; face.scale.set(1, 0.94, 0.96); face.renderOrder = 2; head.add(face);
  for (const sx of [-1, 1]) head.add(ball(0.035, skin, sx * 0.255, 0.2, 0)); // ears
  // hair: cap + fringe + style pieces
  const H = (r, x, y, z, sx = 1, sy = 1, sz = 1, line = true) => { const m = ball(r, hc, x, y, z); m.scale.set(sx, sy, sz); if (line) outline(m, 1.06); head.add(m); return m; };
  const capGeo = new THREE.SphereGeometry(HEAD_R * 1.08, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const capMesh = outline(mesh(capGeo, hc, 0, 0.24, -0.015), 1.04); capMesh.rotation.x = -0.32; head.add(capMesh);
  for (let i = -2; i <= 2; i++) { const b = H(0.085, i * 0.083, 0.37 - Math.abs(i) * 0.025, 0.19 - Math.abs(i) * 0.03, 1, 1.25, 0.55, false); b.rotation.z = -i * 0.25; }
  const style = hair % 6;
  if (style === 0) { H(0.1, -0.23, 0.12, 0.04, 0.6, 1.5, 0.9); H(0.1, 0.23, 0.12, 0.04, 0.6, 1.5, 0.9); }
  else if (style === 1) { for (const sx of [-1, 1]) { H(0.08, sx * 0.27, 0.34, -0.06); H(0.075, sx * 0.31, 0.12, -0.08, 0.9, 2.2, 0.9); } }
  else if (style === 2) { H(0.11, 0, 0.5, -0.1); }
  else if (style === 3) { const p = H(0.09, 0, 0.18, -0.3, 0.9, 2, 0.9); p.rotation.x = 0.5; }
  else if (style === 4) { for (let i = 0; i < 5; i++) { const c = outline(mesh(new THREE.ConeGeometry(0.07, 0.16, 8), hc, -0.16 + i * 0.08, 0.47 - Math.abs(i - 2) * 0.03, -0.02), 1.08); c.rotation.z = (2 - i) * 0.3; head.add(c); } }
  else { H(0.22, 0, 0.1, -0.13, 1.12, 1.5, 0.55); }
  if (acc === 'clip' || (player && acc === undefined)) { const clip = ball(0.045, '#ffd166', 0.16, 0.42, 0.14, { emissive: '#7a5a00' }); head.add(clip); }
  if (acc === 'bow') {
    for (const sx of [-1, 1]) { const w = outline(mesh(new THREE.ConeGeometry(0.07, 0.14, 4), apron || '#ff8fab', sx * 0.08, 0.5, -0.02), 1.08); w.rotation.z = sx * Math.PI / 2; head.add(w); }
    head.add(ball(0.04, apron || '#ff8fab', 0, 0.5, -0.02));
  }
  if (acc === 'glasses') {
    for (const sx of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.058, 0.011, 8, 20), '#5a3d2e', sx * 0.085, 0.245, 0.262); r.rotation.y = sx * 0.33; head.add(r); }
    head.add(box(0.05, 0.012, 0.012, '#5a3d2e', 0, 0.25, 0.275));
  }
  if (cap) {
    const c = outline(mesh(new THREE.SphereGeometry(HEAD_R * 1.12, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.38), cap, 0, 0.31, -0.02), 1.04);
    head.add(c);
    const brim = box(0.24, 0.022, 0.1, cap, 0, 0.47, 0.23); brim.rotation.x = -0.25; head.add(brim);
  }

  const basket = new THREE.Group();
  basket.add(box(0.24, 0.13, 0.16, '#e86c6c', 0, 0, 0));
  basket.add(box(0.2, 0.02, 0.02, '#c24f4f', 0, 0.15, 0));
  basket.position.set(0.24, 0.3, 0.1);
  basket.visible = false;
  inner.add(basket);
  const carry = new THREE.Group();
  carry.add(box(0.3, 0.22, 0.24, '#d9a86c', 0, 0, 0));
  carry.add(box(0.06, 0.01, 0.25, '#f2d39f', 0, 0.115, 0));
  carry.position.set(0, 0.42, 0.24);
  carry.visible = false;
  inner.add(carry);
  const bubble = sprite(null, 0.48); bubble.position.y = 1.55; bubble.visible = false; root.add(bubble);
  const tag = sprite(null, 0.22); tag.position.y = 1.28; tag.visible = false; root.add(tag);
  return { root, inner, head, legs, arms, face: faceMat, eye: eye || EYE_COLORS[0], faceKind: 'normal', blink: Math.random() * 4, basket, carry, bubble, tag, angle: 0 };
}

// Character-creator look -> builder options.
export function lookSpec(L, color) {
  L = L || {};
  const apron = L.apron || color || '#ff8fab';
  return { body: L.shirt || '#fff7ee', skin: SKIN[L.skin ?? 0] || SKIN[0], player: true, apron, hair: L.hair ?? 0,
    hairColor: L.hairColor || '#5b3a29', eye: L.eye || EYE_COLORS[1], acc: L.acc || 'clip', cap: L.acc === 'cap' ? apron : null };
}
export { SKIN, HAIR_COLORS, EYE_COLORS };

// Small spinning stage for the character creator.
export class CharPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    this.camera.position.set(0, 1.0, 3.3); this.camera.lookAt(0, 0.62, 0);
    this.scene.add(new THREE.HemisphereLight('#fff6ea', '#caa27c', 2.2));
    const sun = new THREE.DirectionalLight('#fff1dc', 1.6); sun.position.set(2, 4, 3); this.scene.add(sun);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.08, 40), mat('#f6dcb8')); disc.position.y = -0.04; this.scene.add(disc);
    this.spin = 0.4; this.drag = null;
    canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (this.drag != null) { this.spin += (e.clientX - this.drag) * 0.01; this.drag = e.clientX; } });
    canvas.addEventListener('pointerup', () => { this.drag = null; });
  }
  set(look, color) {
    if (this.ch) this.scene.remove(this.ch.root);
    this.ch = buildCharacter(lookSpec(look, color));
    this.ch.bubble.visible = this.ch.tag.visible = false;
    this.scene.add(this.ch.root);
  }
  render(dt) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w && (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()))) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    if (!this.ch) return;
    if (this.drag == null) this.spin += dt * 0.5;
    this.ch.root.rotation.y = Math.sin(this.spin) * 0.7;
    this.ch.idle = (this.ch.idle || 0) + dt;
    this.ch.head.rotation.z = Math.sin(this.ch.idle * 1.3) * 0.06;
    setFace(this.ch, Math.sin(this.ch.idle * 0.7) > 0.6 ? 'happy' : 'normal', dt);
    this.renderer.render(this.scene, this.camera);
  }
}

function setFace(ch, kind, dt) {
  ch.blink -= dt;
  if (ch.blink < 0) { if (ch.blink < -0.13) ch.blink = 2.5 + Math.random() * 3; }
  const k = ch.blink < 0 && kind !== 'happy' ? 'blink' : kind;
  if (k !== ch.faceKind) { ch.faceKind = k; ch.face.map = faceTex(ch.eye, k); ch.face.needsUpdate = true; }
}

function buildCat() {
  const root = new THREE.Group();
  const inner = new THREE.Group(); root.add(inner);
  const fur = '#f2a65a', dark = '#d9843a';
  const body = ball(0.16, fur, 0, 0.17, 0); body.scale.set(0.95, 0.85, 1.45); inner.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.22); inner.add(head);
  head.add(ball(0.12, fur, 0, 0, 0));
  for (const sx of [-1, 1]) head.add(mesh(new THREE.ConeGeometry(0.045, 0.09, 8), dark, sx * 0.065, 0.11, 0));
  for (const sx of [-1, 1]) head.add(ball(0.016, '#3b2a20', sx * 0.045, 0.02, 0.105));
  head.add(ball(0.015, '#ff9aa8', 0, -0.015, 0.115));
  const tail = cyl(0.025, 0.03, 0.3, dark, 0, 0.3, -0.25); tail.rotation.x = -0.6; inner.add(tail);
  for (const [x, z] of [[-0.07, 0.12], [0.07, 0.12], [-0.07, -0.12], [0.07, -0.12]]) inner.add(cyl(0.03, 0.03, 0.1, fur, x, 0.05, z));
  return { root, inner, head, tail, angle: 0 };
}

// ---------------------------------------------------------------- world
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 50 });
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 2, H - 2), new THREE.MeshLambertMaterial({ map: floorTex }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, H / 2); floor.receiveShadow = true;
    S.add(floor);
    this.floor = floor;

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
      g.fillStyle = '#bfe3f2'; g.fillRect(0, 0, w, h);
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
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, 10.4), new THREE.MeshBasicMaterial({ map: town }));
    backdrop.position.set(W / 2, 5.2, -12.4); S.add(backdrop);
    const tree = (x, z, s = 1) => {
      const t = new THREE.Group();
      t.add(cyl(0.09, 0.12, 1.3, '#9a6a4a', 0, 0.65, 0));
      for (const [dx, dy, r] of [[0, 1.6, 0.55], [-0.35, 1.35, 0.4], [0.35, 1.4, 0.42], [0, 2.0, 0.38]]) t.add(ball(r, '#7cc47a', dx, dy, 0));
      t.add(cyl(0.45, 0.45, 0.06, '#b9a27f', 0, 0.03, 0));
      t.position.set(x, 0, z); t.scale.setScalar(s); S.add(t);
    };
    const lamp = (x, z) => {
      const l = new THREE.Group();
      l.add(cyl(0.05, 0.07, 2.6, '#4f6b64', 0, 1.3, 0));
      l.add(box(0.3, 0.32, 0.3, '#4f6b64', 0, 2.7, 0));
      l.add(box(0.22, 0.24, 0.31, '#fff3c4', 0, 2.68, 0, { emissive: '#ffd166' }));
      l.position.set(x, 0, z); S.add(l);
    };
    tree(1.2, -2.6, 1.05); tree(16.8, -2.6, 1.1); tree(4, -10.6, 1.3); tree(13, -10.6, 1.2);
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
      ['#ff8fab', '#ffd166', '#fffaf0', '#b39cd0', '#ff7a7a', '#ffd166'].forEach((c, i) => p.add(ball(0.11, c, -0.6 + i * 0.24, 0.55, (i % 2) * 0.08 - 0.04)));
      for (let i = 0; i < 7; i++) p.add(ball(0.1, '#7cc47a', -0.66 + i * 0.22, 0.47, 0.1));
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
    const frameC = '#5f9e8a', kickC = '#8fcfb5', fasciaC = '#fbe9d0', trimC = '#e8775a';
    const glass = (x0, x1) => {
      const w = x1 - x0, cx = (x0 + x1) / 2;
      const g = box(w, 1.95, 0.03, '#d6f1ff', cx, 1.52, 0.86, { transparent: true, opacity: 0.16, depthWrite: false });
      g.castShadow = false; S.add(g);
      for (let x = x0; x <= x1 + 0.01; x += w / Math.max(1, Math.round(w / 1.8))) S.add(box(0.08, 1.95, 0.12, frameC, x, 1.52, 0.86));
    };
    S.add(box(W - 1.4, 0.55, 0.3, kickC, W / 2, 0.275, 0.85));               // kick plate
    S.add(box(W - 1.4, 0.08, 0.34, frameC, W / 2, 0.55, 0.85));
    glass(0.75, 7.1); glass(10.6, W - 0.75);
    S.add(box(0.9, 2.5, 0.3, fasciaC, 7.55, 1.25, 0.85));                    // pillar with the light switch
    S.add(box(0.6, 2.5, 0.3, fasciaC, 10.3, 1.25, 0.85));
    S.add(box(W - 1.4, WALL_H - 2.5, 0.3, fasciaC, W / 2, 2.5 + (WALL_H - 2.5) / 2, 0.85)); // fascia band
    S.add(box(W - 1.4, 0.08, 0.36, frameC, W / 2, 2.5, 0.85));
    // door frame + glass doors
    S.add(box(0.12, 2.42, 0.34, trimC, 8.02, 1.21, 0.85), box(0.12, 2.42, 0.34, trimC, 9.98, 1.21, 0.85), box(2.1, 0.12, 0.34, trimC, 9, 2.42, 0.85));
    this.doors = [-1, 1].map((sx) => {
      const d = box(0.96, 2.25, 0.04, '#cfefff', 9 + sx * 0.48, 1.13, 0.85, { transparent: true, opacity: 0.3, depthWrite: false });
      d.castShadow = false; d.userData.home = 9 + sx * 0.48; d.userData.sx = sx; S.add(d); return d;
    });
    this.openSign = sprite(null, 0.3); this.openSign.position.set(9, 2.05, 1.05); S.add(this.openSign);
    // striped awning outside
    const awTex = canvasTex('awning-front', 256, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fffaf0' : '#e8775a'; g.fillRect(i * 32, 0, 32, 64); } });
    const at = awTex.clone(); at.wrapS = THREE.RepeatWrapping; at.repeat.set(5, 1); at.needsUpdate = true;
    for (const [x0, x1] of [[0.7, 7.95], [10.05, W - 0.7]]) {
      const aw = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, 1.2), new THREE.MeshLambertMaterial({ map: at }));
      aw.position.set((x0 + x1) / 2, 2.32, 0.15); aw.rotation.x = -0.42; aw.castShadow = true; S.add(aw);
      const val = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.18, 0.03), new THREE.MeshLambertMaterial({ map: at }));
      val.position.set((x0 + x1) / 2, 2.0, -0.4); S.add(val);
    }
    // big shop sign on the outside fascia, a small one inside
    this.signTex = (name) => canvasTex('shopsign:' + name, 1024, 200, (g, w, h) => {
      g.fillStyle = '#e8775a'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 60); g.fill();
      g.strokeStyle = '#fffaf0'; g.lineWidth = 8; g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 46); g.stroke();
      g.fillStyle = '#fffaf0'; g.font = '700 104px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, w / 2, h / 2 + 6);
    });
    this.outSign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.0), new THREE.MeshBasicMaterial({ map: this.signTex('Sunny Aisles'), transparent: true }));
    this.outSign.position.set(9, 2.86, 0.68); this.outSign.rotation.y = Math.PI; S.add(this.outSign);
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
    poster('SALE', 'this week', '#e8775a', 2.2); poster('FRESH', 'every day', '#5fae8e', 15.8);
    // bunting along the inside of the fascia
    const flagC = ['#ff8fab', '#ffd166', '#7ec4cf', '#95d5b2', '#b39cd0'];
    for (let x = 1.3; x < W - 1; x += 0.45) {
      const f = mesh(new THREE.ConeGeometry(0.1, 0.2, 3), flagC[Math.round(x * 3) % 5], x, 2.95 - Math.sin((x / (W - 2)) * Math.PI * 4) ** 2 * 0.1, 1.08);
      f.rotation.x = Math.PI; f.castShadow = false; S.add(f);
    }
    // basket stack by the door
    const baskets = new THREE.Group();
    for (let i = 0; i < 5; i++) { const b = box(0.42, 0.12, 0.3, '#e86c6c', 0, 0.08 + i * 0.09, 0); baskets.add(b); }
    baskets.add(box(0.46, 0.05, 0.04, '#c24f4f', 0, 0.55, 0));
    baskets.position.set(10.55, 0, 1.3); S.add(baskets);

    // ---- Side walls: tiled lower half, cream upper, checkout sign over the tills
    const wallC = '#fbe9d0', wainC = '#9fd3bd';
    const tiles = canvasTex('walltiles', 128, 128, (g) => { g.fillStyle = wainC; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } });
    for (const side of [0, 1]) {
      const x = side ? W - 0.85 : 0.85, fx = side ? W - 1.02 : 1.02;
      S.add(box(0.3, WALL_H, H - 1.3, wallC, x, WALL_H / 2, H / 2 + 0.35));
      const tt = tiles.clone(); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(H - 2, 1.2); tt.needsUpdate = true;
      const wain = new THREE.Mesh(new THREE.PlaneGeometry(H - 2, 1.2), new THREE.MeshLambertMaterial({ map: tt }));
      wain.position.set(fx, 0.6, H / 2); wain.rotation.y = side ? -Math.PI / 2 : Math.PI / 2; S.add(wain);
      S.add(box(0.06, 0.07, H - 2, '#e8775a', fx, 1.22, H / 2));
    }
    const checkoutTex = canvasTex('checkout', 384, 112, (g, w, h) => {
      g.fillStyle = '#e8775a'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
      g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill();
      g.fillStyle = '#e8775a'; g.font = '700 54px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CHECKOUT', w / 2, h / 2 + 3);
    });
    const co = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), new THREE.MeshBasicMaterial({ map: checkoutTex, transparent: true }));
    co.position.set(2.6, 2.55, 2.4); S.add(co);
    // front ledge (diorama edge)
    S.add(box(W - 1.4, 0.16, 0.2, '#e2b78e', W / 2, 0.08, H - 0.9));

    // Stockroom door on the right wall
    const sd = D.STOCKROOM_DOOR;
    const door = new THREE.Group();
    door.add(box(0.06, 2.2, 1.2, trimC, 0, 1.1, 0));
    door.add(box(0.06, 2.0, 1.0, '#c58f5a', -0.03, 1.0, 0));
    door.add(ball(0.05, '#ffd166', -0.08, 1.0, 0.35));
    door.position.set(W - 1.04, 0, sd.y + 0.5);
    door.userData.pick = { kind: 'stockroom' };
    S.add(door); this.pickables.push(door);
    const ssign = sprite(label('📦 Stockroom'), 0.28); ssign.position.set(W - 1.2, 2.45, sd.y + 0.5); S.add(ssign);
    this.stockLabel = sprite(null, 0.24); this.stockLabel.position.set(W - 1.3, 2.15, sd.y + 0.5); S.add(this.stockLabel);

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
    // Ceiling-ish lamps that glow when the lights are on
    this.lamps = [];
    for (const x of [3.5, 6, 12.5, 15]) {
      const z = 1.6;   // near the back wall so they never block the camera
      const lamp = new THREE.Group();
      lamp.add(cyl(0.01, 0.01, 0.6, '#4a3b32', 0, 3.1, 0));
      lamp.add(mesh(new THREE.ConeGeometry(0.22, 0.2, 16, 1, true), '#ffcf8a', 0, 2.75, 0, { side: THREE.DoubleSide }));
      const bulb = ball(0.08, '#fff3c4', 0, 2.67, 0, { emissive: '#ffd166' });
      bulb.castShadow = false; lamp.add(bulb);
      lamp.position.set(x, 0, z);
      S.add(lamp); this.lamps.push(bulb);
    }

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
    this.zones = D.EXPANSIONS.map((e) => {
      const t = tape.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(e.x1 - e.x0 + 1, H - 3); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(e.x1 - e.x0 + 1, H - 3), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set((e.x0 + e.x1 + 1) / 2, 0.025, 1 + (H - 3) / 2);
      const lab = sprite(label(`🏗️ ${e.name} · expand in Edit`, '#7a4a10', '#ffe27a'), 0.3);
      lab.position.set((e.x0 + e.x1 + 1) / 2, 0.5, H / 2 + 1);
      S.add(m, lab);
      return { m, lab };
    });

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
    this.editGrid = new THREE.Mesh(new THREE.PlaneGeometry(W - 2, H - 2), new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false }));
    this.editGrid.rotation.x = -Math.PI / 2; this.editGrid.position.set(W / 2, 0.02, H / 2); this.editGrid.visible = false;
    S.add(this.editGrid);
    this.ghost = null; this.ghostKey = '';
    this.selBox = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.5, depthWrite: false }));
    this.selBox.rotation.x = -Math.PI / 2; this.selBox.visible = false; S.add(this.selBox);

    // Destination ring for click-to-walk
    this.destRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 32), new THREE.MeshBasicMaterial({ color: '#e8775a', transparent: true, opacity: 0.85, depthWrite: false }));
    this.destRing.rotation.x = -Math.PI / 2; this.destRing.visible = false;
    S.add(this.destRing);

    // Interaction marker
    this.arrow = mesh(new THREE.ConeGeometry(0.13, 0.26, 12), '#e8775a', 0, 0, 0, { emissive: '#a04020' });
    this.arrow.rotation.x = Math.PI; this.arrow.castShadow = false; this.arrow.visible = false;
    S.add(this.arrow);
  }

  buildTill(T, i) {
    const S = this.scene, ty = T.y;
    const g = new THREE.Group();
    g.add(box(0.9, 0.88, 1.96, '#9fd3bd', 2.5, 0.44, ty + 1));
    g.add(box(0.98, 0.06, 2.02, '#f4c38f', 2.5, 0.9, ty + 1));
    // belt (customer end at +z), scanner, bag (cashier's left)
    const beltTex = canvasTex('belt', 32, 256, (c) => { c.fillStyle = '#4b4048'; c.fillRect(0, 0, 32, 256); c.fillStyle = '#6a5d66'; for (let y = 0; y < 256; y += 32) c.fillRect(0, y, 32, 6); });
    const bt = beltTex.clone(); bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(1, 1.3); bt.needsUpdate = true;
    const belt = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.22), new THREE.MeshLambertMaterial({ map: bt }));
    belt.rotation.x = -Math.PI / 2; belt.position.set(2.62, 0.935, ty + 1.36); belt.receiveShadow = true; g.add(belt);
    g.add(box(0.04, 0.05, 1.24, '#d8d2c8', 2.4, 0.945, ty + 1.36), box(0.04, 0.05, 1.24, '#d8d2c8', 2.84, 0.945, ty + 1.36));
    g.add(box(0.36, 0.02, 0.26, '#7fd4ff', 2.62, 0.935, ty + 0.56, { emissive: '#2f8fbf' }));
    const bag = box(0.26, 0.3, 0.2, '#d9b38c', 2.62, 1.08, ty + 0.16); g.add(bag);
    // register screen on the far edge, facing the cashier
    const scr = document.createElement('canvas'); scr.width = 256; scr.height = 160;
    const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace;
    g.add(cyl(0.03, 0.03, 0.5, '#4a3b32', 2.9, 1.15, ty + 0.3));
    g.add(box(0.06, 0.34, 0.5, '#4a3b32', 2.9, 1.5, ty + 0.3));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.3), new THREE.MeshBasicMaterial({ map: scrTex }));
    screen.rotation.y = -Math.PI / 2; screen.position.set(2.865, 1.5, ty + 0.3); g.add(screen);
    // card reader & drawer
    g.add(box(0.14, 0.06, 0.2, '#4a3b32', 2.22, 0.96, ty + 0.62));
    g.add(box(0.1, 0.01, 0.12, '#bff0dc', 2.22, 0.995, ty + 0.62, { emissive: '#3fb27f' }));
    g.add(box(0.04, 0.16, 1.2, '#e9b98a', 2.03, 0.65, ty + 1));
    // customer-facing sign
    const lab = sprite(label(`Till ${i + 1}`), 0.24); lab.position.set(2.9, 1.95, ty + 1.2); g.add(lab);
    S.add(g);
    // staff cashier (hired)
    const staff = buildCharacter({ body: '#fffaf0', skin: SKIN[1], apron: D.STAFF.cashier.color, cap: D.STAFF.cashier.color, hair: 3, eye: EYE_COLORS[1] });
    staff.root.position.set(1.5, 0, ty + 1); staff.root.rotation.y = Math.PI / 2; staff.root.visible = false; S.add(staff.root);
    const lock = sprite(null, 0.28); lock.position.set(2.5, 1.7, ty + 1); S.add(lock);
    g.userData.pick = { kind: 'till', i };
    this.pickables.push(g);
    return { g, lab, belt: bt, screen: scr, scrTex, scrSig: '', bag, staff, lock, items: [], ty, locked: null };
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
        F = { group: m.group, rows: m.rows, type: f.type, sprites: [], w: D.FIXTURES[f.type].w };
        F.sign = new THREE.Group();
        F.board = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.34), new THREE.MeshBasicMaterial({ transparent: true }));
        F.sign.add(F.board);
        for (const sx of [-0.4, 0.4]) { const str = cyl(0.008, 0.008, 0.7, '#8a6a52', sx, 0.52, 0); str.castShadow = false; F.sign.add(str); }
        F.sign.position.set(0, 2.2, 0.15); m.group.add(F.sign);
        const K = Math.round(F.w * 5);
        for (const r of m.rows) {
          const row = [];
          for (let k = 0; k < K; k++) {
            const sp = sprite(null, 0.23);
            sp.position.set(r.x0 + (r.x1 - r.x0) * (K === 1 ? 0.5 : k / (K - 1)), r.y - 0.01, r.z + (k % 2) * 0.04);
            sp.visible = false; m.group.add(sp); row.push(sp);
          }
          F.sprites.push(row);
        }
        m.group.userData.pick = { kind: 'fixture', id: f.id };
        this.scene.add(m.group); this.pickables.push(m.group);
        this.fixtures.set(f.id, F);
      }
      F.group.position.set(f.x + F.w / 2, 0, f.y + 0.5);
      const cap = D.FIXTURES[f.type].cap;
      f.rows.forEach((row, ri) => {
        const sps = F.sprites[ri], K = sps.length;
        const shown = row.p && row.n > 0 ? Math.max(1, Math.ceil((row.n / cap) * K)) : 0;
        const tex = row.p ? productTex(row.p) : null;
        sps.forEach((sp, k) => {
          if (k < shown) { setSprite(sp, tex); sp.material.opacity = 1; }
          else if (k === 0 && row.p && row.n === 0) { setSprite(sp, tex); sp.material.opacity = 0.28; }
          else sp.visible = false;
        });
      });
      const firstP = f.rows.find(r => r.p);
      const catKey = firstP ? D.PRODUCT_BY_ID[firstP.p].cat : D.FIXTURES[f.type].cats[0];
      const st = signTex(catKey, firstP ? firstP.p : null);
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
      o.position.set(d.x + D.DECOR[d.type].w / 2, 0, d.y + 0.5);
      o.traverse(c => { if (c.userData.fish != null) c.position.x = -0.5 + c.userData.fish * 0.5 + Math.sin(this.t * 0.8 + c.userData.fish * 2) * 0.25; });
    }
    for (const [id, o] of this.decor) if (!seenD.has(id)) { this.removeObj(o); this.decor.delete(id); }
  }
  removeObj(o) {
    this.scene.remove(o);
    const i = this.pickables.indexOf(o);
    if (i >= 0) this.pickables.splice(i, 1);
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
        const w = D.FIXTURES[f.type].w, cx = f.x + w / 2, cz = f.y + 0.5;
        const d = this.fitDist(w + 1.4, 2.6);
        return { look: v3(cx - (a > 1 ? 0.35 : 0), 0.95, cz), pos: v3(cx - (a > 1 ? 0.35 : 0), 1.5, cz + d) };
      }
    }
    if (ctx.view === 'till') {
      const ty = D.TILLS[ctx.viewArg].y;
      // Portrait: look down more steeply (the camera backs off a lot to fit the width and
      // must stay above the left wall), aimed so the counter sits above the till panel.
      const portrait = a < 1;
      const look = portrait ? v3(1.95, 0.9, ty + 1.05) : v3(2.55, 0.9, ty + 1.05 + (a > 1.2 ? 0.45 : 0));
      const dir = (portrait ? v3(-0.4, 1.6, 0) : v3(-1.1, 1.6, 0)).normalize();
      const d = Math.max(2.0, this.fitDist(a > 1.2 ? 3.2 : 2.2, 1.7));
      return { look, pos: look.clone().addScaledVector(dir, d) };
    }
    if (ctx.view === 'title' || ctx.view === 'creator') {
      // Outside on the street, looking at the shop front.
      const far = a < 1 ? 1.7 : 1;
      const look = v3(ctx.view === 'creator' && a > 1 ? 6.5 : 9, 1.7, -0.5);
      return { look, pos: v3(11.5, 2.6 + far, -9.5 * far) };
    }
    if (ctx.view === 'edit') {
      const look = v3(W / 2, 0, H / 2 - 0.2);
      const d = this.fitDist(W - 0.5, H * 0.75) * 1.02;
      return { look, pos: look.clone().addScaledVector(v3(0, 0.86, 0.5).normalize(), d) };
    }
    const p = ctx.selfPos || { x: W / 2, y: H / 2 };
    const zoom = a < 0.8 ? 1.55 : a < 1.3 ? 1.2 : 1;
    const look = v3(Math.min(W - 6, Math.max(6, p.x)), 0.4, Math.min(H - 3.5, Math.max(3.5, p.y)) - 0.4);
    // A slightly lower angle so you can see the characters' faces.
    return { look, pos: look.clone().add(v3(0, 7.4 * zoom, 8.6 * zoom)) };
  }

  // ---------------- per-frame sync
  update(s, ctx, dt) {
    this.t += dt;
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
    this.scene.background.set('#bfe3f2').lerp(new THREE.Color('#f2b79c'), eve * 0.7);
    for (const b of this.lamps) b.material = mat(s.lights ? '#fff3c4' : '#9a8f80', s.lights ? { emissive: '#ffd166' } : {});
    this.switchToggle.position.y = s.lights ? 0.06 : -0.06;
    this.switchToggle.material = mat(s.lights ? '#4caf7d' : '#e8775a');
    if (!s.lights && (s.phase === 'closed' || s.phase === 'after') && view === 'world') { setSprite(this.switchLabel, label('💡 Lights', '#7a4a10', '#ffe27a'), 0.24); this.switchLabel.position.y = 1.75 + Math.sin(t * 4) * 0.05; }
    else this.switchLabel.visible = false;

    // Cat bowl & hunger
    this.bowlFood.visible = !!s.cat.fed;
    if (!s.cat.fed && s.phase !== 'summary') { setSprite(this.catBubble, bubbleTex('🍽️'), 0.4); this.catBubble.position.set(this.cat.root.position.x, 0.95 + Math.sin(t * 3) * 0.04, this.cat.root.position.z); }
    else this.catBubble.visible = false;

    // Messes
    const seenM = new Set();
    for (const m of s.mess) {
      seenM.add(m.id);
      let o = this.messes.get(m.id);
      if (!o) {
        o = new THREE.Group();
        if (m.type === 'spill') {
          const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshLambertMaterial({ color: '#86c5ee', transparent: true, opacity: 0.85 }));
          puddle.rotation.x = -Math.PI / 2; puddle.position.y = 0.015; puddle.receiveShadow = true; o.add(puddle);
        } else {
          const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: emojiTex(D.MESS[m.type].icon), transparent: true, depthWrite: false }));
          decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.random() * 6; decal.position.y = 0.02; o.add(decal);
          if (m.type === 'litter') { const b = ball(0.09, '#f4f1ea', 0.12, 0.08, 0.05); o.add(b); }
        }
        o.position.set(m.x + 0.5, 0, m.y + 0.5);
        o.userData.pick = { kind: 'mess', id: m.id };
        this.scene.add(o); this.pickables.push(o); this.messes.set(m.id, o);
      }
      o.scale.setScalar(0.6 + m.hp * 0.15);
    }
    for (const [id, o] of this.messes) if (!seenM.has(id)) { this.removeObj(o); this.messes.delete(id); }

    // Locked expansion zones
    this.zones.forEach((z, i) => { const locked = s.zone <= i; z.m.visible = locked; z.lab.visible = locked && (i === s.zone); });

    this.syncFixtures(s);
    const shop = s.shopName || 'Sunny Aisles';
    if (shop !== this._shop) { this._shop = shop; for (const m of [this.outSign, this.inSign]) { m.material.map = this.signTex(shop); m.material.needsUpdate = true; } }
    for (const [id, F] of this.fixtures) F.sign.visible = !(view === 'shelf' && ctx.viewArg === id);
    setSprite(this.openSign, s.phase === 'open' ? label('OPEN', '#ffffff', '#4caf7d') : label('CLOSED', '#ffffff', '#e86c6c'), 0.26);
    const near = s.customers.some(c => c.y < 2.3 && Math.abs(c.x - 9) < 1.6);
    for (const d of this.doors) d.position.x += ((d.userData.home + (near ? d.userData.sx * 0.8 : 0)) - d.position.x) * Math.min(1, dt * 6);

    // Pallet & stockroom
    this.palletBoxes.forEach((b, i) => { b.visible = i < s.pallet.length; });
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
      const ch = this.getChar(id, () => ({ body: new THREE.Color().setHSL(c.look / 360, 0.5, 0.74).getStyle(), skin: SKIN[c.look % SKIN.length], hair: (c.look * 7) % 6 + Math.floor(c.look / 7) * 6, hairColor: HAIR_COLORS[(c.look * 3) % HAIR_COLORS.length], eye: EYE_COLORS[c.look % EYE_COLORS.length] }));
      this.moveChar(ch, c.x, c.y, Math.atan2(c.fx, c.fy), dt, solo);
      setFace(ch, c.state === 'leave' && c.mood >= 60 || (c.emoteT > 0 && /😊|😍|🥰|😻/.test(c.emote || '')) ? 'happy' : c.mood < 40 ? 'sad' : 'normal', dt);
      ch.basket.visible = c.basket.length > 0 && c.state !== 'atTill' && c.state !== 'leave';
      let bub = null;
      if (c.emoteT > 0 && c.emote) bub = c.emote;
      else if (['toShelf', 'pick', 'toEmpty', 'waitStock'].includes(c.state) && c.list[c.idx]) bub = 'P:' + c.list[c.idx].p;
      else if (c.state === 'queue' || c.state === 'atTill') bub = c.mood < 35 ? '😠' : c.mood < 55 ? '😐' : null;
      if (bub && !(view === 'till' && c.state === 'atTill')) setSprite(ch.bubble, bub.startsWith('P:') ? bubbleProd(bub.slice(2)) : bubbleTex(bub), 0.5); else ch.bubble.visible = false;
      if (c.reg && view !== 'till') {
        const h = Math.min(D.MAX_HEARTS, Math.floor((s.friends[c.reg] || 0) / D.HEART_XP));
        setSprite(ch.tag, label(`${c.reg} ${h ? '💛'.repeat(h) : '🤍'}`, '#7a4a10', '#fff1c8'), 0.2);
        ch.tag.position.y = ch.bubble.visible ? 2.05 : 1.32;
      } else ch.tag.visible = false;
    }
    for (const p of Object.values(s.players)) {
      const isMe = p.id === me;
      const pos = isMe && selfPos ? selfPos : p;
      alive.add(p.id);
      const ch = this.getChar(p.id, () => lookSpec(p.look, p.color));
      this.moveChar(ch, pos.x, pos.y, Math.atan2(pos.ax ?? p.fx, pos.ay ?? p.fy), dt, solo || isMe);
      setFace(ch, p.emote ? 'happy' : 'normal', dt);
      ch.root.visible = !(isMe && (view === 'till'));
      if (p.emote) setSprite(ch.bubble, bubbleTex(p.emote), 0.5); else ch.bubble.visible = false;
      if (!solo) setSprite(ch.tag, label(p.name, '#ffffff', new THREE.Color(p.color).multiplyScalar(0.62).getStyle()), 0.22);
    }
    // Hired staff
    const anyOp = s.tills.some(t => t.op);
    for (const [role, w] of Object.entries(s.staff || {})) {
      const id = 'w' + role, st = D.STAFF[role];
      alive.add(id);
      const ri = Object.keys(D.STAFF).indexOf(role);
      const ch = this.getChar(id, () => ({ body: '#fffaf0', skin: SKIN[(ri * 2) % SKIN.length], apron: st.color, cap: role === 'porter' || role === 'janitor' ? st.color : null, hair: ri + 1, hairColor: HAIR_COLORS[(ri * 2 + 1) % HAIR_COLORS.length], eye: EYE_COLORS[ri % EYE_COLORS.length] }));
      this.moveChar(ch, w.x, w.y, Math.atan2(w.fx, w.fy), dt, solo);
      setFace(ch, w.task ? 'normal' : 'happy', dt);
      ch.root.visible = role !== 'bagger' || (anyOp && view !== 'till');
      ch.carry.visible = !!(w.carry && w.carry.length);
      setSprite(ch.tag, label(`${st.icon} ${st.name} ${'★'.repeat(w.lvl)}`, '#ffffff', new THREE.Color(st.color).multiplyScalar(0.7).getStyle()), 0.19);
      ch.tag.position.y = 1.32;
      const busy = role === 'janitor' && w.task ? '🧽' : role === 'stocker' && w.carry ? 'P:' + w.carry[0].p : null;
      if (busy) { setSprite(ch.bubble, busy.startsWith('P:') ? bubbleProd(busy.slice(2)) : bubbleTex(busy), 0.38); ch.bubble.position.y = 1.6; } else ch.bubble.visible = false;
    }
    for (const [id, ch] of this.chars) if (!alive.has(id)) { this.scene.remove(ch.root); this.chars.delete(id); }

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
    let da = Math.atan2(cat.fx, cat.fy) - C.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    C.angle += da * Math.min(1, dt * 8); C.root.rotation.y = C.angle;
    C.inner.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.03 : 0;
    C.inner.scale.y = cat.state === 'nap' && !moving ? 0.75 + Math.sin(t * 2) * 0.03 : 1;
    C.head.position.y = cat.state === 'nap' && !moving ? 0.2 : 0.3;
    C.tail.rotation.z = Math.sin(t * (cat.state === 'sit' ? 4 : 2)) * 0.4;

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

    // Edit mode
    this.editGrid.visible = view === 'edit';
    this.updateGhost(ctx.ghost);
    if (view === 'edit' && ctx.editSel) {
      const o = ctx.editSel.kind === 'decor' ? s.decor.find(d => d.id === ctx.editSel.id) : s.fixtures.find(f => f.id === ctx.editSel.id);
      if (o) {
        const w = (ctx.editSel.kind === 'decor' ? D.DECOR : D.FIXTURES)[o.type].w;
        this.selBox.visible = true; this.selBox.scale.set(w, 1, 1);
        this.selBox.position.set(o.x + w / 2, 0.03, o.y + 0.5);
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
      if (f.t > 1.4) { this.scene.remove(f.s); this.floats.splice(i, 1); continue; }
      f.s.position.y = f.y0 + f.t * 0.7;
      f.s.material.opacity = Math.min(1, 2.4 - f.t * 1.7);
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateTill(s, st, i, dt, focused) {
    const T = this.tills[i];
    const locked = !st.open;
    if (T.locked !== locked) {
      T.locked = locked;
      T.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = locked; o.material.opacity = locked ? 0.35 : 1; } });
    }
    if (locked) setSprite(T.lock, label(`🔒 Till ${i + 1} · ${D.peso(D.TILLS[i].cost, false)}`, '#8a7566'), 0.26); else T.lock.visible = false;
    T.lab.visible = !locked && !focused;
    T.staff.root.visible = st.staff && !st.op;
    if (T.staff.root.visible) T.staff.inner.position.y = Math.abs(Math.sin(this.t * 3)) * 0.02;

    // belt items
    const belt = st.belt || [];
    while (T.items.length < belt.length) {
      const sp = sprite(null, 0.17); sp.userData.belt = T.items.length; sp.userData.till = i;
      sp.position.set(2.62, 0.99, T.ty + 1.95); this.scene.add(sp); T.items.push(sp);
    }
    const unscanned = belt.map((b, k) => (b.sc ? -1 : k)).filter(k => k >= 0);
    const waiting = belt.map((b, k) => (b.sc && !b.bg ? k : -1)).filter(k => k >= 0);
    const gap = Math.min(0.16, 1.1 / Math.max(1, unscanned.length));
    let moving = false;
    T.items.forEach((sp, k) => {
      const b = belt[k];
      if (!b) { sp.visible = false; sp.userData.belt = -1; return; }
      setSprite(sp, productTex(b.p), focused ? 0.19 : 0.22);
      sp.userData.belt = k;
      let gx = 2.62, gy = 0.99, gz;
      // scanned items wait by the scanner for bagging; bagged ones drop into the bag
      if (b.bg) { gx = 2.62; gy = 1.2; gz = T.ty + 0.16; }
      else if (b.sc) { const j = waiting.indexOf(k); gx = 2.3 + (j % 2) * 0.2; gy = 0.99 + Math.floor(j / 4) * 0.12; gz = T.ty + 0.42 + (Math.floor(j / 2) % 2) * 0.18; }
      else gz = T.ty + 0.82 + unscanned.indexOf(k) * gap;
      if (st.stage === 'belt' && !b.sc && sp.position.z > T.ty + 1.9) moving = true;
      if (sp.userData.fresh !== st.cust) { sp.userData.fresh = st.cust; sp.position.set(gx, gy, T.ty + 1.95); }
      const kk = Math.min(1, dt * 8);
      sp.position.x += (gx - sp.position.x) * kk; sp.position.y += (gy - sp.position.y) * kk; sp.position.z += (gz - sp.position.z) * kk;
      if (Math.abs(gz - sp.position.z) > 0.02 && !b.sc) moving = true;
      sp.material.opacity = b.bg ? Math.max(0, sp.material.opacity - dt * 3) : 1;
      sp.visible = sp.material.opacity > 0.02;
    });
    if (moving) T.belt.offset.y -= dt * 0.8;
    T.bag.scale.y = 1 + Math.min(0.6, belt.filter(b => b.bg).length * 0.08);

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
        if (st.stage === 'pay') g.fillText(st.method === 'card' ? '💳 Card' : `💵 Cash ${D.peso(st.given, false)}`, 128, 138);
        if (st.stage === 'change') g.fillText(s.up.pos ? `Change ${D.peso(st.given - st.total - st.gave)}` : `Given ${D.peso(st.given, false)}`, 128, 138);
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
        this.ghost.traverse(o => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; } if (o.isSprite) o.visible = false; });
        this.scene.add(this.ghost);
      }
    }
    if (this.ghost && ghost) {
      const w = (ghost.kind === 'decor' ? D.DECOR : D.FIXTURES)[ghost.type].w;
      this.ghost.visible = ghost.x != null;
      this.ghost.position.set(ghost.x + w / 2, 0.02, ghost.y + 0.5);
      this.ghostMat.color.set(ghost.ok ? '#4caf7d' : '#e86c6c');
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
    const hits = this.raycaster.intersectObjects(this.pickables, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o) return o.userData.pick;
    }
    const f = this.floorAt(cx, cy, true);
    return f ? { kind: 'floor', ...f } : null;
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
  // World position of a fixture row's front edge (for price tags in the shelf view).
  rowAnchor(fid, r) {
    const F = this.fixtures.get(fid);
    if (!F || !F.rows[r]) return null;
    const row = F.rows[r], p = F.group.position;
    return { left: this.project(p.x + row.x0, row.y - 0.14, p.z + row.z + 0.25), right: this.project(p.x + row.x1, row.y - 0.14, p.z + row.z + 0.25), mid: this.project(p.x, row.y, p.z + row.z + 0.2) };
  }

  floatText(x, y, text, color, h = 1.4) {
    const s = sprite(label(text, color, 'rgba(255,253,248,.92)'), 0.28);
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
    if (!ch) { ch = buildCharacter(spec()); this.chars.set(id, ch); this.scene.add(ch.root); }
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
    ch.walk = moved ? (ch.walk || 0) + dt * 11 : 0;
    ch.idle = (ch.idle || Math.random() * 6) + dt;
    const sw = moved ? Math.sin(ch.walk) : 0;
    ch.inner.position.y = moved ? Math.abs(Math.sin(ch.walk)) * 0.05 : 0;
    ch.inner.rotation.z = sw * 0.04;
    if (ch.legs) {
      ch.legs[0].rotation.x = sw * 0.6; ch.legs[1].rotation.x = -sw * 0.6;
      ch.arms[0].rotation.x = -sw * 0.7; ch.arms[1].rotation.x = sw * 0.7;
      // idle: a little breathing bob and head tilt
      ch.head.rotation.z = moved ? sw * 0.05 : Math.sin(ch.idle * 1.3) * 0.05;
      ch.head.position.y = 0.6 + (moved ? 0 : Math.sin(ch.idle * 2.2) * 0.008);
      if (ch.carry && ch.carry.visible) { ch.arms[0].rotation.x = ch.arms[1].rotation.x = -1.2; }
    }
    let da = angle - ch.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    ch.angle += da * (1 - Math.exp(-dt * 14));
    ch.root.rotation.y = ch.angle;
  }
}
