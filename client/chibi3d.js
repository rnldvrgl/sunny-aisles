// Soft 3D chibi characters for the M1 look, built from simple rounded shapes in code (no model files).
// Every character is ONE skinned mesh: all parts are merged with baked vertex colours and each part is
// tied to one bone (body, head, eyes, arms, legs). All characters share one matte Lambert material, so
// a character costs one draw call. Faces are geometry too (bean eyes with a highlight, blush, a small
// mouth), so there are no per-character textures; a blink just squashes the eyes bone.
//
// Look fields match the game's lookSpec(): skin, hair (0–5), hairColor, eye, shirt, apron, acc, cap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tint, place } from './soft3d.js';

export const CHAR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });

const HEAD_Y = 0.80, HEAD_R = 0.30;
const EYE_YAW = 0.36, EYE_PITCH = -0.1;
// Bind-pose joints (model space; the character faces +z and stands about 1.15 tall).
const J = {
  root: [0, 0, 0], body: [0, 0.24, 0], head: [0, 0.54, 0], eyes: [0, HEAD_Y + Math.sin(EYE_PITCH) * HEAD_R, 0.2],
  armL: [0.19, 0.5, 0], armR: [-0.19, 0.5, 0], legL: [0.085, 0.25, 0], legR: [-0.085, 0.25, 0],
};
const PARENT = { body: 'root', head: 'body', eyes: 'head', armL: 'body', armR: 'body', legL: 'root', legR: 'root' };
const BONES = Object.keys(J);

const INK = '#3b2a26', SHOE = '#8a5a3c', PANTS = '#6d7fa6', BLUSH = '#ff9fae', MOUTH = '#a3443c';

// A point on the head's surface: yaw left/right, pitch up/down from the face centre, `out` above the skin.
function onHead(yaw, pitch, out = 0) {
  const r = HEAD_R + out;
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * r, HEAD_Y + Math.sin(pitch) * r, Math.cos(yaw) * Math.cos(pitch) * r);
}
// A flattened shape lying on the head, facing outwards.
function decal(parts, geo, color, bone, yaw, pitch, out, sx, sy, sz = 1) {
  const p = onHead(yaw, pitch, out);
  geo.scale(sx, sy, sz);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().sub(new THREE.Vector3(0, HEAD_Y, 0)).normalize()));
  geo.translate(p.x, p.y, p.z);
  push(parts, geo, color, bone);
}
function push(parts, geo, color, bone) {
  const g = tint(geo, color), n = g.attributes.position.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = BONES.indexOf(bone);
  for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  parts.push(g);
}
const S = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

