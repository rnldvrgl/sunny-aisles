// Procedural 3D chibi characters: a sculpted head with a painted anime face,
// hair with a real fringe and volume, rounded body, swinging limbs, cel shading
// and a soft ink outline. Built from code (no model files), shared geometry.
import * as THREE from 'three';

const INK = '#5a3d2e';
const TOON = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const mats = new Map();
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({ color, gradientMap: TOON, ...opts }));
  return mats.get(k);
}
const INK_MAT = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

// ---- shared geometry
const geos = new Map();
const cached = (k, fn) => { if (!geos.has(k)) { const g = fn(); g.computeVertexNormals(); geos.set(k, g); } return geos.get(k); };
const HEAD_R = 0.36;
// head: a sphere sculpted into a soft chibi shape (wide cheeks, small chin)
function sculptHead(g, grow = 1, jaw = 0.17) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const y = v.y / HEAD_R;
    let sx = 1.06, sy = 0.94, sz = 0.96;
    if (y < -0.25) { const t = (-y - 0.25) / 0.75; sx *= 1 - t * jaw; sz *= 1 - t * 0.08; }      // narrower chin
    if (v.z > 0 && y < 0.1 && y > -0.6) sz *= 1 + 0.05 * Math.cos((y + 0.25) * 4);                // round cheeks
    v.set(v.x * sx * grow, v.y * sy * grow, v.z * sz * grow);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const headGeo = () => cached('head', () => sculptHead(new THREE.SphereGeometry(HEAD_R, 48, 32)));
