import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd } from './helpers.ts';
import { canPlace, grid, bfs, accessTiles, createGame, queueSpot, walkable } from '../shared/sim.ts';
import { DOOR, TILLS, PALLET_SPOT, STOCKROOM_DOOR, CAT_BOWL_SPOT, FIXTURES, DECOR, W, H, EXPANSIONS, BACK_ROW, ISLAND_ROW, FRONT_ROW, tillCounter } from '../shared/data.ts';
import { randInt, pick } from '../shared/rng.ts';
import type { XY } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

const set = (tiles: XY[]) => new Set(tiles.map(([x, y]) => x + ',' + y));
const reachable = (s: GameState, tiles: XY[]) => bfs(grid(s), DOOR[0][0], DOOR[0][1], set(tiles)) !== null;

test('placement rules: bounds, reserved tiles, expansions, overlap', () => {
  const s = newShop(1);
  assert.equal(canPlace(s, 'fixture', 'wood', 0, BACK_ROW).why, 'Out of bounds');
  assert.equal(canPlace(s, 'fixture', 'wood', 12, 2).why, 'The wooden shelf goes against the back wall');
  assert.equal(canPlace(s, 'fixture', 'wood', 12, ISLAND_ROW).why, 'The wooden shelf goes against the back wall', 'tall shelves stay off the island row');
  assert.equal(canPlace(s, 'fixture', 'wood', 12, FRONT_ROW).why, 'The wooden shelf goes against the back wall');
  assert.equal(canPlace(s, 'fixture', 'table', 12, BACK_ROW).why, 'The display table goes in the island row or in the front row');
  assert.equal(canPlace(s, 'decor', 'plant', 12, 3).why, 'Put it against the back wall, in the island row or in the front row');
  assert.ok(canPlace(s, 'decor', 'plant', 12, ISLAND_ROW).ok, 'decor can stand in the island row');
  assert.equal(canPlace(s, 'fixture', 'wood', DOOR[0][0] + 1, BACK_ROW).why, 'Keep this spot clear');
  assert.equal(canPlace(s, 'fixture', 'wood', tillCounter(TILLS[0])[0][0], BACK_ROW).why, 'Keep this spot clear');
  assert.match(canPlace(s, 'fixture', 'wood', EXPANSIONS[0].x0, BACK_ROW).why ?? '', /Expand/);
  assert.ok(canPlace(s, 'fixture', 'wood', 12, BACK_ROW).ok);
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 12, y: BACK_ROW });
  assert.equal(s.fixtures.length, 1);
  assert.equal(s.fixtures[0].rot, undefined, 'a back-row shelf faces us');
  assert.equal(canPlace(s, 'fixture', 'wood', 13, BACK_ROW).why, 'Something is already here');
  assert.equal(canPlace(s, 'decor', 'plant', 13, BACK_ROW).why, 'Something is already here');
  assert.ok(canPlace(s, 'fixture', 'wood', 12, BACK_ROW, s.fixtures[0].id).ok, 'an item never blocks its own move');
  Object.assign(s, { level: 20, money: 1e9 }); s.licenses.sweets = true;
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'candy', x: 12, y: FRONT_ROW });
  assert.equal(s.fixtures[1]?.rot, 2, 'a low display in the front row faces the aisle behind it');
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'table', x: 12, y: ISLAND_ROW });
  assert.equal(s.fixtures[2]?.y, ISLAND_ROW, 'a display table stands in the island row');
  assert.equal(s.fixtures[2]?.rot, undefined, 'and faces us, shopped from the aisle in front of it');
  assert.deepEqual(accessTiles(s.fixtures[2]).map(([, y]) => y), [ISLAND_ROW + 1, ISLAND_ROW + 1]);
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

