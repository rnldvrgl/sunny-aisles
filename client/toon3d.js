// Matte toon 3D models for the shop (docs/DESIGN_RULES.md §2.C): soft cel shading, a warm brown ink outline,
// no shine. Everything is built in code: fixtures, the till counter, decor, props, product packs, the
// chibi characters and Mochi. Local space: x across (centred), y up, z depth with the front at +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as D from '../shared/data.ts';
import { productCanvas } from './art.js';
import { SKIN, HAIR_COLORS } from './sprites.js';

export const INK = '#5a3d2e';

// ---------------------------------------------------------------- materials and shapes
// Three soft light bands; the dark band stays warm and light, never black.
const TOON = (() => {
  const t = new THREE.DataTexture(new Uint8Array([168, 222, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const matCache = new Map();
export function toon(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({ color, gradientMap: TOON, ...opts }));
  return matCache.get(k);
}
const INK_MAT = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const geoCache = new Map();
const cachedGeo = (k, make) => { if (!geoCache.has(k)) geoCache.set(k, make()); return geoCache.get(k); };
const noRay = () => {};

function mesh(geo, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? toon(color, opts) : color);
  m.position.set(x, y, z);
  return m;
}
// The ink outline: a slightly bigger, back-faced copy drawn in brown.
function ink(m, geo, scale) {
  const h = new THREE.Mesh(geo, INK_MAT);
  if (scale) h.scale.copy(scale);
  h.raycast = noRay; h.userData.ink = true;
  m.add(h);
  return m;
}
const INK_T = 0.018;
// A rounded, chunky box (toy-like) with an outline.
export function rbox(w, h, d, c, x = 0, y = 0, z = 0, o = {}) {
  const r = Math.min(o.r ?? 0.05, w / 2.2, h / 2.2, d / 2.2);
  const geo = cachedGeo(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
  const m = mesh(geo, o.mat && o.mat.isMaterial ? o.mat : c, x, y, z, o.mat && o.mat.isMaterial ? undefined : o.mat);
  if (o.noInk || (o.mat && o.mat.transparent)) return m;
  const t = Math.min(INK_T, Math.min(w, h, d) * 0.3 + 0.004);
  return ink(m, geo, new THREE.Vector3(1 + 2 * t / w, 1 + 2 * t / h, 1 + 2 * t / d));
}
export function cyl(rt, rb, h, c, x = 0, y = 0, z = 0, o = {}) {
  const seg = o.seg || 18, geo = cachedGeo(`cy${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const m = mesh(geo, o.mat && o.mat.isMaterial ? o.mat : c, x, y, z, o.mat && o.mat.isMaterial ? undefined : o.mat);
  if (o.noInk || (o.mat && o.mat.transparent) || Math.max(rt, rb) < 0.03) return m;
  const r = Math.max(rt, rb);
  return ink(m, geo, new THREE.Vector3(1 + INK_T / r, 1 + 2 * INK_T / h, 1 + INK_T / r));
}
export function ball(r, c, x = 0, y = 0, z = 0, o = {}) {
  const geo = cachedGeo(`sp${r}`, () => new THREE.SphereGeometry(r, 20, 14));
  const m = mesh(geo, o.mat && o.mat.isMaterial ? o.mat : c, x, y, z, o.mat && o.mat.isMaterial ? undefined : o.mat);
  if (o.noInk) return m;
  return ink(m, geo, new THREE.Vector3().setScalar(1 + INK_T / r));
}
// A soft round shadow lying on the floor.
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.2, depthWrite: false });
export function blobShadow(w = 0.8, d = 0.5) {
  const m = new THREE.Mesh(cachedGeo('shadow', () => new THREE.CircleGeometry(0.5, 24)), SHADOW_MAT);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.scale.set(w, d, 1); m.raycast = noRay;
  return m;
}
// An invisible box that catches taps for a model (raycasts hit it; it is never drawn).
const PICK_MAT = new THREE.MeshBasicMaterial({ visible: false });
export function pickBox(w, h, d, y = h / 2, z = 0) {
  const m = new THREE.Mesh(cachedGeo('unit', () => new THREE.BoxGeometry(1, 1, 1)), PICK_MAT);
  m.scale.set(w, h, d); m.position.set(0, y, z);
  return m;
}

// Bake a built model for drawing: every opaque part that shares a material (outlines included) is merged
// into one mesh, so a shelf of 30 parts costs a handful of draw calls. See-through parts and anything
// marked userData.keep stay as they are.
const WHITE = new THREE.Color('#ffffff');
const VC_MAT = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: TOON, vertexColors: true });
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map(), keep = [];
  root.traverse((m) => {
    if (!m.isMesh) return;
    for (let a = m; a && a !== root; a = a.parent) if (!a.visible) return;
    if (Array.isArray(m.material) || m.material.transparent || m.userData.keep || (m.parent && m.parent.userData.keep)) { if (!m.userData.ink || !m.parent.userData.keep) keep.push(m); return; }
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const mt = m.material, vc = mt.vertexColors && g.attributes.color;   // already baked once: keep its colours
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && !(vc && k === 'color')) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    // plain toon colours share one vertex-coloured material; textured or glowing ones keep their own
    const plain = mt.isMeshToonMaterial && !mt.map && mt.emissive.getHex() === 0 && mt.side === THREE.FrontSide;
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = plain ? mt.color : WHITE;
    if (!vc) { for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    const key = plain ? VC_MAT : mt;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(g);
  });
  const out = new THREE.Group();
  for (const [mat, gs] of buckets) {
    const mm = new THREE.Mesh(mergeGeometries(gs, false), mat);
    if (mat === INK_MAT) mm.raycast = noRay;
    out.add(mm); for (const g of gs) g.dispose();
  }
  for (const m of keep) {
    const c = m.clone(false);
    new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld).decompose(c.position, c.quaternion, c.scale);
    out.add(c);
  }
  return out;
}

const canvasCache = new Map();
function canvasTex(key, w, h, draw) {
  if (canvasCache.has(key)) return canvasCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  canvasCache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- product packs
// A little box with the product's painted art on the front, like a real pack on a shelf.
const PACK_GEO = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const packMats = new Map();
function packMaterials(id) {
  if (!packMats.has(id)) {
    const front = canvasTex('pack:' + id, 128, 160, (g, w, h) => {
      g.fillStyle = '#fffaf2'; g.fillRect(0, 0, w, h);
      g.drawImage(productCanvas(id), 6, 14, w - 12, w - 12);
      g.strokeStyle = 'rgba(90,61,46,.55)'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
    });
    const side = toon('#f3e6d8'), top = toon('#fbf3e8');
    packMats.set(id, [side, side, top, side, toon('#ffffff', { map: front }), side]);
  }
  return packMats.get(id);
}
// All the packs of one product, wherever they stand, are drawn in one go (an instanced mesh per product).
const tmpM = new THREE.Matrix4();
export class PackBatch {
  constructor(scene) { this.scene = scene; this.sets = new Map(); }
  begin() { for (const s of this.sets.values()) s.n = 0; }
  add(id, matrix) {
    let s = this.sets.get(id);
    if (!s || s.n >= s.cap) s = this.grow(id, s);
    s.mesh.setMatrixAt(s.n++, matrix);
  }
  grow(id, old) {
    const cap = old ? old.cap * 2 : 48, mesh = new THREE.InstancedMesh(PACK_GEO, packMaterials(id), cap);
    mesh.frustumCulled = false; mesh.raycast = noRay;
    if (old) { for (let i = 0; i < old.n; i++) { old.mesh.getMatrixAt(i, tmpM); mesh.setMatrixAt(i, tmpM); } this.scene.remove(old.mesh); old.mesh.dispose(); }
    this.scene.add(mesh);
    const s = { mesh, cap, n: old ? old.n : 0 }; this.sets.set(id, s);
    return s;
  }
  end() { for (const s of this.sets.values()) { s.mesh.count = s.n; s.mesh.visible = s.n > 0; s.mesh.instanceMatrix.needsUpdate = true; } }
}
export function makePack() { const m = new THREE.Mesh(PACK_GEO, packMaterials('pasta')); m.userData.pack = 'pasta'; return m; }
export function setPack(m, id, h) {
  if (m.userData.pack !== id) { m.material = packMaterials(id); m.userData.pack = id; }
  m.scale.set(h * 0.74, h, Math.min(0.16, h * 0.45));
  m.visible = true;
}

// ---------------------------------------------------------------- fixtures
// rows: where goods stand, in local space: y = the shelf board's top, z = the middle of the goods,
// x0..x1 = the usable width. h: the fixture's height (for cameras and name cards).
const PAL = {
  wood:    { body: '#d9a46c', trim: '#8fcfb5', board: '#f0c993' },
  wide:    { body: '#f5b8c4', trim: '#fff3f5', board: '#ffe1e7' },
  bread:   { body: '#b98557', trim: '#f3d9a6', board: '#d6a46f' },
  toyshelf: { body: '#9fc8ef', trim: '#ffd166', board: '#e3f0fb' },
};
export function buildFixtureModel(type) {
  const def = D.FIXTURES[type], w = def.w;
  const g = new THREE.Group(), rows = [];
  const xr = [-w / 2 + 0.2, w / 2 - 0.2];
  let h = 2.0;
  if (type === 'wood' || type === 'wide' || type === 'bread' || type === 'toyshelf') {
    const c = PAL[type];
    g.add(rbox(w - 0.04, 0.16, 0.86, c.body, 0, 0.08, 0));
    g.add(rbox(w - 0.04, 1.8, 0.08, c.body, 0, 0.98, -0.39, { r: 0.03 }));
    for (const sx of [-1, 1]) g.add(rbox(0.09, 1.86, 0.86, c.body, sx * (w / 2 - 0.05), 0.93, 0, { r: 0.03 }));
    const ys = [0.22, 0.75, 1.28];
    for (const y of ys) {
      g.add(rbox(w - 0.14, 0.05, 0.74, c.board, 0, y, -0.02, { r: 0.02 }));
      g.add(rbox(w - 0.14, 0.08, 0.04, c.trim, 0, y + 0.01, 0.36, { r: 0.015 }));
      rows.push({ y: y + 0.025, z: 0.12, x0: xr[0], x1: xr[1] });
    }
    g.add(rbox(w + 0.06, 0.12, 0.94, c.trim, 0, 1.9, 0));
    h = 1.96;
  } else if (type === 'table') {
    g.add(rbox(w - 0.06, 0.08, 0.9, '#c9e4b8', 0, 0.76, 0, { r: 0.03 }));
    g.add(rbox(w * 0.55, 0.02, 0.62, '#f4a28c', 0, 0.81, 0.02, { r: 0.01, noInk: true }));
    g.add(rbox(w - 0.1, 0.3, 0.86, '#c9e4b8', 0, 0.6, 0, { r: 0.04 }));   // the cloth hanging down
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.04, 0.04, 0.48, '#b98557', sx * (w / 2 - 0.16), 0.24, sz * 0.32));
    rows.push({ y: 0.82, z: 0.05, x0: xr[0], x1: xr[1] });
    h = 1.05;
  } else if (type === 'candy') {
    g.add(rbox(w - 0.04, 0.52, 0.88, '#f7a8b8', 0, 0.26, 0));
    g.add(rbox(w - 0.04, 0.06, 0.9, '#9ed9c0', 0, 0.54, 0, { r: 0.02 }));
    g.add(rbox(w - 0.04, 0.42, 0.44, '#f7a8b8', 0, 0.78, -0.22));
    g.add(rbox(w - 0.04, 0.06, 0.46, '#9ed9c0', 0, 1.0, -0.22, { r: 0.02 }));
    rows.push({ y: 0.57, z: 0.18, x0: xr[0], x1: xr[1] }, { y: 1.03, z: -0.22, x0: xr[0], x1: xr[1] });
    g.add(cyl(0.025, 0.025, 0.9, '#ffffff', w / 2 - 0.1, 1.45, -0.3));
    const pop = cyl(0.2, 0.2, 0.06, '#ffb3c7', w / 2 - 0.1, 1.95, -0.3); pop.rotation.x = Math.PI / 2; g.add(pop);
    const pop2 = cyl(0.1, 0.1, 0.07, '#9ed9c0', w / 2 - 0.1, 1.95, -0.27); pop2.rotation.x = Math.PI / 2; g.add(pop2);
    h = 1.25;
  } else if (type === 'cooler' || type === 'fridge') {
    const body = type === 'cooler' ? '#e8f4fb' : '#fbf6ea', head = type === 'cooler' ? '#5fb3e6' : '#78c2a4';
    g.add(rbox(w - 0.02, 1.95, 0.1, body, 0, 0.975, -0.39));
    g.add(rbox(w - 0.22, 1.6, 0.04, '#cfe6f2', 0, 1.0, -0.32, { noInk: true }));
    for (const sx of [-1, 1]) g.add(rbox(0.1, 1.95, 0.88, body, sx * (w / 2 - 0.05), 0.975, 0));
    g.add(rbox(w - 0.02, 0.14, 0.88, body, 0, 0.07, 0));
    for (const y of [0.28, 0.8, 1.32]) {
      g.add(rbox(w - 0.2, 0.04, 0.62, '#dfeff7', 0, y, 0.02, { r: 0.015, noInk: true }));
      rows.push({ y: y + 0.02, z: 0.12, x0: xr[0] + 0.05, x1: xr[1] - 0.05 });
    }
    const glass = rbox(w - 0.16, 1.62, 0.03, '#cfefff', 0, 1.0, 0.44, { mat: new THREE.MeshBasicMaterial({ color: '#cfefff', transparent: true, opacity: 0.18, depthWrite: false }) });
    g.add(glass);
    g.add(rbox(w - 0.02, 0.24, 0.92, head, 0, 1.92, 0.01));
    g.add(rbox(w - 0.36, 0.05, 0.02, '#ffffff', 0, 1.92, 0.47, { noInk: true }));
    h = 2.04;
  } else if (type === 'produce') {
    g.add(rbox(w - 0.04, 0.52, 0.8, '#b98557', 0, 0.26, 0));
    const c1 = rbox(w - 0.1, 0.16, 0.42, '#d8a066', 0, 0.6, 0.16); c1.rotation.x = 0.2; g.add(c1);
    g.add(rbox(w - 0.1, 0.5, 0.4, '#b98557', 0, 0.66, -0.2));
    const c2 = rbox(w - 0.1, 0.16, 0.42, '#d8a066', 0, 0.96, -0.2); c2.rotation.x = 0.2; g.add(c2);
    rows.push({ y: 0.66, z: 0.16, x0: xr[0], x1: xr[1] }, { y: 1.02, z: -0.2, x0: xr[0], x1: xr[1] });
    for (const sx of [-1, 1]) g.add(cyl(0.03, 0.03, 1.7, '#ffffff', sx * (w / 2 - 0.06), 0.85, 0.36));
    const stripes = canvasTex('awning', 128, 32, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#f28b82'; c.fillRect(i * 16, 0, 16, 32); } });
    const aw = rbox(w + 0.12, 0.07, 0.62, '#ffffff', 0, 1.74, 0.24, { mat: toon('#ffffff', { map: stripes }) }); aw.rotation.x = 0.3; g.add(aw);
    h = 1.8;
  } else if (type === 'freezer') {
    g.add(rbox(w - 0.04, 0.72, 0.86, '#eef6fb', 0, 0.36, 0));
    g.add(rbox(w - 0.14, 0.03, 0.74, '#bfe6ff', 0, 0.71, 0, { noInk: true }));
    g.add(rbox(w - 0.04, 0.07, 0.06, '#8fd3ff', 0, 0.75, 0.42, { r: 0.02 }));
    g.add(rbox(w - 0.04, 0.07, 0.06, '#8fd3ff', 0, 0.75, -0.42, { r: 0.02 }));
    g.add(rbox(0.5, 0.12, 0.02, '#cfd8de', w / 2 - 0.4, 0.2, 0.44, { noInk: true }));
    rows.push({ y: 0.72, z: 0.18, x0: xr[0], x1: xr[1] }, { y: 0.72, z: -0.18, x0: xr[0], x1: xr[1] });
    h = 1.0;
  }
  return { group: bake(g), rows, h };
}

// ---------------------------------------------------------------- decor
export function buildDecorModel(type) {
  const g = new THREE.Group(), w = D.DECOR[type].w;
  if (type === 'plant') {
    g.add(cyl(0.2, 0.15, 0.34, '#d98b5f', 0, 0.17, 0));
    for (const [x, y, z, r] of [[0, 0.62, 0, 0.27], [-0.17, 0.5, 0.06, 0.19], [0.16, 0.52, -0.04, 0.2], [0.02, 0.86, 0.02, 0.19]]) g.add(ball(r, '#7fbf6a', x, y, z));
  } else if (type === 'flowers') {
    g.add(cyl(0.16, 0.12, 0.26, '#f2c46d', 0, 0.13, 0));
    g.add(ball(0.16, '#8fcf7a', 0, 0.34, 0, { noInk: true }));
    for (const [x, z, c] of [[-0.09, 0.05, '#ff8fab'], [0.09, 0.04, '#ffd166'], [0, -0.08, '#b79be0'], [0.02, 0.1, '#ffffff']]) g.add(ball(0.065, c, x, 0.47, z));
  } else if (type === 'rug') {
    const r = new THREE.Mesh(cachedGeo('disc', () => new THREE.CircleGeometry(0.5, 32)), toon('#f6b8a8'));
    r.rotation.x = -Math.PI / 2; r.scale.set(w * 0.95, 0.95, 1); r.position.y = 0.012; g.add(r);
    const r2 = new THREE.Mesh(cachedGeo('disc', () => new THREE.CircleGeometry(0.5, 32)), toon('#ffe0cc'));
    r2.rotation.x = -Math.PI / 2; r2.scale.set(w * 0.7, 0.68, 1); r2.position.y = 0.016; g.add(r2);
  } else if (type === 'lamp') {
    g.add(cyl(0.18, 0.2, 0.06, '#4a3b32', 0, 0.03, 0));
    g.add(cyl(0.025, 0.025, 1.5, '#4a3b32', 0, 0.78, 0));
    g.add(cyl(0.12, 0.28, 0.32, '#ffcf8a', 0, 1.6, 0, { mat: toon('#ffcf8a', { emissive: '#7a4a10' }) }));
  } else if (type === 'bench') {
    g.add(rbox(w - 0.2, 0.09, 0.44, '#c58f5a', 0, 0.42, 0.05));
    g.add(rbox(w - 0.2, 0.36, 0.07, '#c58f5a', 0, 0.68, -0.16));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(0.07, 0.4, 0.07, '#8a5a35', sx * (w / 2 - 0.2), 0.2, sz * 0.15 + 0.05, { r: 0.02 }));
    g.add(rbox(0.36, 0.12, 0.32, '#f7a8b8', -0.35, 0.53, 0.05));
  } else if (type === 'gumball') {
    g.add(cyl(0.16, 0.2, 0.5, '#e8625a', 0, 0.25, 0));
    g.add(cyl(0.2, 0.2, 0.06, '#e8625a', 0, 0.53, 0));
    g.add(ball(0.24, '#dff4ff', 0, 0.8, 0, { mat: new THREE.MeshBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: 0.35, depthWrite: false }), noInk: true }));
    for (let i = 0; i < 9; i++) g.add(ball(0.05, ['#ff8fab', '#ffd166', '#8fcfb5', '#b79be0'][i % 4], Math.cos(i * 2.1) * 0.12, 0.66 + (i % 3) * 0.07, Math.sin(i * 2.1) * 0.1, { noInk: true }));
    g.add(cyl(0.05, 0.05, 0.06, '#e8625a', 0, 1.06, 0));
  } else if (type === 'jukebox') {
    g.add(rbox(0.7, 1.1, 0.5, '#8b5cf6', 0, 0.55, 0));
    const top = cyl(0.35, 0.35, 0.5, '#a78bfa', 0, 1.1, 0); top.rotation.x = Math.PI / 2; g.add(top);
    ['#ffd166', '#ff8fab', '#7ec4cf'].forEach((c, i) => g.add(rbox(0.55 - i * 0.1, 0.05, 0.02, c, 0, 0.35 + i * 0.18, 0.26, { noInk: true, mat: toon(c, { emissive: c }) })));
  } else if (type === 'tank') {
    g.add(rbox(w - 0.1, 0.6, 0.6, '#8a5a35', 0, 0.3, 0));
    g.add(rbox(w - 0.15, 0.7, 0.55, '#7fd4ff', 0, 0.96, 0, { mat: new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.45, depthWrite: false }) }));
    g.add(rbox(w - 0.1, 0.06, 0.6, '#5b3b22', 0, 1.33, 0));
    for (let i = 0; i < 3; i++) { const f = ball(0.07, ['#ff9f5a', '#ffd166', '#8fcfb5'][i], -0.5 + i * 0.5, 0.85 + (i % 2) * 0.2, 0.05); f.scale.set(1.6, 1, 0.6); f.userData.fish = i; g.add(f); }
  }
  g.add(blobShadow(w * 0.8, 0.5));
  return bake(g);
}

// ---------------------------------------------------------------- the till counter and props
export function buildCounter() {
  const g = new THREE.Group();
  g.add(rbox(1.45, 0.86, 0.8, '#e9b983', 0, 0.43, 0));
  g.add(rbox(1.5, 0.07, 0.86, '#8fcfb5', 0, 0.88, 0, { r: 0.025 }));
  g.add(rbox(0.9, 0.03, 0.56, '#3d3a44', 0.22, 0.93, 0.02, { r: 0.012, noInk: true }));   // the belt
  for (let i = 0; i < 5; i++) g.add(rbox(0.02, 0.031, 0.54, '#55515e', -0.14 + i * 0.18, 0.935, 0.02, { noInk: true, r: 0.005 }));
  g.add(rbox(0.3, 0.16, 0.26, '#5a5f6b', -0.5, 0.99, -0.18));   // the register, low at the back corner
  g.add(rbox(0.24, 0.16, 0.03, '#d9f5e8', -0.5, 1.15, -0.26, { r: 0.015 }));
  g.add(rbox(0.15, 0.06, 0.22, '#4a4f5a', -0.36, 0.95, 0.24, { r: 0.02 }));   // the card machine
  return { group: bake(g), top: 0.92 };
}
export function buildBox(w = 0.42, h = 0.34, d = 0.36) {
  const g = new THREE.Group();
  g.add(rbox(w, h, d, '#d9a46c', 0, h / 2, 0, { r: 0.025 }));
  g.add(rbox(w + 0.005, 0.03, d * 0.3, '#f3d9a6', 0, h + 0.002, 0, { noInk: true, r: 0.01 }));   // the tape
  return bake(g);
}
export function buildPallet() {
  const g = new THREE.Group();
  for (const z of [-0.3, 0, 0.3]) g.add(rbox(0.95, 0.05, 0.16, '#c9a27c', 0, 0.13, z, { r: 0.01 }));
  for (const x of [-0.38, 0, 0.38]) g.add(rbox(0.1, 0.1, 0.8, '#a9825a', x, 0.05, 0, { r: 0.01 }));
  return bake(g);
}
export function buildBasket(c = '#e8625a') {
  const g = new THREE.Group();
  g.add(rbox(0.38, 0.2, 0.26, c, 0, 0.1, 0, { r: 0.03 }));
  g.add(rbox(0.3, 0.02, 0.18, '#ffffff', 0, 0.205, 0, { noInk: true, r: 0.008 }));
  const handle = new THREE.Mesh(cachedGeo('handle', () => new THREE.TorusGeometry(0.12, 0.014, 6, 16, Math.PI)), toon(c));
  handle.position.y = 0.2; g.add(handle);
  return bake(g);
}
export function buildBasketStack() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const b = buildBasket(); b.position.y = i * 0.09; b.rotation.y = (i % 2) * 0.08; g.add(b); }
  return bake(g);
}
export function buildCatBed() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(cachedGeo('bed', () => new THREE.TorusGeometry(0.36, 0.1, 10, 24)), toon('#e8a0b4'));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.1; ink(ring, ring.geometry, new THREE.Vector3(1.03, 1.03, 1.15)); g.add(ring);
  g.add(cyl(0.36, 0.36, 0.06, '#fff1f4', 0, 0.05, 0, { noInk: true }));
  return bake(g);
}
export function buildBowl() {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.11, 0.1, '#6fb7d8', 0, 0.05, 0));
  const food = cyl(0.13, 0.13, 0.02, '#c98a4a', 0, 0.09, 0, { noInk: true }); food.userData.food = true; g.add(food);
  return g;
}
export function buildBag() {
  const g = new THREE.Group();
  g.add(rbox(0.32, 0.4, 0.2, '#d6ad7b', 0, 0.2, 0, { r: 0.02 }));
  return g;
}

// ---------------------------------------------------------------- chibi characters
const faceTex = (eye, blush) => canvasTex('face:' + eye + blush, 128, 128, (g) => {
  g.fillStyle = eye;
  for (const x of [40, 88]) { g.beginPath(); g.ellipse(x, 66, 9, 13, 0, 0, 7); g.fill(); }
  g.fillStyle = '#ffffff'; for (const x of [43, 91]) { g.beginPath(); g.arc(x, 60, 3.6, 0, 7); g.fill(); }
  if (blush) { g.fillStyle = 'rgba(255,140,150,.45)'; for (const x of [26, 102]) { g.beginPath(); g.ellipse(x, 86, 11, 6, 0, 0, 7); g.fill(); } }
  g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(64, 84, 8, 0.2, Math.PI - 0.2); g.stroke();
});
const FACE_GEO = new THREE.PlaneGeometry(1, 1);
// spec: { skin, hair, hairStyle: 'short'|'pony'|'bun'|'long'|'none', shirt, pants, shoes, apron?, hat?: {c, kind:'beanie'|'cap'}, tie?, glasses?, scale, eye }
export class Chibi {
  constructor(spec) {
    this.spec = spec;
    const S = spec, root = new THREE.Group();
    this.root = root;
    root.add(blobShadow(0.7, 0.42));
    const body = new THREE.Group(); root.add(body); this.body = body;
    body.scale.setScalar(S.scale || 1);
    // legs (pivot at the hip)
    this.legs = [-1, 1].map((sx) => {
      const p = new THREE.Group(); p.position.set(sx * 0.1, 0.36, 0); body.add(p);
      const parts = new THREE.Group();
      parts.add(cyl(0.075, 0.07, 0.28, S.pants, 0, -0.16, 0, { seg: 12 }));
      parts.add(rbox(0.13, 0.08, 0.2, S.shoes || '#6b4a3a', 0, -0.32, 0.03, { r: 0.035 }));
      p.add(bake(parts));
      return p;
    });
    // torso, apron, tie (one baked piece)
    const torso = new THREE.Group();
    torso.add(cyl(0.19, 0.23, 0.4, S.shirt, 0, 0.56, 0, { seg: 16 }));
    torso.add(ball(0.205, S.shirt, 0, 0.74, 0, { noInk: true }));
    if (S.apron) { torso.add(rbox(0.3, 0.36, 0.03, S.apron, 0, 0.52, 0.205, { r: 0.012 })); torso.add(rbox(0.16, 0.1, 0.03, S.apron, 0, 0.73, 0.18, { r: 0.012, noInk: true })); }
    if (S.tie) torso.add(rbox(0.06, 0.22, 0.03, S.tie, 0, 0.62, 0.215, { r: 0.01 }));
    body.add(bake(torso));
    // arms (pivot at the shoulder)
    this.arms = [-1, 1].map((sx) => {
      const p = new THREE.Group(); p.position.set(sx * 0.24, 0.72, 0); body.add(p);
      const parts = new THREE.Group();
      parts.add(cyl(0.06, 0.055, 0.26, S.shirt, 0, -0.13, 0, { seg: 10 }));
      parts.add(ball(0.06, S.skin, 0, -0.28, 0));
      p.add(bake(parts));
      return p;
    });
    // the head: a big round head, a painted face, hair
    const head = new THREE.Group(); head.position.y = 1.08; body.add(head); this.head = head;
    const headParts = head;   // baked below, once everything on the head is built
    const R = 0.3;
    head.add(ball(R, S.skin));
    const face = new THREE.Mesh(FACE_GEO, new THREE.MeshBasicMaterial({ map: faceTex(S.eye || '#4a3326', true), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    face.scale.set(0.42, 0.42, 1); face.position.set(0, -0.02, R * 0.94); face.raycast = noRay; head.add(face);
    const hairMat = toon(S.hair);
    if (S.hairStyle !== 'none') {
      const cap = new THREE.Mesh(cachedGeo('haircap', () => new THREE.SphereGeometry(R * 1.07, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), hairMat);
      cap.rotation.x = -0.32; ink(cap, cap.geometry, new THREE.Vector3(1.05, 1.05, 1.05)); head.add(cap);
      const back = new THREE.Mesh(cachedGeo('hairback', () => new THREE.SphereGeometry(R * 1.06, 20, 12, Math.PI, Math.PI, 0, Math.PI * 0.78)), hairMat);
      head.add(back);
      if (S.hairStyle === 'pony') { head.add(ball(0.12, S.hair, 0, 0.05, -0.34)); head.add(cyl(0.07, 0.04, 0.3, S.hair, 0, -0.14, -0.38, { seg: 10 })); }
      if (S.hairStyle === 'bun') head.add(ball(0.13, S.hair, 0, 0.3, -0.12));
      if (S.hairStyle === 'long') { const l = rbox(0.5, 0.42, 0.12, S.hair, 0, -0.16, -0.22, { r: 0.05 }); head.add(l); }
    }
    if (S.hat) {
      if (S.hat.kind === 'beanie') { head.add(new THREE.Mesh(cachedGeo('beanie', () => new THREE.SphereGeometry(R * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46)), toon(S.hat.c))); head.add(ball(0.06, '#ffffff', 0, R * 1.1, 0)); }
      else { head.add(new THREE.Mesh(cachedGeo('capdome', () => new THREE.SphereGeometry(R * 1.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)), toon(S.hat.c))); head.add(rbox(0.36, 0.03, 0.2, S.hat.c, 0, 0.12, 0.3, { r: 0.012 })); }
    }
    if (S.glasses) for (const x of [-0.1, 0.1]) { const r = new THREE.Mesh(cachedGeo('lens', () => new THREE.TorusGeometry(0.06, 0.012, 6, 16)), toon(INK)); r.position.set(x, -0.0, R * 0.98); head.add(r); }
    const baked = bake(headParts); head.clear(); head.add(baked);
    this.h = 1.42 * (S.scale || 1);
    // props
    this.box = buildBox(0.36, 0.28, 0.3); this.box.visible = false; this.box.position.set(0, 0.5, 0.3); body.add(this.box);
    this.basket = buildBasket(); this.basket.visible = false; this.basket.scale.setScalar(0.85); this.basket.position.set(0.26, 0.28, 0.06); body.add(this.basket);
    this.yaw = 0; this.phase = 0; this.t = Math.random() * 6; this.amt = 0;
  }
  // o: { moving, speed (tiles/s), yaw (radians, 0 = facing the camera), carry, basket, reach }
  update(dt, o) {
    this.t += dt;
    let d = o.yaw - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * 10);
    this.root.rotation.y = this.yaw;
    this.amt += ((o.moving ? 1 : 0) - this.amt) * Math.min(1, dt * 8);
    if (o.moving) this.phase += dt * (5 + (o.speed || 2) * 2.2);
    const s = Math.sin(this.phase) * this.amt;
    this.legs[0].rotation.x = s * 0.6; this.legs[1].rotation.x = -s * 0.6;
    const carry = !!o.carry;
    this.arms[0].rotation.x = carry ? -1.25 : -s * 0.5; this.arms[1].rotation.x = carry ? -1.25 : s * 0.5;
    this.arms[0].rotation.z = -0.08; this.arms[1].rotation.z = 0.08;
    if (o.reach && !carry) this.arms[1].rotation.x = -1.6 - Math.sin(this.t * 3) * 0.15;
    const breath = Math.sin(this.t * 2.2) * (1 - this.amt);
    this.body.position.y = Math.abs(Math.sin(this.phase)) * 0.05 * this.amt;
    this.body.rotation.x = 0.06 * this.amt;
    this.head.rotation.z = Math.sin(this.phase * 0.5) * 0.04 * this.amt;
    this.head.position.y = 1.08 + breath * 0.008;
    this.box.visible = carry;
    this.basket.visible = !!o.basket && !carry;
  }
}
// Who looks like what: the player (from the creator), customers (by kind, varied), staff (role colours).
export function playerSpec(L, color) {
  const boy = L && L.body === 'boy';
  return { skin: SKIN[L && L.skin != null ? L.skin : 1], hair: (L && L.hairColor) || HAIR_COLORS[0], hairStyle: boy ? 'short' : 'pony',
    shirt: (L && L.shirt) || '#fff7ee', pants: '#5b6b8a', apron: (L && L.apron) || color || '#ff8fab', eye: (L && L.eye) || '#5a3d2e' };
}
const CUST_KINDS = {
  beanie:  (n) => ({ hairStyle: 'short', shirt: ['#7f9cc4', '#c48f6f', '#8fb9a0'][n % 3], pants: '#4a5468', hat: { kind: 'beanie', c: ['#e8775a', '#f2c46d', '#7fb3e0'][n % 3] } }),
  kid:     (n) => ({ hairStyle: n % 2 ? 'pony' : 'short', shirt: ['#ffd166', '#9fd36b', '#ff8fab'][n % 3], pants: '#5b6b8a', scale: 0.78 }),
  office:  (n) => ({ hairStyle: 'short', shirt: '#f4f4f8', pants: '#3d4456', tie: ['#e8625a', '#5fb3e6'][n % 2], glasses: n % 3 === 0 }),
  mum:     (n) => ({ hairStyle: 'long', shirt: ['#f7a8b8', '#b79be0', '#8fcfb5'][n % 3], pants: '#6b5a8a' }),
  grandma: (n) => ({ hairStyle: 'bun', hair: '#d9d4cf', shirt: ['#b98361', '#9fb8d9'][n % 2], pants: '#7a6a5a', glasses: true, scale: 0.94 }),
  raincoat: () => ({ hairStyle: 'none', shirt: '#ffd166', pants: '#4a5468', hat: { kind: 'beanie', c: '#ffd166' } }),
};
export function customerSpec(kind, n) {
  const base = { skin: SKIN[n % SKIN.length], hair: HAIR_COLORS[(n * 3) % HAIR_COLORS.length], eye: '#4a3326', shoes: '#6b4a3a' };
  return { ...base, ...(CUST_KINDS[kind] || CUST_KINDS.beanie)(n) };
}
export function staffSpec(role, color) {
  return { skin: SKIN[(role.length * 7) % SKIN.length], hair: HAIR_COLORS[(role.length * 5) % HAIR_COLORS.length], hairStyle: role.length % 2 ? 'short' : 'pony',
    shirt: '#fff7ee', pants: '#4a5468', apron: color, hat: { kind: 'cap', c: color }, eye: '#4a3326' };
}

// ---------------------------------------------------------------- Mochi
export class Cat {
  constructor() {
    const root = new THREE.Group(); this.root = root;
    root.add(blobShadow(0.6, 0.34));
    const b = new THREE.Group(); root.add(b); this.b = b;
    const fur = '#f2a85a';
    this.torso = ball(0.17, fur, 0, 0.2, 0); this.torso.scale.set(1, 0.85, 1.5); b.add(this.torso);
    this.headG = new THREE.Group(); this.headG.position.set(0, 0.36, 0.22); b.add(this.headG);
    this.headG.add(ball(0.15, fur));
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(cachedGeo('ear', () => new THREE.ConeGeometry(0.05, 0.09, 8)), toon(fur)); e.position.set(sx * 0.08, 0.13, 0); this.headG.add(e); }
    const face = new THREE.Mesh(FACE_GEO, new THREE.MeshBasicMaterial({ map: faceTex('#3a2a20', false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    face.scale.set(0.2, 0.2, 1); face.position.set(0, -0.01, 0.145); face.raycast = noRay; this.headG.add(face);
    this.tail = cyl(0.03, 0.025, 0.32, fur, 0, 0.3, -0.3, { seg: 8 }); this.tail.rotation.x = -0.6; b.add(this.tail);
    this.legs = [[-0.08, 0.12], [0.08, 0.12], [-0.08, -0.12], [0.08, -0.12]].map(([x, z]) => { const l = cyl(0.035, 0.035, 0.14, fur, x, 0.07, z, { seg: 8 }); b.add(l); return l; });
    this.t = 0; this.yaw = 0;
  }
  // pose: 'walk' | 'sit' | 'nap'
  update(dt, pose, yaw) {
    this.t += dt;
    let d = yaw - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * 8); this.root.rotation.y = this.yaw;
    const nap = pose === 'nap', sit = pose === 'sit', walk = pose === 'walk';
    this.b.position.y = nap ? -0.1 : walk ? Math.abs(Math.sin(this.t * 12)) * 0.02 : 0;
    this.torso.scale.set(nap ? 1.25 : 1, nap ? 0.6 : 0.85, nap ? 1.25 : 1.5);
    this.headG.position.set(0, nap ? 0.2 : sit ? 0.42 : 0.36, nap ? 0.18 : 0.2);
    this.legs.forEach((l, i) => { l.visible = !nap; l.rotation.x = walk ? Math.sin(this.t * 12 + (i % 2) * Math.PI) * 0.5 : 0; });
    this.tail.rotation.x = -0.6 + Math.sin(this.t * 2) * 0.25;
  }
}
