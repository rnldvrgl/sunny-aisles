// Soak: several shops play many days with helpers, phone orders, a Toys floor upstairs and a till that serves itself, while the
// game's invariants are checked as it runs. Catches the slow bugs (NaN money, overfull shelves, stuck
// customers, tills in impossible states) that short tests miss.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, restock, DT } from './helpers.ts';
import { DAY_LEN, rowCap, PRODUCT_BY_ID } from '../shared/data.ts';
import { step } from '../shared/sim.ts';
import type { GameState } from '../shared/types.ts';

function check(s: GameState, where: string): void {
  const fin = (v: number, what: string) => assert.ok(Number.isFinite(v), `${where}: ${what} is ${v}`);
  fin(s.money, 'money'); fin(s.rep, 'rating'); fin(s.xp, 'xp');
  for (const [p, v] of Object.entries(s.prices)) { fin(v, `price of ${p}`); assert.ok(v > 0, `${where}: price of ${p} is ${v}`); }
  for (const f of s.fixtures) for (const r of f.rows) {
    assert.ok(r.n >= 0 && Number.isInteger(r.n), `${where}: row count ${r.n}`);
    if (r.p) { assert.ok(PRODUCT_BY_ID[r.p], `${where}: unknown product ${r.p}`); assert.ok(r.n <= rowCap(f.type, r.p), `${where}: ${f.type} row holds ${r.n} ${r.p} (max ${rowCap(f.type, r.p)})`); }
  }
  for (const b of [...s.stock, ...s.pallet]) assert.ok(b.n > 0 && PRODUCT_BY_ID[b.p], `${where}: bad box ${JSON.stringify(b)}`);
  assert.ok(s.customers.length <= 40, `${where}: ${s.customers.length} customers piled up`);
  for (const c of s.customers) { fin(c.x, 'customer x'); fin(c.y, 'customer y'); assert.ok(!c.f || c.f < (s.floors || 1), `${where}: customer on floor ${c.f}`); assert.ok(c.mood > -200 && c.mood <= 100, `${where}: mood ${c.mood}`); }
  for (const t of s.tills) {
    fin(t.total, 'till total');
    if (t.stage !== 'idle') assert.ok(t.cust == null || s.customers.some(c => c.id === t.cust), `${where}: till serving a customer who left`);
  }
}

// The till: scan, take the payment, give exact change, as a player would.
function serveTill(s: GameState): void {
  const t = s.tills[0];
  if (t.stage === 'scan') for (let k = 0; k < t.belt.length; k++) cmd(s, 'me', { c: 'scan', i: 0, k });
  if (t.stage === 'pay') cmd(s, 'me', { c: t.method === 'card' ? 'card' : 'cash', i: 0 });
  if (t.stage === 'change') cmd(s, 'me', { c: 'change', i: 0, v: Math.round((t.given - t.total - t.gave) * 100) / 100 });
}

for (const seed of [11, 12, 13]) {
  test(`soak: seed ${seed} plays 15 days without breaking its invariants`, () => {
    const s = newShop(seed);
    readyShop(s);
    s.money += 200000; s.level = 8;
    for (const role of ['janitor', 'porter', 'stocker']) cmd(s, 'me', { c: 'hire', role });
    // the Toys floor, with a labelled toy shelf the stocker keeps full
    cmd(s, 'me', { c: 'buyFloor' });
    cmd(s, 'me', { c: 'place', kind: 'fixture', type: 'toyshelf', x: 6, y: 3, f: 1 });
    const toys = s.fixtures.find(f => f.type === 'toyshelf');
    assert.ok(toys && s.floors === 2, 'the Toys floor is set up');
    s.stock.push({ p: 'teddy', n: 6 }, { p: 'rubber_duck', n: 12 }, { p: 'toy_car', n: 6 });
    ['teddy', 'rubber_duck', 'toy_car'].forEach((p, r) => cmd(s, 'me', { c: 'fill', f: toys.id, r, p }));
    cmd(s, 'me', { c: 'tillJoin', i: 0 });
    let upstairs = 0;
    let served = 0;
    for (let day = 1; day <= 15; day++) {
      // the morning delivery (stands in for ordering from the wholesaler each day)
      while (s.stock.length < 10) s.stock.push({ p: ['rice', 'pasta', 'teddy', 'rubber_duck', 'toy_car'][s.stock.length % 5], n: 12 });
      s.lights = true;
      cmd(s, 'me', { c: 'open' });
      assert.equal(s.phase, 'open', `day ${day} opened`);
      for (let tt = 0, k = 0; s.phase === 'open' || s.phase === 'closing'; tt += DT, k++) {
        step(s, DT);
        serveTill(s);
        if (k % 40 === 0) { restock(s); check(s, `seed ${seed} day ${day} t=${tt.toFixed(0)}`); }
        upstairs += s.customers.filter(c => c.f === 1).length;
        const o = s.phone?.find(x => x.state === 'open');
        if (o && k % 97 === 0) { for (const i of o.items) for (let q = 0; q < i.q; q++) cmd(s, 'me', { c: 'pack', id: o.id, p: i.p }); cmd(s, 'me', { c: 'sendOrder', id: o.id }); }
        assert.ok(tt < DAY_LEN * 3, `day ${day} never ended`);
      }
      served += s.stats.served;
      cmd(s, 'me', { c: 'endDay' });
      cmd(s, 'me', { c: 'nextDay' });
      check(s, `seed ${seed} after day ${day}`);
      s.events.length = 0;
    }
    assert.ok(served > 50, `customers were served (${served})`);
    assert.ok(upstairs > 0, 'shoppers went up to the toys');
  });
}
