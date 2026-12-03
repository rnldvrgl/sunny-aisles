// Floors (docs/PLAN.md step 1): the shop grows upwards. A floor is bought once, sells its own categories,
// and the stairs join it to the ground floor, where everyone pays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, runUntil, DT } from './helpers.ts';
import { FLOORS, STAIRS } from '../shared/data.ts';
import { restoreGame, serialize, step } from '../shared/sim.ts';
import type { GameState } from '../shared/types.ts';

const TOYS = FLOORS[1];

// A shop that has bought the Toys floor: a stocked toy shelf upstairs (rows teddy, toy car, ducks).
function toyShop(seed = 5): GameState {
  const s = newShop(seed);
  readyShop(s);
  s.money += 500000; s.level = Math.max(8, TOYS.lvl);
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 2, 'the Toys floor was bought');
  cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'toyshelf', x: 6, y: 3, f: 1 });
  const shelf = s.fixtures.find(f => f.type === 'toyshelf')!;
  assert.ok(shelf, 'the toy shelf went up');
  cmd(s, 'me', { c: 'order', items: { teddy: 2, toy_car: 2, rubber_duck: 2 } });
  runUntil(s, (s) => s.deliveries.length === 0, 60);
  cmd(s, 'me', { c: 'unload' });
  ['teddy', 'toy_car', 'rubber_duck'].forEach((p, r) => cmd(s, 'me', { c: 'fill', f: shelf.id, r, p }));
  assert.ok(shelf.rows.every(r => r.n > 0), 'the toy shelf is stocked');
  s.events.length = 0;
  return s;
}

// The till, worked like a player would: scan, take the payment, give exact change.
function serveTill(s: GameState): void {
  const t = s.tills[0];
  if (t.stage === 'scan') for (let k = 0; k < t.belt.length; k++) cmd(s, 'me', { c: 'scan', i: 0, k });
  if (t.stage === 'pay') cmd(s, 'me', { c: t.method === 'card' ? 'card' : 'cash', i: 0 });
  if (t.stage === 'change') cmd(s, 'me', { c: 'change', i: 0, v: Math.round((t.given - t.total - t.gave) * 100) / 100 });
}

test('a floor is bought once the level and the money allow it, and the stairs spot is clear', () => {
  const s = newShop(1);
  s.money = 1e7; s.level = TOYS.lvl - 1;
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 1, 'too low a level');
  s.level = TOYS.lvl; s.money = 10;
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 1, 'not enough money');
  // an old save with a shelf where the stairs now go
  s.money = 1e7;
  s.fixtures.push({ id: 999, type: 'wood', x: STAIRS.x, y: STAIRS.y, rows: [] });
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 1, 'the stairs spot is blocked');
  s.fixtures.pop();
  // walled in: shelves on both sides and in front of the stairs spot
  s.fixtures.push({ id: 998, type: 'wood', x: STAIRS.x - 2, y: STAIRS.y, rows: [] }, { id: 997, type: 'wood', x: STAIRS.x + 1, y: STAIRS.y, rows: [] }, { id: 996, type: 'wood', x: STAIRS.x, y: STAIRS.y + 1, rows: [] });
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 1, 'the stairs could not be reached');
  s.fixtures.splice(-3);
  const before = s.money;
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 2);
  assert.equal(s.money, before - TOYS.cost);
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(s.floors, 2, 'no floor beyond the last one');
});