test('nothing can be built in the aisle or the walking lane', () => {
  const s = newShop(1);
  Object.assign(s, { level: 20, money: 1e9, zone: EXPANSIONS.length });
  for (const k of Object.keys(s.licenses) as (keyof typeof s.licenses)[]) s.licenses[k] = true;
  for (const type of Object.keys(FIXTURES)) for (const y of [2, 3]) assert.equal(canPlace(s, 'fixture', type, 22, y).ok, false, type + ' at y ' + y);
  for (const type of Object.keys(DECOR)) if (!DECOR[type as keyof typeof DECOR].walk) for (const y of [2, 3]) assert.equal(canPlace(s, 'decor', type, 22, y).ok, false, type + ' at y ' + y);
});

test('placing is only allowed while the shop is closed, and costs money', () => {
  const s = newShop(1);
  const money = s.money;
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 12, y: BACK_ROW });
  assert.equal(s.money, money - FIXTURES.wood.cost);
  cmd(s, 'me', { c: 'lights' });
  cmd(s, 'me', { c: 'open' });
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'wood', x: 15, y: BACK_ROW });
  assert.equal(s.fixtures.length, 1);
});

test('random builds always keep the door, tills, pallet, stockroom, cat bowl and every shelf reachable', () => {
  const must: XY[] = [[PALLET_SPOT.x, PALLET_SPOT.y], [STOCKROOM_DOOR.x, STOCKROOM_DOOR.y], [CAT_BOWL_SPOT.x, CAT_BOWL_SPOT.y], ...TILLS.flatMap(t => t.queue)];
  const why: Record<string, number> = {};
  for (let seed = 1; seed <= 25; seed++) {
    const s = newShop(seed);
    Object.assign(s, { level: 20, money: 1e9, zone: EXPANSIONS.length });
    for (const k of Object.keys(s.licenses) as (keyof typeof s.licenses)[]) s.licenses[k] = true;
    const r = createGame({ seed: seed * 977 });   // a separate stream for choosing spots
    for (let i = 0; i < 80; i++) {
      const decor = randInt(r, 4) === 0;
      const type = pick(r, Object.keys(decor ? DECOR : FIXTURES));
      const x = 1 + randInt(r, W - 2), y = 1 + randInt(r, H - 2);
      const res = canPlace(s, decor ? 'decor' : 'fixture', type, x, y);
      if (!res.ok) { const w = res.why ?? '?'; why[w] = (why[w] || 0) + 1; continue; }
      cmd(s, 'me', { c: 'place', kind: decor ? 'decor' : 'fixture', type, x, y });
      for (const [mx, my] of must) assert.ok(reachable(s, [[mx, my]]), `seed ${seed}: ${mx},${my} cut off`);
      for (const f of s.fixtures) assert.ok(reachable(s, accessTiles(f)), `seed ${seed}: fixture ${f.id} unreachable`);
    }
    assert.ok(s.fixtures.length >= 3, `seed ${seed}: the builder placed things (${s.fixtures.length})`);
  }
  // Fixtures only go in the back, island and front rows, and the lanes between stay open (the doorway column
  // joins them), so nothing can be walled in; the reachability asserts above still guard it.
});

test('shoppers buy from a display table in the island row', async () => {
  const { newShop, readyShop, runUntil } = await import('./helpers.ts');
  const { onShelf } = await import('../shared/sim.ts');
  const s = newShop(5);
  readyShop(s);
  Object.assign(s, { level: 2, money: 1e6 });
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'table', x: 6, y: ISLAND_ROW });
  const table = s.fixtures.find(f => f.type === 'table');
  assert.ok(table, 'the table is placed');
  for (const f of s.fixtures) for (const r of f.rows) { r.p = 'pasta'; r.n = f === table ? 18 : 0; }   // only the table has pasta
  cmd(s, 'me', { c: 'open' });
  const { ok } = runUntil(s, () => table.rows[0].n < 18, 200);
  assert.ok(ok, `someone took pasta from the table (left: ${table.rows[0].n}, on shelves: ${onShelf(s, 'pasta')})`);
});
