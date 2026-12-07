// Seeded random numbers for the game rules. The generator state is one uint32 kept in the game
// state (s.rng), so it is saved, sent to co-op clients, and the same seed + commands replay exactly.
// mulberry32: tiny, fast and plenty good for gameplay.
export interface Seeded { rng: number }

export function rnd(s: Seeded): number {
  let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rand = (s: Seeded, a: number, b: number): number => a + rnd(s) * (b - a);
export const randInt = (s: Seeded, n: number): number => Math.floor(rnd(s) * n);
export const pick = <T>(s: Seeded, arr: readonly T[]): T => arr[randInt(s, arr.length)];
export const chance = (s: Seeded, p: number): boolean => rnd(s) < p;
// Fisher–Yates, in place.
export function shuffle<T>(s: Seeded, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = randInt(s, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
// A fresh seed for a new game. Only hosts call this (never the rules), so sims stay reproducible.
export const newSeed = (): number => globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
