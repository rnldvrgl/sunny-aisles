import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, runUntil, restock } from './helpers.ts';
import { PAY_NOTES, PRODUCT_BY_ID, peso } from '../shared/data.ts';
import { round2 } from '../shared/sim.ts';
import type { GameState as S, Till, BeltItem } from '../shared/types.ts';

// Open a ready shop with the player on till 0, and wait for a customer to reach the scanner.
function nextCustomerAtScan(s: S): Till {
  const r = runUntil(s, (s) => s.tills[0].stage === 'scan', 120, restock);
  assert.ok(r.ok, 'a customer reached the till');
  return s.tills[0];
}
function openShop(seed: number, rows?: string[]): S {
  const s = newShop(seed);
  if (rows) { s.level = 2; s.licenses.snacks = true; }   // test setup: skip earning the Snacks license
  readyShop(s, 'me', rows);
  cmd(s, 'me', { c: 'open' });
  cmd(s, 'me', { c: 'tillJoin', i: 0 });
  return s;
}
const scanAll = (s: S, t: Till) => t.belt.forEach((it, k) => cmd(s, 'me', { c: 'scan', i: 0, k }));
const bagHeavyFirst = (s: S, t: Till) => {
  while (t.stage === 'bag') {
    const k = t.belt.map((it, k): [BeltItem, number] => [it, k]).filter(([it]) => !it.bg).sort(([a], [b]) => PRODUCT_BY_ID[b.p].wt - PRODUCT_BY_ID[a.p].wt)[0][1];
    cmd(s, 'me', { c: 'bag', i: 0, k });
  }
};

test('peso formatting', () => {
  assert.equal(peso(1234.5), '₱1,234.50');
  assert.equal(peso(12, false), '₱12');
  assert.equal(peso(-5), '−₱5.00');
  assert.equal(peso(0.25), '₱0.25');
});

test('scanning totals the belt; card and cash both settle correctly', () => {
  const s = openShop(11);
  const seen = new Set();
  for (let n = 0; n < 12 && seen.size < 2; n++) {
    const t = nextCustomerAtScan(s);
    const expectTotal = round2(t.belt.reduce((a, it) => a + it.price, 0));
    scanAll(s, t);
    assert.equal(t.stage, 'bag');
    assert.equal(t.total, expectTotal, 'total is the sum of the scanned prices');
    bagHeavyFirst(s, t);
    assert.equal(t.stage, 'pay');
    assert.equal(t.bad, 0, 'heavy-first bagging makes no mistakes');

    const money0 = s.money, gifts0 = s.stats.gifts, total = t.total;
    seen.add(t.method);
    if (t.method === 'card') {
      cmd(s, 'me', { c: 'card', i: 0 });
    } else {
      assert.ok(t.given >= total, 'the customer hands over enough');
      assert.ok(PAY_NOTES.includes(t.given) || t.given === Math.ceil(total), 'paid with a real note or a round amount');
      cmd(s, 'me', { c: 'cash', i: 0 });
      const due = round2(t.given - total);
      if (due > 0) {
        assert.equal(t.stage, 'change');
        assert.ok(Number.isInteger(Math.round(due * 100) / 25), 'change can be made from ₱ notes and 25-sentimo coins');
        if (due >= 0.25) {
          cmd(s, 'me', { c: 'change', i: 0, v: 0.25 });
          if (due > 0.25) assert.equal(t.stage, 'change', 'short change is refused; the customer waits for the rest');
          if (t.stage === 'change') cmd(s, 'me', { c: 'change', i: 0, v: round2(due - 0.25) });
        }
      }
    }
    assert.equal(t.stage, 'idle', 'the till is free for the next customer');
    const evts = s.events.splice(0), cash = evts.find(e => e.type === 'cash');
    assert.ok(cash, 'a cash event is emitted');
    assert.equal(round2(s.money - money0), round2(total + Number(cash.tip) + s.stats.gifts - gifts0), 'the shop gets the total plus the tip');
    assert.equal(s.stats.lost, 0, 'exact change loses nothing');
  }
  assert.deepEqual([...seen].sort(), ['card', 'cash'], 'saw both payment methods');
});

test('giving too much change loses the difference', () => {
  const s = openShop(5);
  for (let n = 0; n < 15; n++) {
    const t = nextCustomerAtScan(s);
    scanAll(s, t); bagHeavyFirst(s, t);
    if (t.method === 'cash' && t.given > t.total) {
      const due = round2(t.given - t.total), money0 = s.money, gifts0 = s.stats.gifts, total = t.total;
      cmd(s, 'me', { c: 'cash', i: 0 });
      cmd(s, 'me', { c: 'change', i: 0, v: due + 20 });
      const tip = Number(s.events.find(e => e.type === 'cash')?.tip);
      assert.equal(s.stats.lost, 20);
      assert.equal(round2(s.money - money0), round2(total - 20 + tip + s.stats.gifts - gifts0));
      return;
    }
    cmd(s, 'me', { c: t.method ?? 'card', i: 0 });
    if (t.stage === 'change') cmd(s, 'me', { c: 'change', i: 0, v: round2(t.given - t.total) });
  }
  assert.fail('no cash customer with change in 15 tries');
});

test('putting something heavy on a fragile item squishes it', () => {
  const s = openShop(21, ['pasta', 'rice', 'pretzel']);   // pretzels are fragile, rice is heavy
  for (let n = 0; n < 15; n++) {
    const t = nextCustomerAtScan(s);
    scanAll(s, t);
    const fragile = t.belt.findIndex(it => PRODUCT_BY_ID[it.p].wt === 1);
    const heavy = t.belt.findIndex(it => PRODUCT_BY_ID[it.p].wt > 1);
    if (fragile >= 0 && heavy >= 0) {
      cmd(s, 'me', { c: 'bag', i: 0, k: fragile });
      cmd(s, 'me', { c: 'bag', i: 0, k: heavy });
      assert.equal(t.bad, 1);
      assert.ok(s.events.some(e => e.type === 'squish'));
      return;
    }
    bagHeavyFirst(s, t);
    cmd(s, 'me', { c: t.method ?? 'card', i: 0 });
    if (t.stage === 'change') cmd(s, 'me', { c: 'change', i: 0, v: round2(t.given - t.total) });
  }
  assert.fail('no basket with a fragile and a heavier item in 15 tries');
});
