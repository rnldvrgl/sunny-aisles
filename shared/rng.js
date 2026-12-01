// Seeded random numbers for the game rules. The generator state is one uint32 kept in the game
// state (s.rng), so it is saved, sent to co-op clients, and the same seed + commands replay exactly.
// mulberry32: tiny, fast and plenty good for gameplay.
export function rnd(s) {
  let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rand = (s, a, b) => a + rnd(s) * (b - a);
export const randInt = (s, n) => Math.floor(rnd(s) * n);
export const pick = (s, arr) => arr[randInt(s, arr.length)];
export const chance = (s, p) => rnd(s) < p;
// Fisher–Yates, in place.
export function shuffle(s, arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = randInt(s, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
// A fresh seed for a new game. Only hosts call this (never the rules), so sims stay reproducible.
export const newSeed = () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
