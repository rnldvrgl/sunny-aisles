// M1 style test (soft matte 3D): one corner of the shop in the proposed look. Not part of the game;
// open /style-test.html. Characters come from chibi3d.js (one skinned mesh each), the set from soft3d.js
// (one merged mesh). Lighting is a hemisphere fill plus one warm key light, with blob shadows: no shadow
// maps, which are the most expensive part of the current renderer on phones.
import * as THREE from 'three';
import { Kit } from './soft3d.js';
import { Chibi } from './chibi3d.js';
import { createDebugOverlay } from './debug.js';

const ROOM = { w: 10, d: 7 };
const FOV = 30, PITCH = THREE.MathUtils.degToRad(40), DIST = 17;
const SPEED = 1.5;

// ---------------------------------------------------------------- renderer, light, camera
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfeee8');
scene.add(new THREE.HemisphereLight('#fffaf2', '#f0dcc8', 2.0));
const key = new THREE.DirectionalLight('#fff1dc', 1.5);
key.position.set(-4, 9, 7);
scene.add(key);

const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 100);
const target = new THREE.Vector3(ROOM.w / 2, 0.4, ROOM.d / 2 - 0.2);
let zoom = 1;
function placeCamera() {
  const a = innerWidth / innerHeight;
  const fit = a < 1 ? 1.7 / Math.max(a, 0.45) : 1;          // portrait phones: back off to fit the width
  const d = DIST * Math.min(fit, 2.6) / zoom;
  camera.position.set(target.x, target.y + Math.sin(PITCH) * d, target.z + Math.cos(PITCH) * d);
  camera.lookAt(target);
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  placeCamera();
}
addEventListener('resize', resize);

// drag to pan, wheel / pinch to zoom (the same feel as the game)
const ptrs = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; });
const up = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) setZoom(zoom * d / pinch);
    pinch = d; return;
  }
  const perPx = 2 * camera.position.distanceTo(target) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / innerHeight;
  target.x = THREE.MathUtils.clamp(target.x - dx * perPx, 0, ROOM.w);
  target.z = THREE.MathUtils.clamp(target.z - dy * perPx / Math.sin(PITCH), 0, ROOM.d);
  placeCamera();
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
function setZoom(z) { zoom = THREE.MathUtils.clamp(z, 0.75, 2.8); placeCamera(); }

// ---------------------------------------------------------------- floor + blob shadows
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#d6eee4' : '#fdf8ee'; g.fillRect(i * 128, j * 128, 128, 128); }
  g.fillStyle = 'rgba(160,190,175,.35)'; for (const p of [0, 128]) { g.fillRect(p, 0, 2, 256); g.fillRect(0, p, 256, 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ROOM.w / 2, ROOM.d / 2); t.anisotropy = 4;
  return t;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshLambertMaterial({ map: floorTexture() }));
floor.rotation.x = -Math.PI / 2; floor.position.set(ROOM.w / 2, 0, ROOM.d / 2);
scene.add(floor);

