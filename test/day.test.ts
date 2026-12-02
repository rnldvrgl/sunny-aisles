import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, runUntil, cashier, DAY_LEN } from './helpers.ts';
import type { Stats } from '../shared/types.ts';

test('a full day: prep, open, serve, close, summary, next morning', () => {
  const s = newShop(7);
  readyShop(s);
  assert.equal(s.phase, 'closed');
  assert.ok(s.lights && s.cat.fed && s.mess.length === 0, 'prep is done');

  cmd(s, 'me', { c: 'open' });
  assert.equal(s.phase, 'open');
  assert.equal(s.streak, 1, 'perfect prep starts a streak');

  // Ledger: every peso that comes in during the day is recorded in the day's stats.
  const money0 = s.money, st0 = { ...s.stats };
  const { ok } = runUntil(s, (s) => s.phase === 'after', DAY_LEN + 120, cashier('me'));
  assert.ok(ok, 'the day closes once the last customer leaves');
  assert.ok(s.stats.served > 0, 'customers were served');

  cmd(s, 'me', { c: 'endDay' });
  assert.equal(s.phase, 'summary');
  const st = s.stats;
  type Num = { [K in keyof Stats]-?: Stats[K] extends number ? K : never }[keyof Stats];
  const d = (k: Num) => st[k] - st0[k];
  const expected = d('revenue') + d('tips') + d('gifts') + d('rewards') + d('bonus') + d('mailPay') - st.expenses - d('lost') - d('spent');
  assert.ok(Math.abs((s.money - money0) - expected) < 0.05, `money moved by ${s.money - money0}, ledger says ${expected}`);
  assert.ok(st.expenses > 0, 'rent and upkeep are charged');

  cmd(s, 'me', { c: 'nextDay' });
  assert.equal(s.day, 2);
  assert.equal(s.phase, 'closed');
  assert.equal(s.lights, false);
  assert.equal(s.cat.fed, false);
  assert.equal(s.stats.served, 0, 'stats reset for the new day');
  assert.equal(s.daily.length, 3, 'three new daily goals');
});

test('cannot open before the lights are on, and cannot end the day while open', () => {
  const s = newShop(3);
  cmd(s, 'me', { c: 'open' });
  assert.equal(s.phase, 'closed');
  cmd(s, 'me', { c: 'lights' });
  cmd(s, 'me', { c: 'open' });
  assert.equal(s.phase, 'open');
  cmd(s, 'me', { c: 'endDay' });
  assert.equal(s.phase, 'open');
  run(s, 1);
});
