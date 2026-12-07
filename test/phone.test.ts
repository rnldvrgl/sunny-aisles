// Phone orders: a neighbour calls, you pack their list from the shelves, the courier takes it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, runUntil, restock } from './helpers.ts';
import { PHONE, DAY_LEN } from '../shared/data.ts';
import { onShelf, round2 } from '../shared/sim.ts';
import type { GameState, PhoneOrder } from '../shared/types.ts';

function shopWithCall(seed: number): { s: GameState; o: PhoneOrder } {
  const s = newShop(seed);
  readyShop(s);
  s.level = PHONE.minLevel;
  cmd(s, 'me', { c: 'open' });
  // run until the phone rings, then hand the open order to the test
  const rang = runUntil(s, (st) => !!st.phone?.some(x => x.state === 'open'), PHONE.every[1] + 10, restock);
  assert.ok(rang.ok, 'the phone rang');
  return { s, o: s.phone!.find(x => x.state === 'open')! };
}
const pack = (s: GameState, o: PhoneOrder) => { for (const i of o.items) for (let k = 0; k < i.q; k++) cmd(s, 'me', { c: 'pack', id: o.id, p: i.p }); };

test('the phone rings with a short list of things on your shelves', () => {
  const { s, o } = shopWithCall(3);
  assert.ok(o.items.length >= 1 && o.items.length <= PHONE.kinds[1]);
  const shown = new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)));
  assert.ok(o.items.every(i => shown.has(i.p) && i.q >= 1 && i.q <= PHONE.maxQty));
  assert.ok(o.until > o.at);
});

test('packing takes items off the shelves; a full crate pays the premium plus the bonus', () => {
  const { s, o } = shopWithCall(5);
  const shelf0 = Object.fromEntries(o.items.map(i => [i.p, onShelf(s, i.p)]));
  pack(s, o);
  for (const i of o.items) assert.equal(onShelf(s, i.p), shelf0[i.p] - i.q, `${i.p} came off the shelf`);
  const value = o.items.reduce((a, i) => a + s.prices[i.p] * i.q, 0);
  const money0 = s.money, hearts0 = s.friends[o.who] || 0;
  cmd(s, 'me', { c: 'sendOrder', id: o.id });
  assert.equal(o.state, 'sent');
  assert.equal(round2(s.money - money0), round2(value * PHONE.markup * (1 + PHONE.fullBonus)));
  assert.equal(s.friends[o.who], hearts0 + 1, 'a complete order counts as a happy visit');
});

test('a part-filled crate pays only for what is in it, with no bonus', () => {
  const { s, o } = shopWithCall(7);
  const first = o.items[0];
  cmd(s, 'me', { c: 'pack', id: o.id, p: first.p });
  const money0 = s.money;
  cmd(s, 'me', { c: 'sendOrder', id: o.id });
  const full = o.items.length === 1 && first.q === 1;
  assert.equal(round2(s.money - money0), round2(s.prices[first.p] * PHONE.markup * (full ? 1 + PHONE.fullBonus : 1)));
});

test('an empty crate cannot be sent, and you cannot over-pack', () => {
  const { s, o } = shopWithCall(9);
  cmd(s, 'me', { c: 'sendOrder', id: o.id });
  assert.equal(o.state, 'open', 'nothing to send');
  const i = o.items[0];
  for (let k = 0; k < i.q + 3; k++) cmd(s, 'me', { c: 'pack', id: o.id, p: i.p });
  assert.equal(o.packed[i.p], i.q);
});

test('an order nobody packs lapses gently when its time runs out', () => {
  const { s, o } = shopWithCall(11);
  const events = run(s, (o.until - s.time / DAY_LEN) * DAY_LEN + 2, restock);
  assert.equal(o.state, 'missed');
  assert.ok(!events.some(e => e.type === 'phoneSent'), 'nothing was sent');
  assert.ok(events.some(e => e.type === 'toast' && /elsewhere/.test(String(e.text))), 'a gentle note instead of a penalty');
});