const SHADOW_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, 'rgba(80,60,90,.38)'); grd.addColorStop(0.6, 'rgba(80,60,90,.2)'); grd.addColorStop(1, 'rgba(80,60,90,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const SHADOW_MAT = new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, depthWrite: false });
const SHADOW_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function shadow(x, z, w, d) {
  const m = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  m.position.set(x, 0.004, z); m.scale.set(w, 1, d); m.renderOrder = 1;
  scene.add(m); return m;
}

// ---------------------------------------------------------------- the shop corner (one merged mesh)
const C = {
  wall: '#fdf3e3', wainscot: '#a9d8c9', trim: '#f29e8e', shelf: '#9fd3c0', shelfBack: '#fff8ec', plank: '#f4e2c6',
  fridge: '#f2f7f5', glass: '#cfe9f2', counter: '#f6d9b0', top: '#fffaf1', sign: '#fff4e0',
};
const GOODS = ['#ff8a80', '#ffd27a', '#8fd3b6', '#8fb8f0', '#c7a2f0', '#ffb07a', '#f7a3c4', '#fff1cf'];
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const kit = new Kit();

// back wall, wainscot, trim, windows and bunting
kit.box(ROOM.w / 2, 0, -0.15, ROOM.w + 0.3, 2.8, 0.3, C.wall, 0.02);
kit.box(ROOM.w / 2, 0, 0.03, ROOM.w, 0.9, 0.06, C.wainscot, 0.02);
kit.box(ROOM.w / 2, 0.9, 0.05, ROOM.w, 0.07, 0.1, C.trim, 0.02);
for (const wx of [1.6, 4.0]) {
  kit.box(wx, 1.25, 0.03, 1.5, 1.05, 0.08, '#ffffff', 0.03);
  kit.box(wx, 1.31, 0.06, 1.34, 0.93, 0.04, C.glass, 0.02);
  kit.box(wx, 1.31, 0.09, 0.05, 0.93, 0.03, '#ffffff', 0.01);
}
for (let i = 0; i < 18; i++) {
  const x = 0.4 + i * 0.52, y = 2.45 - Math.sin((i % 6) / 5 * Math.PI) * 0.12;
  kit.cone(x, y, 0.12, 0.09, 0.18, GOODS[i % GOODS.length], Math.PI);
}
kit.box(-0.15, 0, ROOM.d / 2 - 0.15, 0.3, 1.0, ROOM.d + 0.3, C.wall, 0.02);

// shelf: mint frame, cream back, three rows of cartons and jars, a hanging label
function shelf(cx, cz, w = 2.6, d = 0.7, h = 1.7) {
  kit.box(cx, 0, cz - d / 2 + 0.06, w, h, 0.08, C.shelfBack, 0.03);
  for (const sx of [-1, 1]) kit.box(cx + sx * (w / 2 - 0.05), 0, cz, 0.1, h, d, C.shelf, 0.035);
  kit.box(cx, 0, cz, w - 0.12, 0.14, d, C.shelf, 0.03);
  kit.box(cx, h - 0.08, cz, w + 0.04, 0.1, d + 0.04, C.shelf, 0.04);
  for (const y of [0.14, 0.64, 1.12]) {
    kit.box(cx, y, cz + 0.02, w - 0.18, 0.05, d - 0.04, C.plank, 0.015);
    let x = cx - w / 2 + 0.2;
    const col = GOODS[Math.floor(rnd() * GOODS.length)];
    const jar = rnd() < 0.4;
    while (x < cx + w / 2 - 0.25) {
      if (jar) { kit.cyl(x + 0.09, y + 0.05, cz + 0.1, 0.09, 0.26, col); kit.cyl(x + 0.09, y + 0.31, cz + 0.1, 0.07, 0.05, '#ffffff'); x += 0.22; }
      else { kit.box(x + 0.1, y + 0.05, cz + 0.08, 0.2, 0.32, 0.26, col, 0.025); kit.box(x + 0.1, y + 0.17, cz + 0.215, 0.13, 0.1, 0.01, '#ffffff', 0); x += 0.24; }
    }
  }
  kit.box(cx, h + 0.02, cz + d / 2 - 0.05, 1.0, 0.24, 0.05, C.sign, 0.05);
  kit.box(cx - 0.36, h + 0.08, cz + d / 2 - 0.02, 0.12, 0.12, 0.02, C.trim, 0.05);
  shadow(cx, cz + 0.12, w + 0.6, d + 0.7);
}
shelf(3.2, 3.0);

// drinks fridge with a glass door
function fridge(cx, cz, w = 1.5, d = 0.8, h = 2.0) {
  kit.box(cx, 0, cz, w, h, d, C.fridge, 0.06);
  kit.box(cx, h - 0.34, cz + d / 2, w - 0.16, 0.24, 0.03, C.trim, 0.04);
  kit.box(cx, 0.12, cz + d / 2 - 0.02, w - 0.16, h - 0.56, 0.04, '#b8d6df', 0.03);
  for (const y of [0.18, 0.62, 1.04]) {
    kit.box(cx, y - 0.02, cz + d / 2 - 0.05, w - 0.24, 0.03, 0.12, '#ffffff', 0.01);
    for (let i = 0; i < 5; i++) kit.cyl(cx - w / 2 + 0.26 + i * 0.245, y, cz + d / 2 - 0.02, 0.075, 0.3, GOODS[(i * 3 + Math.round(y * 7)) % GOODS.length], 12);
  }
  kit.box(cx + w / 2 - 0.14, 0.5, cz + d / 2 + 0.05, 0.05, 0.6, 0.06, '#d8dde0', 0.02);   // handle
  shadow(cx, cz + 0.15, w + 0.6, d + 0.6);
}
fridge(7.6, 0.55);   // its glass pane is a separate see-through mesh, added after the kit
// till counter with belt, register and a little plant
function till(cx, cz) {
  kit.box(cx, 0, cz, 2.4, 0.86, 0.8, C.counter, 0.05);
  kit.box(cx, 0.86, cz, 2.5, 0.07, 0.9, C.top, 0.03);
  kit.box(cx - 0.45, 0.93, cz, 1.3, 0.03, 0.56, '#5a5566', 0.01);
  kit.box(cx + 0.78, 0.93, cz - 0.05, 0.55, 0.22, 0.45, '#f2f2ee', 0.05);
  kit.box(cx + 0.78, 1.15, cz - 0.18, 0.42, 0.32, 0.05, '#f2f2ee', 0.03);
  kit.box(cx + 0.78, 1.18, cz - 0.15, 0.34, 0.24, 0.02, '#a6e3c8', 0.01);
  kit.box(cx, 0.3, cz + 0.4, 2.2, 0.06, 0.02, C.trim, 0.01);
  kit.cyl(cx - 1.05, 0.93, cz - 0.2, 0.08, 0.12, '#f29e8e');
  kit.ball(cx - 1.05, 1.13, cz - 0.2, 0.11, '#86cf9a');
  shadow(cx, cz + 0.15, 3.0, 1.5);
}
till(7.0, 4.6);
// potted plant
kit.cyl(0.8, 0, 6.0, 0.22, 0.38, '#f29e8e');
kit.ball(0.8, 0.62, 6.0, 0.3, '#86cf9a'); kit.ball(0.62, 0.52, 6.05, 0.2, '#7cc48f'); kit.ball(0.98, 0.55, 6.0, 0.2, '#93d6a4');
shadow(0.8, 6.05, 0.9, 0.7);

scene.add(kit.build());
// fridge glass: a separate translucent pane
const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.42), new THREE.MeshLambertMaterial({ color: '#dff3fa', transparent: true, opacity: 0.28, depthWrite: false }));
glass.position.set(7.6, 0.83, 0.55 + 0.42); scene.add(glass);

