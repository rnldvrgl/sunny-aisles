// Flat "drawn" 3D sets for the M1 style: unlit boxes and cylinders with one colour per face
// (top lighter, front as picked, sides lavender-shaded) and thick warm-ink outlines.
//
// Outlines use the inverted-hull trick: each part also adds a slightly bigger copy, drawn back-faces only
// in ink, so the ink shows around the silhouette and where parts meet. Everything a Kit collects is merged
// into two meshes (colour + ink), so a whole fixture, or the whole static shop, is 2 draw calls. No
// post-processing pass, no normals or lights: this is the cheapest outline that stays even on a fixed camera,
// which is why it holds 60 fps on phones where an edge-detection pass would not.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INK, mix } from './chibi.js';

export const OUTLINE = 0.035;   // world units; matches the sprites' ink at the default zoom
const TINT = '#5a4790';
export const topOf = (c) => mix(c, '#ffffff', 0.18);
export const sideOf = (c) => mix(mix(c, TINT, 0.2), '#000000', 0.06);

const tmp = new THREE.Color();
function paint(geo, colorFor) {
  const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3);
  for (const grp of geo.groups) {
    tmp.set(colorFor(grp.materialIndex));
    for (let i = grp.start; i < grp.start + grp.count; i++) {
      const v = geo.index ? geo.index.getX(i) : i;
      col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
const strip = (geo) => { geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo.clearGroups(); return geo; };

export class Kit {
  constructor() { this.solid = []; this.ink = []; }

  // Box standing on y, centred on x/z. faces: optional {front, top, side} colours.
  box(x, y, z, w, h, d, color, o = {}) {
    const { outline = true, front = color, top = topOf(color), side = sideOf(color) } = o;
    // BoxGeometry face order: +x, -x, +y, -y, +z (front, towards the camera), -z
    const g = paint(new THREE.BoxGeometry(w, h, d), (i) => [side, side, top, side, front, side][i]);
    this.solid.push(strip(g).translate(x, y + h / 2, z));
    if (outline) this.ink.push(strip(new THREE.BoxGeometry(w + 2 * OUTLINE, h + 2 * OUTLINE, d + 2 * OUTLINE)).translate(x, y + h / 2, z));
    return this;
  }
  // Upright cylinder (cans, pots). Front half keeps the colour, the far half is shaded.
  cyl(x, y, z, r, h, color, o = {}) {
    const { outline = true, seg = 12 } = o;
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    // groups: 0 side, 1 top, 2 bottom
    paint(g, (i) => (i === 1 ? topOf(color) : i === 2 ? sideOf(color) : color));
    this.solid.push(strip(g).translate(x, y + h / 2, z));
    if (outline) this.ink.push(strip(new THREE.CylinderGeometry(r + OUTLINE, r + OUTLINE, h + 2 * OUTLINE, seg)).translate(x, y + h / 2, z));
    return this;
  }
  build() {
    const grp = new THREE.Group();
    if (this.solid.length) grp.add(new THREE.Mesh(mergeGeometries(this.solid), new THREE.MeshBasicMaterial({ vertexColors: true })));
    if (this.ink.length) grp.add(new THREE.Mesh(mergeGeometries(this.ink), new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })));
    this.solid.forEach((g) => g.dispose()); this.ink.forEach((g) => g.dispose());
    return grp;
  }
}