const faceGeo = () => cached('face', () => sculptHead(new THREE.SphereGeometry(HEAD_R, 48, 32), 1.008));
// hair: a slightly bigger head shell cut along a fringe line; style sets the lengths
const HAIR = {
  0: { front: 1.18, side: 2.05, back: 2.2, vol: 1.1 },             // bob
  1: { front: 1.16, side: 1.75, back: 1.85, vol: 1.08 },           // twin tails
  2: { front: 1.2, side: 1.7, back: 1.75, vol: 1.07 },             // bun
  3: { front: 1.2, side: 1.7, back: 1.85, vol: 1.07 },             // ponytail
  4: { front: 1.05, side: 1.55, back: 1.75, vol: 1.12, spiky: 1 }, // spiky
  5: { front: 1.2, side: 2.5, back: 2.75, vol: 1.1, long: 1 },     // long
  6: { front: 1.05, side: 1.5, back: 1.7, vol: 1.06 },             // short
  7: { front: 1.1, side: 1.55, back: 1.75, vol: 1.1, messy: 1 },   // messy
};
function hairGeo(style) {
  return cached('hair' + style, () => {
    const H = HAIR[style] || HAIR[0];
    const g = sculptHead(new THREE.SphereGeometry(HEAD_R, 56, 36));
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const r = v.length(), theta = Math.acos(Math.max(-1, Math.min(1, v.y / r))), phi = Math.atan2(v.z, v.x);
      const front = Math.max(0, Math.sin(phi));                       // 1 at the face, 0 at the sides/back
      const back = Math.max(0, -Math.sin(phi));
      let limit = H.side + (H.back - H.side) * back - (H.side - H.front) * Math.pow(front, 1.5);
      if (front > 0.3) limit += 0.11 * Math.abs(Math.sin(phi * 7)) * front;     // fringe strands
      let t = Math.min(theta, limit);
      // volume: puff out on top, a little less near the edge
      let grow = H.vol + 0.04 * Math.cos(t);
      if (H.spiky) grow += 0.09 * Math.max(0, Math.sin(phi * 6) * Math.sin(t * 5));
      if (H.messy) grow += 0.05 * Math.sin(phi * 9 + t * 7) * Math.sin(t * 3);
      const nr = HEAD_R * grow, sp = Math.sin(t);
      const nrY = HEAD_R * (1 + (grow - 1) * 0.45);   // volume goes out more than up
      let nx = Math.cos(phi) * sp * nr * 1.06, ny = Math.cos(t) * nrY * 0.94, nz = Math.sin(phi) * sp * nr * 0.96;
      if (H.long && t > 1.9) ny -= (t - 1.9) * 0.22 * (0.4 + back);       // long hair falls past the shoulders
      p.setXYZ(i, nx, ny, nz);
    }
    return g;
  });
}
// a smooth teardrop (tails, buns, bows)
const dropGeo = (len = 0.3, r = 0.09) => cached(`drop${len}|${r}`, () => {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(Math.sin(Math.PI * t) * r * (1 - t * 0.45) + 0.0001, -t * len)); }
  return new THREE.LatheGeometry(pts, 24);
});
// torso: a lathe profile, a flared dress or a straight shirt
const torsoGeo = (boy) => cached('torso' + boy, () => {
  // boy: a boxy T-shirt; girl: a dress that flares out
  const prof = boy ? [[0.0, 0.3], [0.205, 0.3], [0.215, 0.36], [0.21, 0.5], [0.2, 0.6], [0.14, 0.67], [0.05, 0.7]]
    : [[0.0, 0.26], [0.33, 0.26], [0.34, 0.3], [0.26, 0.44], [0.19, 0.58], [0.13, 0.66], [0.05, 0.7]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  g.scale(1, 1, 0.82);
  return g;
});
const apronGeo = (boy) => cached('apron' + boy, () => {
  const prof = boy ? [[0.222, 0.32], [0.222, 0.52], [0.205, 0.6]] : [[0.335, 0.3], [0.27, 0.42], [0.2, 0.57]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r + 0.012, y)), 24, -Math.PI * 0.32, Math.PI * 0.64);   // centred on the front (+z)
  g.scale(1, 1, 0.84);
  return g;
});
const capsule = (r, len) => cached(`cap${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 8, 16));
const ball = (r) => cached('ball' + r, () => new THREE.SphereGeometry(r, 20, 14));
const shoeGeo = () => cached('shoe', () => { const g = new THREE.SphereGeometry(0.085, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55); g.scale(1, 0.8, 1.35); return g; });

// ---- the face, painted on a texture that wraps the front of the head
const faceTex = new Map();
function faceTexture(L, face) {
  const k = [L.eye, L.skin, L.body, L.acc, face].join('|');
  if (faceTex.has(k)) return faceTex.get(k);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cx = 256, ey = 302, dx = 64;
  // blush
  g.fillStyle = 'rgba(255,120,140,.55)';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 100, 345, 26, 13, 0, 0, Math.PI * 2); g.fill(); }
  for (const s of [-1, 1]) {
    const x = cx + s * dx;
    if (face === 'happy' || face === 'blink') {
      g.strokeStyle = '#2a1d18'; g.lineWidth = 8; g.beginPath();
      if (face === 'happy') { g.moveTo(x - 22, ey + 8); g.quadraticCurveTo(x, ey - 18, x + 22, ey + 8); }
      else { g.moveTo(x - 22, ey + 4); g.quadraticCurveTo(x, ey + 14, x + 22, ey + 4); }
      g.stroke(); continue;
    }
    // big glossy anime eyes
    g.fillStyle = '#2a1d18'; g.beginPath(); g.ellipse(x, ey, 30, 40, 0, 0, Math.PI * 2); g.fill();
    const gr = g.createLinearGradient(0, ey - 32, 0, ey + 36);
    gr.addColorStop(0, '#1f1612'); gr.addColorStop(0.4, L.eye); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, ey + 5, 23, 32, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1f1612'; g.beginPath(); g.ellipse(x, ey + 3, 10, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 10, ey - 14, 10, 12, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + 11, ey + 17, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x + 4, ey - 4, 3, 0, Math.PI * 2); g.fill();
    // lid line, lashes or brows
    g.strokeStyle = '#2a1d18'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x - 33, ey - 32); g.quadraticCurveTo(x, ey - 50, x + 33, ey - 32); g.stroke();
    if (L.body !== 'boy') { g.lineWidth = 5; for (const k of [0, 1]) { g.beginPath(); g.moveTo(x + s * (28 + k * 4), ey - 34 + k * 8); g.lineTo(x + s * (44 + k * 4), ey - 44 + k * 8); g.stroke(); } }
    if (face === 'sad') { g.lineWidth = 6; g.beginPath(); g.moveTo(x - 20, ey - 56 + (s < 0 ? 0 : 8)); g.lineTo(x + 20, ey - 56 + (s < 0 ? 8 : 0)); g.stroke(); }
    else if (L.body === 'boy') { g.lineWidth = 9; g.beginPath(); g.moveTo(x - 20, ey - 60); g.quadraticCurveTo(x, ey - 66, x + 20, ey - 60); g.stroke(); }
  }
  // mouth
  g.strokeStyle = '#7a3b32'; g.lineWidth = 6;
  g.beginPath();
  if (face === 'happy') { g.moveTo(cx - 16, 362); g.quadraticCurveTo(cx, 384, cx + 16, 362); g.closePath(); g.fillStyle = '#e8616e'; g.fill(); g.stroke(); }
  else if (face === 'sad') { g.moveTo(cx - 12, 374); g.quadraticCurveTo(cx, 362, cx + 12, 374); g.stroke(); }
  else { g.moveTo(cx - 11, 364); g.quadraticCurveTo(cx - 5, 372, cx, 366); g.quadraticCurveTo(cx + 5, 372, cx + 11, 364); g.stroke(); }
  if (L.acc === 'glasses') { g.strokeStyle = '#4a3b42'; g.lineWidth = 6; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * dx, ey + 2, 36, 32, 0, 0, Math.PI * 2); g.stroke(); } g.beginPath(); g.moveTo(cx - 24, ey - 4); g.lineTo(cx + 24, ey - 4); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  faceTex.set(k, t);
  return t;
}

function part(geo, color, outline = true, opts) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, opts) : color);
  if (outline) { const h = new THREE.Mesh(geo, INK_MAT); h.scale.setScalar(1.06); h.userData.hull = true; h.raycast = () => {}; m.add(h); }
  return m;
}
const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); };

// L: { body, skin, hair, hairColor, eye, shirt, apron, acc, cap }
export function buildChar3D(L) {
  const boy = L.body === 'boy';
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const pants = L.pants || ['#6f8fb8', '#7d9b76', '#8a6f5c', '#5f6f8f'][(L.hairColor || '').length % 4];
  // legs swing from the hips: boys wear long trousers and sneakers, girls white socks and red shoes
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.09, 0.33, 0); body.add(hip);
    const leg = part(capsule(boy ? 0.078 : 0.066, 0.15), boy ? pants : L.skin); leg.position.y = -0.13; hip.add(leg);
    if (!boy) { const sock = part(capsule(0.07, 0.05), '#fffaf0', false); sock.position.y = -0.22; hip.add(sock); }
    const shoe = part(shoeGeo(), boy ? '#fffaf0' : '#d9534f'); shoe.position.set(0, -0.31, 0.03); hip.add(shoe);
    if (boy) { const stripe = part(cached('stripe', () => new THREE.TorusGeometry(0.075, 0.012, 6, 20)), '#5f8fd0', false); stripe.rotation.x = Math.PI / 2; stripe.position.set(0, -0.3, 0.03); hip.add(stripe); }
    return hip;
  });
  if (boy) { const sh = part(cached('waist', () => { const g = new THREE.LatheGeometry([[0.0, 0.25], [0.2, 0.25], [0.212, 0.31], [0.205, 0.34]].map(([r, y]) => new THREE.Vector2(r, y)), 28); g.scale(1, 1, 0.82); return g; }), pants); body.add(sh); }
  else { const frill = part(cached('frill', () => { const g = new THREE.TorusGeometry(0.335, 0.03, 8, 40); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.82); return g; }), shade(L.shirt, 1.04), false); frill.position.y = 0.27; body.add(frill); }
  const torso = part(torsoGeo(boy), L.shirt); body.add(torso);
  if (L.apron) { const ap = part(apronGeo(boy), L.apron, false, { side: THREE.DoubleSide }); body.add(ap); }
  // arms swing from the shoulders
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.19, 0.62, 0); sh.rotation.z = s * 0.2; body.add(sh);
    if (!boy) { const puff = part(ball(0.085), L.shirt); puff.scale.set(1, 0.85, 1); sh.add(puff); }
    const arm = part(capsule(0.052, 0.13), boy ? L.shirt : L.skin); arm.position.y = -0.11; sh.add(arm);
    const hand = part(ball(0.058), L.skin); hand.position.y = -0.23; sh.add(hand);
    return sh;
  });
  // head
  const head = new THREE.Group(); head.position.y = 0.98; head.scale.setScalar(1.24); body.add(head);
  head.add(part(boy ? cached('headB', () => sculptHead(new THREE.SphereGeometry(HEAD_R, 48, 32), 1, 0.1)) : headGeo(), L.skin));
  for (const s of [-1, 1]) { const ear = part(ball(0.06), L.skin); ear.position.set(s * 0.37, -0.03, 0); ear.scale.set(0.6, 1, 0.8); head.add(ear); }
  const faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const faceMesh = new THREE.Mesh(faceGeo(), faceMat); faceMesh.renderOrder = 2; head.add(faceMesh);
  const hc = L.hairColor || '#5b3a29', hs = (L.hair ?? 0) % 8;
  const hair = part(hairGeo(hs), hc); head.add(hair);
  const drop = (len, r, x, y, z, rx = 0, rz = 0, col = hc) => { const d = part(dropGeo(len, r), col); d.position.set(x, y, z); d.rotation.set(rx, 0, rz); head.add(d); return d; };
  if (hs === 1) for (const s of [-1, 1]) { drop(0.42, 0.1, s * 0.36, 0.08, -0.05, 0, s * 0.35); const band = part(ball(0.045), L.apron || '#ff8fab'); band.position.set(s * 0.37, 0.09, -0.05); head.add(band); }
  if (hs === 2) { const bun = part(ball(0.13), hc); bun.position.set(0, 0.36, -0.12); head.add(bun); }
  if (hs === 3) { drop(0.4, 0.11, 0, 0.12, -0.36, -0.5); const band = part(ball(0.05), L.apron || '#ff8fab'); band.position.set(0, 0.14, -0.37); head.add(band); }
  // accessories
  const acc = L.cap ? 'cap' : L.acc;
  if (acc === 'cap') {
    const cc = L.cap || L.apron || '#e8775a';
    const top = part(cached('captop', () => new THREE.SphereGeometry(0.4, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)), cc); top.position.y = 0.06; top.scale.set(1.04, 0.85, 1); head.add(top);
    const brim = part(cached('brim', () => { const g = new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24, 1, false, -Math.PI / 2, Math.PI); g.scale(1.2, 1, 1); return g; }), shade(cc, 0.85)); brim.position.set(0, 0.07, 0.3); head.add(brim);
  } else if (acc === 'bow') {
    const bc = L.apron || '#ff8fab';
    for (const s of [-1, 1]) { const w = part(dropGeo(0.16, 0.07), bc); w.position.set(0.2, 0.33, 0.05); w.rotation.z = s * 1.7; head.add(w); }
    const knot = part(ball(0.04), shade(bc, 0.85)); knot.position.set(0.2, 0.33, 0.05); head.add(knot);
  } else if (acc === 'clip') {
    const c = part(cached('clip', () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.025 : 0.055; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }); }), '#ffd166');
    c.position.set(0.24, 0.24, 0.27); c.rotation.y = 0.5; head.add(c);
  }
  // things in hand
  const box = part(cached('carton', () => new THREE.BoxGeometry(0.34, 0.26, 0.26)), '#d9a86c'); box.position.set(0, 0.52, 0.28); box.visible = false; body.add(box);
  const basket = new THREE.Group();
  basket.add(part(cached('bask', () => new THREE.BoxGeometry(0.22, 0.13, 0.16)), '#e86c6c'));
  const handle = part(cached('handle', () => new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI)), '#c24f4f', false); handle.position.y = 0.06; basket.add(handle);
  basket.position.set(0, -0.3, 0.02); basket.visible = false; arms[1].add(basket);
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });

  const st = { phase: Math.random() * 6, face: '' };
  return {
    root, head,
    // state: { walk (bool), face, carry, basket, dt }
    update(dt, s) {
      st.phase += dt * (s.walk ? 9 : 2.2);
      const sw = s.walk ? Math.sin(st.phase) : 0;
      legs[0].rotation.x = sw * 0.55; legs[1].rotation.x = -sw * 0.55;
      if (s.carry) { arms[0].rotation.x = arms[1].rotation.x = -1.25; }
      else { arms[0].rotation.x = -sw * 0.5; arms[1].rotation.x = s.basket ? -0.15 : sw * 0.5; }
      box.visible = !!s.carry; basket.visible = !!s.basket && !s.carry;
      body.position.y = s.walk ? Math.abs(Math.sin(st.phase)) * 0.035 : 0;
      const breathe = s.walk ? 0 : Math.sin(st.phase) * 0.012;
      torso.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);
      head.rotation.z = s.walk ? Math.sin(st.phase * 0.5) * 0.04 : Math.sin(st.phase * 0.4) * 0.025;
      head.rotation.x = s.face === 'happy' ? -0.08 : 0;
      if (s.face !== st.face) { st.face = s.face; faceMat.map = faceTexture(L, s.face || 'normal'); faceMat.needsUpdate = true; }
    },
  };
}
