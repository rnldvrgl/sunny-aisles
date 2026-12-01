// Helpers for headless sim tests. Everything goes through the public sim API (createGame, command,
// step), the same calls the solo host and the co-op server make.
import { createGame, addPlayer, command, step, serialize } from '../shared/sim.ts';
import { PLAYER_COLORS, PRODUCT_BY_ID, DAY_LEN } from '../shared/data.ts';
import type { GameState, GameEvent, BeltItem } from '../shared/types.ts';

type S = GameState;
type Tick = (s: S) => void;

export const DT = 0.05;   // the server's 20 Hz tick

export function newShop(seed = 1, players: string[] = ['me']): S {
  const s = createGame({ seed });
  players.forEach((id, i) => addPlayer(s, id, id, PLAYER_COLORS[i], null));
  return s;
}

export const cmd = (s: S, pid: string, c: { c: string; [field: string]: unknown }): void => command(s, pid, c);

// Step the sim for `secs`; `each` runs before every tick (e.g. a player working the till).
// Returns every event emitted meanwhile.
export function run(s: S, secs: number, each?: Tick): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(secs / DT); i++) {
    if (each) each(s);
    step(s, DT);
    events.push(...s.events.splice(0));
  }
  return events;
}
export function runUntil(s: S, pred: (s: S) => boolean, maxSecs: number, each?: Tick): { ok: boolean; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(maxSecs / DT); i++) {
    if (pred(s)) return { ok: true, events };
    if (each) each(s);
    step(s, DT);
    events.push(...s.events.splice(0));
  }
  return { ok: pred(s), events };
}

// A tiny day-one shop: one wooden shelf, lights on, cat fed, floor clean.
// `rows` are the products for the shelf's 3 rows (day one only has the pantry; pretzels need Snacks).
export function readyShop(s: S, pid = 'me', rows: string[] = ['pasta', 'rice', 'pasta']) {
  cmd(s, pid, { c: 'place', kind: 'fixture', type: 'wood', x: 5, y: 3 });
  cmd(s, pid, { c: 'order', items: Object.fromEntries(rows.map(p => [p, 2])) });
  runUntil(s, (s) => s.deliveries.length === 0, 60);
  cmd(s, pid, { c: 'unload' });
  const f = s.fixtures[0];
  rows.forEach((p, r) => cmd(s, pid, { c: 'fill', f: f.id, r, p }));
  if (f.rows.some(r => !r.n)) throw new Error('readyShop: a row could not be stocked (license or money?)');
  cmd(s, pid, { c: 'lights' });
  cmd(s, pid, { c: 'feed' });
  const p = s.players[pid];
  for (const m of [...s.mess]) { p.x = m.x + 0.5; p.y = m.y + 0.5; while (s.mess.includes(m)) cmd(s, pid, { c: 'clean', id: m.id }); }
  s.events.length = 0;
  return f;
}

// Top up every labelled row from the stockroom, like a player walking the aisles.
export function restock(s: S, pid = 'me'): void {
  for (const f of s.fixtures) f.rows.forEach((row, r) => { if (row.p) cmd(s, pid, { c: 'fill', f: f.id, r }); });
}

// A careful player at till `i`: scans, bags heaviest first and pays the exact change.
export interface PayLog { method: string | null; total: number; given: number }
export function cashier(pid: string, i = 0, log: PayLog[] = []): Tick {
  return (s) => {
    const t = s.tills[i];
    if (t.op !== pid) cmd(s, pid, { c: 'tillJoin', i });
    restock(s, pid);
    if (t.stage === 'scan') t.belt.forEach((it, k) => { if (!it.sc) cmd(s, pid, { c: 'scan', i, k }); });
    else if (t.stage === 'bag') {
      const k = t.belt.map((it, k): [BeltItem, number] => [it, k]).filter(([it]) => !it.bg)
        .sort(([a], [b]) => PRODUCT_BY_ID[b.p].wt - PRODUCT_BY_ID[a.p].wt)[0][1];
      cmd(s, pid, { c: 'bag', i, k });
    } else if (t.stage === 'pay') {
      log.push({ method: t.method, total: t.total, given: t.given });
      cmd(s, pid, { c: t.method ?? 'card', i });
    } else if (t.stage === 'change') cmd(s, pid, { c: 'change', i, v: Math.round((t.given - t.total) * 100) / 100 });
  };
}

// The fields a solo save keeps (what LocalHost.save() writes).
export const saveOf = (s: S): string => serialize(s, { players: {}, customers: [], events: [] });

export { DAY_LEN };