test('fixtures go on the floor that sells what they hold; decor goes anywhere', () => {
  const s = newShop(2);
  s.money = 1e7; s.level = 10;
  const place = (type: string, f: number, kind = 'fixture') => { const n = s.fixtures.length + s.decor.length; cmd(s, 'me', { c: 'place', kind, type, x: 6, y: 4, f }); return s.fixtures.length + s.decor.length > n; };
  assert.equal(place('toyshelf', 1), false, 'no Toys floor yet');
  cmd(s, 'me', { c: 'buyFloor' });
  assert.equal(place('toyshelf', 0), false, 'toys are sold upstairs');
  assert.equal(place('wood', 1), false, 'groceries are sold downstairs');
  assert.equal(place('toyshelf', 2), false, 'there is no third floor');
  assert.equal(place('toyshelf', 1), true);
  assert.equal(s.fixtures.at(-1)!.f, 1);
  // the same tile on the ground floor is still free
  assert.equal(place('wood', 0), true);
  assert.equal(s.fixtures.at(-1)!.f, undefined, 'ground-floor things leave f out');
  cmd(s, 'me', { c: 'place', kind: 'decor', type: 'plant', x: 9, y: 6, f: 1 });
  assert.equal(s.decor.at(-1)!.f, 1);
});

test('the stairs take a player up and down, but only from the foot of the stairs', () => {
  const s = newShop(3);
  s.money = 1e7; s.level = 10;
  cmd(s, 'me', { c: 'buyFloor' });
  const p = s.players.me;
  p.x = 10.5; p.y = 7.5;
  cmd(s, 'me', { c: 'stairs', to: 1 });
  assert.equal(p.f, undefined, 'too far from the stairs');
  p.x = STAIRS.x + 0.5; p.y = STAIRS.y + 1.5;
  cmd(s, 'me', { c: 'stairs', to: 1 });
  assert.equal(p.f, 1);
  cmd(s, 'me', { c: 'stairs', to: 2 });
  assert.equal(p.f, 1, 'no such floor');
  cmd(s, 'me', { c: 'stairs', to: 0 });
  assert.equal(p.f, undefined);
});

test('a shopper climbs to the toys, comes back down and pays at the till', () => {
  const s = toyShop();
  cmd(s, 'me', { c: 'tillJoin', i: 0 });
  cmd(s, 'me', { c: 'open' });
  let upstairs = 0;
  const sold = (s: GameState) => ['teddy', 'toy_car', 'rubber_duck'].some(p => (s.stats.byProd[p] || 0) > 0);
  const r = runUntil(s, sold, 400, (s) => {
    serveTill(s);
    for (const c of s.customers) if (c.f === 1) upstairs++;
  });
  assert.ok(upstairs > 0, 'someone went upstairs');
  assert.ok(r.ok, 'a toy was sold at the till');
});

test('a stocker goes upstairs to refill the toy shelf', () => {
  const s = toyShop(6);
  cmd(s, 'me', { c: 'hire', role: 'stocker' });
  const shelf = s.fixtures.find(f => f.type === 'toyshelf')!;
  cmd(s, 'me', { c: 'order', items: { teddy: 2 } });
  runUntil(s, (s) => s.deliveries.length === 0, 60);
  cmd(s, 'me', { c: 'unload' });
  shelf.rows[0].n = 1;
  let wentUp = false;
  const r = runUntil(s, (s) => shelf.rows[0].n > 3, 120, (s) => { if (s.staff.stocker!.f === 1) wentUp = true; });
  assert.ok(wentUp, 'the stocker climbed the stairs');
  assert.ok(r.ok, 'the toy shelf was topped up');
});

test('a save remembers which floor everything is on', () => {
  const s = toyShop(7);
  cmd(s, 'me', { c: 'place', kind: 'decor', type: 'plant', x: 9, y: 6, f: 1 });
  const loaded = restoreGame(JSON.parse(serialize(s, { players: {}, customers: [], events: [] })));
  assert.equal(loaded.floors, 2);
  assert.equal(loaded.fixtures.find(f => f.type === 'toyshelf')!.f, 1);
  assert.equal(loaded.decor.at(-1)!.f, 1);
  for (let i = 0; i < 200; i++) step(loaded, DT);   // and it runs
});

test('an older save, from before floors, loads as a one-floor shop', () => {
  const s = newShop(8);
  readyShop(s);
  const saved = JSON.parse(serialize(s, { players: {}, customers: [], events: [] }));
  delete saved.floors;
  const loaded = restoreGame(saved);
  assert.equal(loaded.floors, 1);
  assert.ok(loaded.fixtures.every(f => !f.f));
});
