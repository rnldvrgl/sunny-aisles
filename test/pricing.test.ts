// The notebook's "% of shoppers who'd buy" comes from the same rules the shoppers use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, restock } from './helpers.ts';
import { PRODUCT_BY_ID, DAY_LEN, repPay } from '../shared/data.ts';
import { buyChance } from '../shared/sim.ts';

test('buyChance matches the share of real shoppers willing to pay', () => {
  // collect the thrift every shopper is generated with over a day, from a few new shops alike
  // (same rating and cozy points, so the same prediction holds for all of them)
  const thrift = new Map<string, number>();
  let s = newShop(21);
  for (const seed of [21, 22, 23, 24, 25, 26]) {
    s = newShop(seed);
    readyShop(s);
    cmd(s, 'me', { c: 'open' });
    run(s, DAY_LEN * 0.95, (st) => { restock(st); for (const c of st.customers) if (!thrift.has(seed + ':' + c.id)) thrift.set(seed + ':' + c.id, c.thrift); });
  }
  assert.ok(thrift.size >= 80, `enough shoppers (${thrift.size})`);
  const prod = PRODUCT_BY_ID.pasta;
  for (const markup of [1.0, 1.15, 1.3, 1.45]) {
    const price = prod.price * markup;
    // a shopper buys when the price is within what they'll pay (the sim's own check)
    const willing = [...thrift.values()].filter(t => price <= prod.price * t * repPay(s.rep)).length / thrift.size;
    const predicted = buyChance(s, prod, price);
    assert.ok(Math.abs(willing - predicted) < 0.15, `at ×${markup}: predicted ${predicted.toFixed(2)}, shoppers ${willing.toFixed(2)}`);
  }
});

test('buyChance is 1 at or below the usual price and 0 far above it', () => {
  const s = newShop(2);
  const prod = PRODUCT_BY_ID.rice;
  assert.equal(buyChance(s, prod, prod.price * 0.9), 1);
  assert.equal(buyChance(s, prod, prod.price * 3), 0);
});