// ---------------------------------------------------------------- characters
const LOOKS = [
  { skin: '#ffe3cc', hair: 1, hairColor: '#6a4331', eye: '#3570b8', shirt: '#fff7ee', apron: '#ff9db0', acc: 'clip', cap: null },
  { skin: '#eec19a', hair: 4, hairColor: '#2d2a3a', eye: '#3b8f62', shirt: '#8fc0f0', apron: null, acc: 'glasses', cap: null },
  { skin: '#d9a47c', hair: 5, hairColor: '#e7894f', eye: '#8b5cc7', shirt: '#c9eea6', apron: null, acc: 'bow', cap: null },
  { skin: '#f8d2b0', hair: 0, hairColor: '#f2c46d', eye: '#c85a5a', shirt: '#ffc3a0', apron: null, acc: null, cap: '#7ec4cf' },
  { skin: '#b98361', hair: 2, hairColor: '#4a2f2a', eye: '#7a4a2a', shirt: '#d7c4f2', apron: null, acc: null, cap: null },
];
class Walker {
  constructor(L, path, pose = 'walk') {
    this.c = new Chibi(L); scene.add(this.c.mesh);
    this.sh = shadow(0, 0, 0.6, 0.45);
    this.path = path; this.wp = 1; this.x = path[0][0]; this.z = path[0][1]; this.pose = pose; this.wait = 0;
  }
  update(dt, pose = this.pose) {
    let show = pose;
    if ((pose === 'walk' || pose === 'carry') && this.path.length > 1) {
      if (this.wait > 0) { this.wait -= dt; show = 'idle'; }
      else {
        const [tx, tz] = this.path[this.wp], dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
        if (d < 0.05) { this.wp = (this.wp + 1) % this.path.length; this.wait = this.browse ? 1.2 + Math.random() * 1.5 : 0; }
        else { const s = Math.min(d, SPEED * dt); this.x += (dx / d) * s; this.z += (dz / d) * s; this.c.face(Math.atan2(dx, dz), dt); }
      }
    } else this.c.face(0, dt);
    this.c.animate(show, dt);
    this.c.mesh.position.set(this.x, 0, this.z);
    this.sh.position.set(this.x, 0.004, this.z);
  }
}
const keeper = new Walker(LOOKS[0], [[5.4, 5.8], [5.4, 2.2], [8.9, 2.2], [8.9, 6.0], [5.4, 6.0]]);
const shoppers = [
  new Walker(LOOKS[1], [[1.2, 2.0], [1.2, 4.4], [4.8, 4.4], [4.8, 2.0]]),
  new Walker(LOOKS[2], [[2.2, 4.2], [4.0, 4.2], [6.0, 3.2], [6.0, 1.8], [2.2, 1.8]]),
  new Walker(LOOKS[3], [[6.2, 5.9], [6.2, 5.9]], 'idle'),
  new Walker(LOOKS[4], [[0.9, 3.0], [2.6, 5.6], [5.0, 6.4], [3.0, 4.3]]),
];
shoppers[0].browse = shoppers[1].browse = shoppers[3].browse = true;
let keeperPose = 'walk', waveT = 0;

// ---------------------------------------------------------------- UI
const bar = document.getElementById('bar');
bar.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pose]'); if (!b) return;
  keeperPose = b.dataset.pose;
  bar.querySelectorAll('button[data-pose]').forEach((x) => x.classList.toggle('on', x === b));
});
let hairStyle = LOOKS[0].hair;
document.getElementById('btn-look').addEventListener('click', () => {
  hairStyle = (hairStyle + 1) % 6;
  const L = { ...LOOKS[0], hair: hairStyle, acc: ['clip', 'bow', null, 'glasses', 'clip', 'bow'][hairStyle], cap: hairStyle === 2 ? '#ffd27a' : null };
  scene.remove(keeper.c.mesh); keeper.c.dispose();
  const old = keeper.c; keeper.c = new Chibi(L); keeper.c.facing = old.facing; scene.add(keeper.c.mesh);
});

// ---------------------------------------------------------------- loop
const debug = createDebugOverlay();
const world = { renderer, scene };
resize();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000), interval = now - last; last = now;
  const t0 = performance.now();
  keeper.update(dt, keeperPose);
  waveT = (waveT + dt) % 6;
  shoppers.forEach((w, i) => w.update(dt, i === 2 ? (waveT < 3.5 ? 'idle' : 'wave') : w.pose));
  renderer.render(scene, camera);
  debug.frame(interval, performance.now() - t0, world, null);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__style = { renderer, scene, camera, setZoom, keeper, setPose: (p) => { keeperPose = p; } };
