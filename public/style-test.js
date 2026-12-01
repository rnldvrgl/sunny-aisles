// M1 style test: one corner of the shop in the new look. Not part of the game; open /style-test.html.
// Fixed-yaw orthographic camera at ~46° pitch, flat inked 3D sets (flat3d.js), and chibi sprite sheets
// (chibi.js) on upright quads so depth sorting against fixtures is exact.
import * as THREE from 'three';
import { Kit, topOf } from './flat3d.js';
import { CW, CH, INK, POSES, FPS, PROPS, PW, PH, bakeSheet, frameRect, mix } from './chibi.js';
import { createDebugOverlay } from './debug.js';

const PITCH = THREE.MathUtils.degToRad(46);
const VIEW_H = 8.5;            // world units visible vertically at zoom 1 (landscape)
const CHAR_H = 1.55;           // how tall a character looks on screen, in world units
const SPEED = 1.7;
const ROOM = { w: 10, d: 7 };

// ---------------------------------------------------------------- renderer + camera
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor('#f6e3c4');
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera();
const target = new THREE.Vector3(ROOM.w / 2, 0, ROOM.d / 2 - 0.3);
let zoom = 1;

function placeCamera() {
  const dir = new THREE.Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
  camera.position.copy(target).addScaledVector(dir, 30);
  camera.lookAt(target);
}
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h, false);
  const vh = Math.max(VIEW_H, 9.5 / a) / zoom;   // portrait phones: fit the room's width
  camera.left = -vh * a / 2; camera.right = vh * a / 2; camera.top = vh / 2; camera.bottom = -vh / 2;
  camera.near = 0.1; camera.far = 100;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// pan (one pointer) and zoom (wheel, two-pointer pinch)
const ptrs = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
canvas.addEventListener('pointerup', (e) => { ptrs.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (ptrs.size === 1) {
    const perPx = (camera.top - camera.bottom) / camera.zoom / innerHeight;
    target.x -= (e.clientX - p.x) * perPx;
    target.z -= (e.clientY - p.y) * perPx / Math.sin(PITCH);
    target.x = THREE.MathUtils.clamp(target.x, 0, ROOM.w); target.z = THREE.MathUtils.clamp(target.z, 0, ROOM.d);
    placeCamera();
  }
  p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) setZoom(zoom * d / pinch);
    pinch = d;
  }
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
function setZoom(z) { zoom = THREE.MathUtils.clamp(z, 0.7, 2.6); resize(); }

// ---------------------------------------------------------------- floor + shadows
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const a = '#fbeccd', b = '#f3dcb2', grout = '#dcbf90';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? b : a; g.fillRect(i * 128, j * 128, 128, 128); }
  g.fillStyle = grout; for (const p of [0, 128]) { g.fillRect(p, 0, 4, 256); g.fillRect(0, p, 256, 4); }
  g.fillStyle = 'rgba(255,255,255,.5)';
  for (const [x, y] of [[14, 14], [142, 142]]) { g.beginPath(); g.roundRect(x, y, 30, 7, 4); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ROOM.w / 2, ROOM.d / 2);
  t.anisotropy = 4;
  return t;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshBasicMaterial({ map: floorTexture(), depthWrite: false }));
floor.rotation.x = -Math.PI / 2; floor.position.set(ROOM.w / 2, 0, ROOM.d / 2); floor.renderOrder = -2;
scene.add(floor);

