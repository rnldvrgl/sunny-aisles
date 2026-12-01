// Soft matte 3D sets for the M1 look: rounded boxes and cylinders with baked vertex colours under one
// shared Lambert material (no specular, so nothing looks plastic or shiny). A Kit merges everything it
// collects into one mesh, so a fixture, or the whole static shop, is one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const SET_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const col = new THREE.Color();
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();

// Give every vertex one colour and keep only the attributes all parts share.
export function tint(geo, color) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  col.set(color);
  const n = geo.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.clearGroups();
  return geo;
}
export function place(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
}

export class Kit {
  constructor() { this.parts = []; }
  // Rounded box standing on y, centred on x/z. r: corner radius.
  box(x, y, z, w, h, d, color, r = 0.04) {
    const rad = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const g = rad > 0.005 ? new RoundedBoxGeometry(w, h, d, 2, rad) : new THREE.BoxGeometry(w, h, d);
    this.parts.push(place(tint(g, color), x, y + h / 2, z));
    return this;
  }
  cyl(x, y, z, r, h, color, seg = 14) {
    this.parts.push(place(tint(new THREE.CylinderGeometry(r, r, h, seg), color), x, y + h / 2, z));
    return this;
  }
  ball(x, y, z, r, color, sy = 1) {
    this.parts.push(place(tint(new THREE.SphereGeometry(r, 14, 10), color), x, y, z, 0, 0, 0, 1, sy, 1));
    return this;
  }
  cone(x, y, z, r, h, color, rz = 0) {
    this.parts.push(place(tint(new THREE.ConeGeometry(r, h, 3), color), x, y, z, 0, 0, rz));
    return this;
  }
  build() {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), SET_MAT);
    this.parts.forEach((g) => g.dispose());
    return mesh;
  }
}
