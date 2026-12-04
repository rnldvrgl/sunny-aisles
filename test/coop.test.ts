// Co-op conflicts at the rules level. The server applies commands from every player to one state,
// in arrival order, between ticks: these tests send two players' commands in the same gap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, runUntil, restock } from './helpers.ts';
import { removePlayer, stockCount, onShelf, round2 } from '../shared/sim.ts';
import { FIXTURES } from '../shared/data.ts';

test('two players cannot work the same till; leaving frees it', () => {
  const s = newShop(1, ['a', 'b']);
  cmd(s, 'a', { c: 'tillJoin', i: 0 });
  cmd(s, 'b', { c: 'tillJoin', i: 0 });
  assert.equal(s.tills[0].op, 'a');
  assert.ok(s.events.some(e => e.type === 'toast' && e.player === 'b'), 'b is told the till is taken');
  removePlayer(s, 'a');
  assert.equal(s.tills[0].op, null);
  cmd(s, 'b', { c: 'tillJoin', i: 0 });
  assert.equal(s.tills[0].op, 'b');
});

test('two players stocking the same row never duplicate items', () => {
  const s = newShop(2, ['a', 'b']);
  const f = readyShop(s, 'a');
  cmd(s, 'a', { c: 'takeBack', f: f.id, r: 0 });
  const total = () => stockCount(s, 'pasta') + onShelf(s, 'pasta');
  const before = total();
  for (let i = 0; i < 20; i++) {
    cmd(s, 'a', { c: 'fill', f: f.id, r: 0, p: 'pasta', n: 1 });
    cmd(s, 'b', { c: 'fill', f: f.id, r: 0, p: 'pasta', n: 1 });
  }
  assert.equal(total(), before, 'items are moved, never copied');
  assert.ok(f.rows[0].n <= FIXTURES.wood.cap, 'the row never overfills');
});

test('two players unloading the same pallet only unload it once', () => {
  const s = newShop(3, ['a', 'b']);
  cmd(s, 'a', { c: 'order', items: { pasta: 2, rice: 1 } });
  runUntil(s, (s) => s.deliveries.length === 0, 60);
  assert.equal(s.pallet.length, 3);
  cmd(s, 'a', { c: 'unload' });
  cmd(s, 'b', { c: 'unload' });
  assert.equal(s.stock.length, 3);
  assert.equal(s.pallet.length, 0);
});

test('two players finishing the same sale only get paid once', () => {
  const s = newShop(4, ['a', 'b']);
  readyShop(s, 'a');
  cmd(s, 'a', { c: 'open' });
  cmd(s, 'a', { c: 'tillJoin', i: 0 });
  const t = s.tills[0];
  assert.ok(runUntil(s, (s) => t.stage === 'scan', 120, (s) => restock(s, 'a')).ok);
  t.belt.forEach((it, k) => cmd(s, 'a', { c: 'scan', i: 0, k }));
  const money0 = s.money, served0 = s.stats.served, gifts0 = s.stats.gifts;
  const method = t.method, total = t.total, due = round2(t.given - t.total);
  for (const pid of ['a', 'b']) {
    cmd(s, pid, { c: method ?? 'card', i: 0 });
    if (method === 'cash') cmd(s, pid, { c: 'change', i: 0, v: due });
  }
  assert.equal(s.stats.served, served0 + 1, 'one sale');
  const paid = s.events.filter(e => e.type === 'cash');
  assert.equal(paid.length, 1);
  assert.equal(round2(s.money - money0), round2(total + Number(paid[0].tip) + s.stats.gifts - gifts0), 'paid exactly once');
});

test('one player per shelf: a friend sees it taken until it is closed (no walking keeper)', () => {
  const s = newShop(3, ['a', 'b']);
  const f = readyShop(s, 'a');
  cmd(s, 'a', { c: 'use', id: f.id });
  cmd(s, 'b', { c: 'use', id: f.id });
  assert.equal(s.players.a.using, f.id);
  assert.equal(s.players.b.using, undefined, 'b cannot open the shelf a has open');
  assert.ok(s.events.some(e => e.type === 'toast' && e.player === 'b'), 'b is told who has it');
  cmd(s, 'a', { c: 'tillJoin', i: 0 });
  assert.equal(s.players.a.using, undefined, 'going to the till closes the shelf');
  cmd(s, 'b', { c: 'use', id: f.id });
  assert.equal(s.players.b.using, f.id);
  cmd(s, 'b', { c: 'use', id: null });
  assert.equal(s.players.b.using, undefined);
});

test('tapping a mess or the cat works from anywhere on that floor', () => {
  const s = newShop(4);
  const p = s.players.me;
  p.x = 30.5; p.y = 2.5;                                  // nowhere near
  s.mess.push({ id: 900, type: 'litter', x: 6, y: 3, hp: 1 } as any);
  cmd(s, 'me', { c: 'clean', id: 900 });
  assert.ok(!s.mess.some(m => m.id === 900), 'cleaned from across the shop');
  const before = s.life.pets;
  cmd(s, 'me', { c: 'pet' });
  assert.equal(s.life.pets, before + 1);
});