// Soft blob shadows: one shared texture, lavender-brown, drawn before everything that stands.
const SHADOW_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 8, 32, 32, 32);
  grd.addColorStop(0, 'rgba(70,45,80,.34)'); grd.addColorStop(0.7, 'rgba(70,45,80,.22)'); grd.addColorStop(1, 'rgba(70,45,80,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const SHADOW_MAT = new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, depthWrite: false });
const SHADOW_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function shadow(x, z, w, d) {
  const m = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  m.position.set(x, 0.005, z); m.scale.set(w, 1, d); m.renderOrder = -1;
  scene.add(m); return m;
}

// ---------------------------------------------------------------- the shop corner (one Kit = 2 draw calls)
const C = {
  wall: '#ffd6b0', wainscot: '#9fd8c8', trim: '#e7895f', wood: '#d98f5a', cream: '#fff1d6',
  shelf: '#ff9a7a', fridge: '#d9f1f2', glass: '#a9dcef', counter: '#e9a66b', till: '#6e7fa8',
};
const PRODUCTS = ['#ff6b6b', '#ffd166', '#6cc4a1', '#7aa7f0', '#c38cf2', '#ff9f43', '#f78fb3', '#fff4d6'];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const kit = new Kit();
// back wall with a mint wainscot, a trim line and a window
kit.box(ROOM.w / 2, 0, -0.15, ROOM.w + 0.3, 2.6, 0.3, C.wall);
kit.box(ROOM.w / 2, 0, 0.02, ROOM.w, 0.95, 0.06, C.wainscot);
kit.box(ROOM.w / 2, 0.95, 0.04, ROOM.w, 0.1, 0.1, C.trim);
kit.box(ROOM.w / 2, 2.6, -0.15, ROOM.w + 0.4, 0.14, 0.42, C.trim);
kit.box(2.2, 1.3, 0.02, 1.8, 1.0, 0.06, C.cream);
kit.box(2.2, 1.38, 0.05, 1.56, 0.84, 0.04, '#bfe7f5', { outline: false });
kit.box(2.2, 1.38, 0.08, 0.08, 0.84, 0.04, C.cream, { outline: false });
// left side wall (only its top shows from this camera)
kit.box(-0.15, 0, ROOM.d / 2 - 0.15, 0.3, 1.1, ROOM.d + 0.3, C.wall);

// wooden shelf with three rows of goods
function shelf(cx, cz, w = 2.6, d = 0.8, h = 1.6) {
  kit.box(cx, 0, cz - d / 2 + 0.05, w, h, 0.1, C.cream);                  // back panel
  for (const sx of [-1, 1]) kit.box(cx + sx * (w / 2 - 0.05), 0, cz, 0.1, h, d, C.shelf);
  kit.box(cx, 0, cz, w - 0.2, 0.14, d, C.shelf);                          // kick plate
  kit.box(cx, h - 0.1, cz, w + 0.06, 0.12, d + 0.06, C.cream, { front: C.shelf });   // top
  for (const y of [0.14, 0.62, 1.1]) {
    kit.box(cx, y, cz + 0.02, w - 0.2, 0.06, d - 0.08, C.wood);
    let x = cx - w / 2 + 0.18;
    while (x < cx + w / 2 - 0.3) {
      const col = PRODUCTS[Math.floor(rnd() * PRODUCTS.length)], tall = 0.22 + rnd() * 0.18;
      if (rnd() < 0.45) { kit.cyl(x + 0.1, y + 0.06, cz + 0.12, 0.1, tall, col); x += 0.25; }
      else { const bw = 0.2 + rnd() * 0.14; kit.box(x + bw / 2, y + 0.06, cz + 0.12, bw, tall + 0.05, 0.3, col); x += bw + 0.06; }
    }
  }
  shadow(cx + 0.1, cz + 0.15, w + 0.7, d + 0.8);
}
shelf(3.0, 3.2);

// drinks fridge against the back wall
function fridge(cx, cz, w = 1.6, d = 0.9, h = 2.1) {
  kit.box(cx, 0, cz, w, h, d, C.fridge);
  kit.box(cx, h - 0.42, cz + d / 2 + 0.01, w - 0.2, 0.32, 0.04, '#ff8fab');   // sign band
  kit.box(cx, 0.12, cz + d / 2 + 0.01, w - 0.2, h - 0.66, 0.04, '#5b6f8f');   // dark interior
  for (const y of [0.2, 0.68, 1.12]) {
    for (let i = 0; i < 5; i++) kit.cyl(cx - w / 2 + 0.28 + i * 0.26, y, cz + d / 2 + 0.06, 0.09, 0.34, PRODUCTS[(i + Math.round(y * 10)) % PRODUCTS.length], { outline: true, seg: 10 });
  }
  // glass glints over the goods: no outline, just pale stripes
  kit.box(cx - 0.35, 0.3, cz + d / 2 + 0.2, 0.08, 1.0, 0.02, '#ffffff', { outline: false, front: '#ffffff', top: '#ffffff', side: '#ffffff' });
  kit.box(cx - 0.2, 0.5, cz + d / 2 + 0.2, 0.04, 0.6, 0.02, '#ffffff', { outline: false, front: '#ffffff', top: '#ffffff', side: '#ffffff' });
  kit.box(cx + w / 2 - 0.12, 0.6, cz + d / 2 + 0.22, 0.06, 0.5, 0.06, '#c0c7d6');   // handle
  shadow(cx + 0.1, cz + 0.2, w + 0.7, d + 0.8);
}
fridge(7.4, 0.55);

// till counter with belt and register
function till(cx, cz) {
  kit.box(cx, 0, cz, 2.4, 0.9, 0.85, C.counter, { front: C.counter });
  kit.box(cx, 0.9, cz, 2.5, 0.08, 0.95, C.cream);
  kit.box(cx - 0.45, 0.98, cz, 1.3, 0.03, 0.6, '#4a4058', { outline: false });   // belt
  kit.box(cx + 0.75, 0.98, cz - 0.05, 0.6, 0.35, 0.5, C.till);
  kit.box(cx + 0.75, 1.33, cz - 0.15, 0.5, 0.3, 0.08, '#2f3a52');
  kit.box(cx + 0.75, 1.36, cz - 0.1, 0.42, 0.22, 0.02, '#8ff0c8', { outline: false });
  kit.box(cx, 0.32, cz + 0.43, 1.6, 0.26, 0.02, mix(C.counter, '#ffffff', 0.3), { outline: false });  // front stripe
  shadow(cx + 0.1, cz + 0.2, 3.0, 1.6);
}
till(7.2, 4.6);

scene.add(kit.build());

// Decor drawn with the character pen, on an upright quad like the characters.
function prop(name, x, z, hgt) {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  PROPS[name](c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5 }));
  m.scale.set(hgt * PW / PH, hgt / Math.cos(PITCH), 1); m.position.set(x, 0, z);
  scene.add(m); shadow(x, z, hgt * 0.55, hgt * 0.3);
}
prop('plant', 0.8, 5.9, 1.2);

