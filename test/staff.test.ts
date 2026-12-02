// Staff skills: Speed, Focus and Charm (1–5). Training costs money and raises the daily wage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newShop, cmd, run } from './helpers.ts';
import { STAFF, SKILL_MAX, skillCost, staffWage } from '../shared/data.ts';
import { dailyWages, migrate, restoreGame } from '../shared/sim.ts';

const richShop = () => { const s = newShop(3); Object.assign(s, { level: 20, money: 1e7 }); return s; };

test('a new hire has a name, a trait and every skill at 1', () => {
  const s = richShop();
  cmd(s, 'me', { c: 'hire', role: 'janitor' });
  const w = s.staff.janitor!;
  assert.ok(w.name && w.trait);
  assert.deepEqual(w.skills, { speed: 1, focus: 1, charm: 1 });
  assert.equal(dailyWages(s), STAFF.janitor.wage);
});

test('training a skill costs money, raises the wage, and stops at the max', () => {
  const s = richShop();
  cmd(s, 'me', { c: 'hire', role: 'janitor' });
  const w = s.staff.janitor!, wage0 = dailyWages(s);
  for (let lvl = 1; lvl < SKILL_MAX; lvl++) {
    const money0 = s.money;
    cmd(s, 'me', { c: 'skill', role: 'janitor', k: 'speed' });
    assert.equal(w.skills.speed, lvl + 1);
    assert.equal(Math.round((money0 - s.money) * 100) / 100, skillCost(STAFF.janitor, lvl), 'paid the training price');
  }
  assert.ok(dailyWages(s) > wage0, 'better trained, better paid');
  assert.equal(dailyWages(s), staffWage(STAFF.janitor, w.skills));
  const money1 = s.money;
  cmd(s, 'me', { c: 'skill', role: 'janitor', k: 'speed' });
  assert.equal(w.skills.speed, SKILL_MAX, 'no level past the max');
  assert.equal(s.money, money1, 'and nothing is charged');
  cmd(s, 'me', { c: 'skill', role: 'janitor', k: 'luck' });
  assert.deepEqual(w.skills, { speed: SKILL_MAX, focus: 1, charm: 1 }, 'unknown skills are ignored');
});

test('cashier skills need a hired cashier; their wage counts once per staffed till', () => {
  const s = richShop();
  cmd(s, 'me', { c: 'skill', role: 'cashier', k: 'charm' });
  assert.equal(s.cashier.skills.charm, 1, 'no cashier yet: nothing to train');
  cmd(s, 'me', { c: 'hire', role: 'cashier', i: 0 });
  cmd(s, 'me', { c: 'skill', role: 'cashier', k: 'charm' });
  assert.equal(s.cashier.skills.charm, 2);
  assert.equal(dailyWages(s), staffWage(STAFF.cashier, s.cashier.skills));
});

test('janitor focus scrubs harder: a spill takes fewer swipes', () => {
  const swipes = (focus: number) => {
    const s = richShop();
    cmd(s, 'me', { c: 'hire', role: 'janitor' });
    s.staff.janitor!.skills.focus = focus;
    s.mess = [{ id: 999, type: 'spill', x: 7, y: 9, hp: 3 }];
    const scrubs = run(s, 30).filter(e => e.type === 'scrub').length;
    assert.equal(s.mess.length, 0, 'the spill is gone');
    return scrubs;
  };
  assert.ok(swipes(5) < swipes(1));
});

test('v6 saves: the old training level becomes Speed, and every helper gets a name', () => {
  const v5 = JSON.parse(fs.readFileSync(new URL('./fixtures/save-v5.json', import.meta.url), 'utf8'));
  v5.staff = { janitor: { role: 'janitor', lvl: 3, x: 7.5, y: 9.5, fx: 0, fy: 1, task: null, t: 0, carry: null } };
  v5.cashierLvl = 2;
  const d = migrate(v5);
  assert.deepEqual(d.staff?.janitor?.skills, { speed: 3, focus: 1, charm: 1 });
  assert.ok(d.staff?.janitor?.name);
  assert.equal(d.cashier?.skills.speed, 2);
  const s = restoreGame(v5);
  assert.ok(dailyWages(s) >= 0);
});