function buildGeometry(L) {
  const parts = [];
  const add = (geo, color, bone, ...t) => push(parts, place(geo, ...t), color, bone);
  const hair = L.hairColor, acc = L.apron || L.cap || '#ff8fab';

  // legs + shoes
  for (const [b, x] of [['legL', 0.085], ['legR', -0.085]]) {
    add(new THREE.CapsuleGeometry(0.062, 0.1, 4, 10), PANTS, b, x, 0.16, 0);
    add(S(0.075), SHOE, b, x, 0.045, 0.025, 0, 0, 0, 1, 0.65, 1.35);
  }
  // body: a soft bell
  add(new THREE.CylinderGeometry(0.14, 0.2, 0.3, 18), L.shirt, 'body', 0, 0.40, 0);
  add(S(0.2, 18, 8), L.shirt, 'body', 0, 0.26, 0, 0, 0, 0, 1, 0.3, 1);
  if (L.apron) {
    add(new THREE.CylinderGeometry(0.163, 0.212, 0.24, 18, 1, true, -1.0, 2.0), L.apron, 'body', 0, 0.37, 0.004);
    add(new THREE.BoxGeometry(0.16, 0.1, 0.03), L.apron, 'body', 0, 0.5, 0.135, -0.2);
  }
  // arms: sleeve, skin, hand
  for (const [b, x, s] of [['armL', 0.19, 1], ['armR', -0.19, -1]]) {
    add(new THREE.CapsuleGeometry(0.055, 0.07, 4, 10), L.shirt, b, x + s * 0.012, 0.45, 0, 0, 0, s * 0.18);
    add(new THREE.CapsuleGeometry(0.045, 0.08, 4, 10), L.skin, b, x + s * 0.03, 0.34, 0, 0, 0, s * 0.18);
    add(S(0.055, 12, 8), L.skin, b, x + s * 0.045, 0.27, 0);
  }
  // head + ears
  add(S(HEAD_R, 28, 20), L.skin, 'head', 0, HEAD_Y, 0);
  for (const s of [1, -1]) add(S(0.06, 10, 8), L.skin, 'head', s * 0.29, HEAD_Y - 0.03, -0.01, 0, 0, 0, 0.6, 1, 1);

  // face: bean eyes with iris and highlight, blush, mouth
  for (const s of [1, -1]) {
    decal(parts, S(1, 14, 10), INK, 'eyes', s * EYE_YAW, EYE_PITCH, 0, 0.048, 0.066, 0.02);
    decal(parts, S(1, 12, 8), L.eye, 'eyes', s * EYE_YAW, EYE_PITCH - 0.04, 0.012, 0.034, 0.036, 0.012);
    decal(parts, S(1, 8, 6), '#ffffff', 'eyes', s * EYE_YAW - s * 0.05, EYE_PITCH + 0.06, 0.02, 0.017, 0.019, 0.01);
    decal(parts, S(1, 10, 6), BLUSH, 'head', s * 0.58, -0.28, 0, 0.05, 0.026, 0.01);
    if (L.acc === 'glasses') decal(parts, new THREE.TorusGeometry(1, 0.13, 6, 18), INK, 'head', s * EYE_YAW, EYE_PITCH, 0.03, 0.075, 0.07, 0.07);
  }
  decal(parts, S(1, 10, 6), MOUTH, 'head', 0, -0.36, 0, 0.026, 0.013, 0.01);

  // hair: a cap tilted back so the forehead shows, a few bang tufts, then the style
  add(new THREE.SphereGeometry(HEAD_R + 0.022, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 'head', 0, HEAD_Y, 0, -0.38);
  for (const [yaw, pitch, sx] of [[-0.42, 0.3, 0.1], [0, 0.36, 0.12], [0.42, 0.3, 0.1]]) decal(parts, S(1, 10, 8), hair, 'head', yaw, pitch, 0.0, sx, 0.08, 0.06);
  const s = L.hair % 6;
  if (s === 0) for (const x of [1, -1]) add(S(1, 12, 10), hair, 'head', x * 0.27, HEAD_Y - 0.08, -0.02, 0, 0, 0, 0.08, 0.17, 0.15);
  if (s === 1) for (const x of [1, -1]) {
    add(S(1, 12, 10), hair, 'head', x * 0.34, HEAD_Y - 0.1, -0.08, 0, 0, x * 0.35, 0.085, 0.17, 0.085);
    add(S(0.045, 10, 8), acc, 'head', x * 0.3, HEAD_Y + 0.04, -0.07);
  }
  if (s === 2) add(S(0.12, 14, 10), hair, 'head', 0, HEAD_Y + 0.3, -0.1);
  if (s === 3) {
    add(S(1, 12, 10), hair, 'head', 0, HEAD_Y - 0.06, -0.34, 0.45, 0, 0, 0.09, 0.19, 0.09);
    add(S(0.045, 10, 8), acc, 'head', 0, HEAD_Y + 0.08, -0.3);
  }
  if (s === 4) for (const [yaw, pitch] of [[0, 0.95], [0.9, 0.6], [-0.9, 0.6], [2.2, 0.55], [-2.2, 0.55], [3.14, 0.5], [0.45, 0.75], [-0.45, 0.75]]) {
    const p = onHead(yaw, pitch, 0.05), dir = p.clone().sub(new THREE.Vector3(0, HEAD_Y, 0)).normalize();
    const g = new THREE.ConeGeometry(0.07, 0.17, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    push(parts, g.translate(p.x, p.y, p.z), hair, 'head');
  }
  if (s === 5) add(S(1, 16, 12), hair, 'head', 0, HEAD_Y - 0.16, -0.12, 0, 0, 0, 0.3, 0.3, 0.2);

  // accessories
  if (L.cap) {
    add(new THREE.SphereGeometry(HEAD_R + 0.04, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), L.cap, 'head', 0, HEAD_Y + 0.02, 0, -0.2);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 20), L.cap, 'head', 0, HEAD_Y + 0.12, 0.22, -0.12, 0, 0, 1, 1, 0.75);
    add(S(0.035, 8, 6), '#ffffff', 'head', 0, HEAD_Y + 0.34, -0.06);
  }
  if (L.acc === 'clip' && !L.cap) add(new THREE.OctahedronGeometry(0.05), '#ffd166', 'head', 0.2, HEAD_Y + 0.2, 0.17, 0, 0, 0.4);
  if (L.acc === 'bow' && !L.cap) {
    for (const x of [1, -1]) add(new THREE.ConeGeometry(0.05, 0.1, 10), acc, 'head', 0.16 + x * 0.06, HEAD_Y + 0.27, 0.05, 0, 0, x * Math.PI / 2);
    add(S(0.03, 8, 6), acc, 'head', 0.16, HEAD_Y + 0.27, 0.06);
  }
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return geo;
}

