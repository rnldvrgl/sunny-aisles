import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd } from './helpers.ts';
import { canPlace, grid, bfs, accessTiles, createGame, queueSpot, walkable } from '../shared/sim.ts';
import { DOOR, TILLS, PALLET, STOCKROOM_DOOR, CAT_BOWL_SPOT, FIXTURES, DECOR, W, H, EXPANSIONS } from '../shared/data.ts';
import { randInt, pick } from '../shared/rng.ts';
import type { XY } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

const set = (tiles: XY[]) => new Set(tiles.map(([x, y]) => x + ',' + y));
const reachable = (s: GameState, tiles: XY[]) => bfs(grid(s), DOOR[0][0], DOOR[0][1], set(tiles)) !== null;

test('placement rules: bounds, reserved tiles, expansions, overlap', () => {
  const s = newShop(1);
  assert.equal(canPlace(s, 'fixture', 'wood', 0, 4).why, 'Out of bounds');
  assert.equal(canPlace(s, 'fixture', 'wood', 5, H - 2).why, 'Out of bounds');
  assert.equal(canPlace(s, 'fixture', 'wood', DOOR[0][0], 1).why, 'Keep this spot clear');
  assert.equal(canPlace(s, 'fixture', 'wood', 2, TILLS[0].y).why, 'Keep this spot clear');
  assert.match(canPlace(s, 'fixture', 'wood', EXPANSIONS[0].x0, 4).why ?? '', /Expand/);
  assert.ok(canPlace(s, 'fixture', 'wood', 5, 4).ok);
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 5, y: 4 });
  assert.equal(s.fixtures.length, 1);
  assert.equal(canPlace(s, 'fixture', 'wood', 6, 4).why, 'Something is already here');
  assert.equal(canPlace(s, 'decor', 'plant', 6, 4).why, 'Something is already here');
  assert.ok(canPlace(s, 'fixture', 'wood', 5, 4, s.fixtures[0].id).ok, 'an item never blocks its own move');
});

test('a long line at the till never puts two customers on one tile', () => {
  const s = newShop(1);
  Object.assign(s, { level: 20, money: 1e9 });
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 5, y: 4 });
  for (let i = 0; i < TILLS.length; i++) {
    const tiles = Array.from({ length: 16 }, (_, pos) => queueSpot(s, i, pos));
    const keys = tiles.map(([x, y]) => x + ',' + y);
    assert.equal(new Set(keys).size, keys.length, `till ${i}: every place in line is its own tile`);
    for (const [x, y] of tiles) assert.ok(walkable(grid(s), x, y), `till ${i}: ${x},${y} is floor`);
    if (i === 0) {
      const other = new Set(TILLS[1].queue.map(([x, y]) => x + ',' + y));
      assert.ok(keys.every(k => !other.has(k)), "the overflow never takes the other till's spots");
    }
  }
});

test('shelves cannot be placed so that a shelf front is walled in', () => {
  const s = newShop(1);
  Object.assign(s, { level: 20, money: 1e9, zone: EXPANSIONS.length });
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 5, y: 5 });
  // Directly in front of it would cover its access tiles.
  const r = canPlace(s, 'fixture', 'wood', 5, 6);
  assert.equal(r.ok, false);
  assert.equal(r.why, 'Customers could not reach a shelf');
});

test('placing is only allowed while the shop is closed, and costs money', () => {
  const s = newShop(1);
  const money = s.money;
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 5, y: 4 });
  assert.equal(s.money, money - FIXTURES.wood.cost);
  cmd(s, 'me', { c: 'lights' });
  cmd(s, 'me', { c: 'open' });
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 5, y: 7 });
  assert.equal(s.fixtures.length, 1);
});

test('random builds always keep the door, tills, pallet, stockroom, cat bowl and every shelf reachable', () => {
  const must: XY[] = [[PALLET.x, PALLET.y + 1], [STOCKROOM_DOOR.x, STOCKROOM_DOOR.y], [CAT_BOWL_SPOT.x, CAT_BOWL_SPOT.y], ...TILLS.flatMap(t => t.queue)];
  const why: Record<string, number> = {};
  for (let seed = 1; seed <= 25; seed++) {
    const s = newShop(seed);
    Object.assign(s, { level: 20, money: 1e9, zone: EXPANSIONS.length });
    for (const k of Object.keys(s.licenses) as (keyof typeof s.licenses)[]) s.licenses[k] = true;
    const r = createGame({ seed: seed * 977 });   // a separate stream for choosing spots
    for (let i = 0; i < 80; i++) {
      const decor = randInt(r, 4) === 0;
      const type = pick(r, Object.keys(decor ? DECOR : FIXTURES));
      const x = 1 + randInt(r, W - 2), y = 1 + randInt(r, H - 3);
      const res = canPlace(s, decor ? 'decor' : 'fixture', type, x, y);
      if (!res.ok) { const w = res.why ?? '?'; why[w] = (why[w] || 0) + 1; continue; }
      cmd(s, 'me', { c: 'place', kind: decor ? 'decor' : 'fixture', type, x, y });
      for (const [mx, my] of must) assert.ok(reachable(s, [[mx, my]]), `seed ${seed}: ${mx},${my} cut off`);
      for (const f of s.fixtures) assert.ok(reachable(s, accessTiles(f)), `seed ${seed}: fixture ${f.id} unreachable`);
    }
    assert.ok(s.fixtures.length >= 3, `seed ${seed}: the builder placed things (${s.fixtures.length})`);
  }
  // The path checks must actually have fired, or this test proves nothing.
  assert.ok((why['That would block the way'] || 0) + (why['Customers could not reach a shelf'] || 0) > 0, JSON.stringify(why));
});

test('players stop at the shop-front glass; the door tiles beyond are only for customers', async () => {
  const { newShop } = await import('./helpers.ts');
  const { movePlayer } = await import('../shared/sim.ts');
  const { DOOR } = await import('../shared/data.ts');
  const s = newShop(4);
  const p = s.players.me;
  p.x = DOOR[0][0] + 0.5; p.y = 2.5;
  for (let i = 0; i < 200; i++) movePlayer(s, p, 0, -1, 1 / 30);   // walk straight at the door
  assert.ok(p.y >= 1, `stopped inside (y = ${p.y.toFixed(2)})`);
});
