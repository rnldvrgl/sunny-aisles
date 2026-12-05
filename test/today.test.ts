// The Today note: regulars who plan a visit really come at their time, wanting what they said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, restock, DT } from './helpers.ts';
import { DAY_LEN, PLANNED_VISITS } from '../shared/data.ts';
import { planToday } from '../shared/sim.ts';

test('each morning a few regulars plan a visit with a time and a short list', () => {
  const s = newShop(6);
  planToday(s);
  const v = s.today!.visits;
  assert.equal(v.length, PLANNED_VISITS);
  assert.ok(v.every(x => x.at > 0 && x.at < 1 && x.wants.length >= 1));
  assert.ok(v[0].at <= v[1].at, 'listed in time order');
});

test('a planned regular comes in at their time, wanting exactly what the note said', () => {
  const s = newShop(8);
  readyShop(s);
  planToday(s);
  const plan = s.today!.visits[0];
  cmd(s, 'me', { c: 'open' });
  let arrived: { at: number; list: string } | null = null;
  run(s, DAY_LEN * 0.9, (st) => {
    restock(st);
    const c = st.customers.find(c => c.reg === plan.who);
    if (c && !arrived) arrived = { at: st.time / DAY_LEN, list: JSON.stringify(c.list) };
  });
  assert.ok(arrived, `${plan.who} came by`);
  const a = arrived as { at: number; list: string };
  assert.ok(Math.abs(a.at - plan.at) < (DT * 3) / DAY_LEN + 0.01, `at their time (${a.at} vs ${plan.at})`);
  assert.equal(a.list, JSON.stringify(plan.wants));
  assert.ok(plan.done);
});