// ---------------------------------------------------------------- characters
const LOOKS = {
  keeper: { skin: '#ffe3cc', hair: 1, hairColor: '#5b3a29', eye: '#3570b8', shirt: '#fff7ee', apron: '#ff8fab', acc: 'clip', cap: null },
  custA:  { skin: '#eec19a', hair: 4, hairColor: '#2d2a3a', eye: '#3b8f62', shirt: '#8fc7ff', apron: null, acc: 'glasses', cap: null },
  custB:  { skin: '#d9a47c', hair: 5, hairColor: '#e7894f', eye: '#8b5cc7', shirt: '#c9f2a6', apron: null, acc: 'bow', cap: null },
};
const sheets = {}, sheetTex = {};
for (const [k, L] of Object.entries(LOOKS)) {
  sheets[k] = bakeSheet(L);
  const t = new THREE.CanvasTexture(sheets[k]);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  sheetTex[k] = t;
}

// Upright quad, stretched so it reads CHAR_H tall through the tilted camera; bottom edge at the feet.
const QUAD = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
class Char {
  constructor(look, x, z, path) {
    this.tex = sheetTex[look].clone();
    this.mesh = new THREE.Mesh(QUAD, new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, transparent: false }));
    const h = CHAR_H / Math.cos(PITCH);
    this.mesh.scale.set(CHAR_H * CW / CH, h, 1);
    scene.add(this.mesh);
    this.shadow = shadow(x, z, 0.75, 0.42);
    this.x = x; this.z = z; this.path = path; this.wp = 0;
    this.dir = 'front'; this.mirror = false; this.t = Math.random() * 3; this.blinkIn = 2 + Math.random() * 2;
    this.pose = 'walk'; this.hold = 0;
  }
  update(dt, pose) {
    this.t += dt;
    const moving = pose === 'walk' || pose === 'carry';
    if (moving && this.path) {
      const [tx, tz] = this.path[this.wp];
      const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
      if (d < 0.05) this.wp = (this.wp + 1) % this.path.length;
      else {
        const s = Math.min(d, SPEED * dt);
        this.x += (dx / d) * s; this.z += (dz / d) * s;
        if (Math.abs(dx) > Math.abs(dz) * 0.9) { this.dir = 'side'; this.mirror = dx < 0; }
        else { this.dir = dz > 0 ? 'front' : 'back'; this.mirror = false; }
      }
    } else if (!moving) { this.dir = this.dir === 'back' ? 'front' : this.dir; }
    let show = pose, frame = Math.floor(this.t * FPS[pose]) % POSES[pose];
    if (pose === 'idle') {
      this.blinkIn -= dt;
      if (this.blinkIn < 0) { show = 'blink'; frame = 0; if (this.blinkIn < -0.14) this.blinkIn = 2.2 + Math.random() * 2.5; }
    }
    const r = frameRect(this.dir, show, frame, this.mirror);
    this.tex.offset.set(r.u, r.v); this.tex.repeat.set(r.w, r.h);
    this.mesh.position.set(this.x, 0, this.z);
    this.shadow.position.set(this.x, 0.006, this.z);
  }
}

const keeper = new Char('keeper', 5.2, 5.6, [[5.2, 5.6], [5.2, 2.3], [8.8, 2.3], [8.8, 6.2], [5.2, 6.2]]);
const custA = new Char('custA', 1.2, 2.0, [[1.2, 2.0], [1.2, 4.6], [4.6, 4.6], [4.6, 2.0]]);
const custB = new Char('custB', 3.0, 6.0);
let keeperPose = 'walk', bTimer = 0;

// ---------------------------------------------------------------- UI
const bar = document.getElementById('bar');
bar.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pose]'); if (!b) return;
  keeperPose = b.dataset.pose;
  bar.querySelectorAll('button[data-pose]').forEach((x) => x.classList.toggle('on', x === b));
});
const sheetBox = document.getElementById('sheet');
document.getElementById('btn-sheet').addEventListener('click', (e) => {
  if (!sheetBox.childElementCount) for (const c of Object.values(sheets)) sheetBox.append(c);
  sheetBox.classList.toggle('on'); e.target.classList.toggle('on');
});

// ---------------------------------------------------------------- loop
const debug = createDebugOverlay();
const world = { renderer, scene };
placeCamera(); resize();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000), interval = now - last; last = now;
  const t0 = performance.now();
  keeper.update(dt, keeperPose);
  custA.update(dt, 'walk');
  bTimer = (bTimer + dt) % 6;
  custB.update(dt, bTimer < 3.5 ? 'idle' : 'wave');
  renderer.render(scene, camera);
  debug.frame(interval, performance.now() - t0, world, null);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__style = { renderer, scene, camera, setZoom, sheets, INK, topOf };