// ---------------------------------------------------------------- held props (shown only while used)
const PROP_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
function propMesh(build) { const parts = []; build((g, c, ...t) => parts.push(place(tint(g, c), ...t))); const m = new THREE.Mesh(mergeGeometries(parts), PROP_MAT); m.visible = false; return m; }
const PROPS = {
  box: () => propMesh((a) => { a(new THREE.BoxGeometry(0.3, 0.2, 0.22), '#e2ad73', 0, 0, 0); a(new THREE.BoxGeometry(0.06, 0.205, 0.225), '#f6dcae', 0, 0, 0); }),
  scanner: () => propMesh((a) => { a(new THREE.BoxGeometry(0.06, 0.06, 0.16), '#5d6b8a', 0, 0, 0.05); a(new THREE.BoxGeometry(0.05, 0.1, 0.05), '#5d6b8a', 0, -0.06, 0); a(new THREE.BoxGeometry(0.04, 0.02, 0.01), '#ff5d6c', 0, 0, 0.135); }),
  mop: () => propMesh((a) => { a(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), '#c98b55', 0, -0.2, 0); a(new THREE.BoxGeometry(0.24, 0.06, 0.1), '#8fd0e6', 0, -0.68, 0); }),
};

// ---------------------------------------------------------------- character
export class Chibi {
  constructor(L) {
    const bones = {};
    for (const n of BONES) {
      const b = (bones[n] = new THREE.Bone());
      const p = J[n], pp = PARENT[n] ? J[PARENT[n]] : [0, 0, 0];
      b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
      if (PARENT[n]) bones[PARENT[n]].add(b);
    }
    this.mesh = new THREE.SkinnedMesh(buildGeometry(L), CHAR_MAT);
    this.mesh.add(bones.root);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(BONES.map((n) => bones[n])));
    this.mesh.frustumCulled = false;   // bones move parts outside the bind-pose bounds
    this.b = bones;
    this.props = { box: PROPS.box(), scanner: PROPS.scanner(), mop: PROPS.mop() };
    bones.body.add(this.props.box); this.props.box.position.set(0, 0.2, 0.25);
    bones.armR.add(this.props.scanner); this.props.scanner.position.set(-0.04, -0.27, 0.04);
    bones.body.add(this.props.mop); this.props.mop.position.set(-0.05, 0.55, 0.3); this.props.mop.rotation.x = 0.35;
    this.t = Math.random() * 10; this.blinkIn = 1 + Math.random() * 3; this.facing = 0;
  }
  // Procedural animation: idle (breathing + blinks), walk, carry, scan, mop, wave.
  animate(pose, dt) {
    const b = this.b, t = (this.t += dt);
    for (const n of BONES) b[n].rotation.set(0, 0, 0);
    b.body.position.y = J.body[1];
    const moving = pose === 'walk' || pose === 'carry';
    const ph = t * Math.PI * 2 * 1.7, s = Math.sin(ph);
    if (moving) {
      b.legL.rotation.x = s * 0.6; b.legR.rotation.x = -s * 0.6;
      b.body.position.y += Math.abs(Math.cos(ph)) * 0.035;
      b.head.rotation.z = s * 0.04;
    } else {
      b.body.position.y += Math.sin(t * 2.2) * 0.006;
      b.head.rotation.z = Math.sin(t * 0.9) * 0.04;
    }
    if (pose === 'walk') { b.armL.rotation.x = -s * 0.55; b.armR.rotation.x = s * 0.55; }
    if (pose === 'idle') { b.armL.rotation.z = 0.08; b.armR.rotation.z = -0.08; }
    if (pose === 'carry') { b.armL.rotation.x = b.armR.rotation.x = -1.25; b.armL.rotation.z = -0.25; b.armR.rotation.z = 0.25; }
    if (pose === 'scan') { b.armR.rotation.x = -1.3 + Math.sin(t * 7) * 0.12; b.head.rotation.x = 0.15; }
    if (pose === 'mop') {
      b.body.rotation.y = Math.sin(t * 3.2) * 0.3;
      b.armL.rotation.x = b.armR.rotation.x = -0.9; b.armL.rotation.z = -0.35; b.armR.rotation.z = 0.35;
    }
    if (pose === 'wave') { b.armL.rotation.z = 2.5 + Math.sin(t * 11) * 0.3; b.head.rotation.z = 0.12; }
    this.props.box.visible = pose === 'carry';
    this.props.scanner.visible = pose === 'scan';
    this.props.mop.visible = pose === 'mop';
    // blink: squash the eyes for ~0.12 s every few seconds
    this.blinkIn -= dt;
    b.eyes.scale.y = this.blinkIn < 0 ? 0.12 : 1;
    if (this.blinkIn < -0.12) this.blinkIn = 2 + Math.random() * 3;
  }
  // Turn smoothly towards a direction (radians, 0 = facing the camera).
  face(angle, dt) {
    let d = angle - this.facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * Math.min(1, dt * 12);
    this.mesh.rotation.y = this.facing;
  }
  dispose() { this.mesh.geometry.dispose(); }
}
