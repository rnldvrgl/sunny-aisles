import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newShop, cmd, readyShop, run, runUntil, cashier, saveOf, DAY_LEN } from './helpers.ts';
import { restoreGame, migrate, addPlayer, serialize, SAVE_V } from '../shared/sim.ts';

const V5 = JSON.parse(fs.readFileSync(new URL('./fixtures/save-v5.json', import.meta.url), 'utf8'));

// Play a day, end it and start the next morning: a typical moment for the autosave.
function dayTwo(seed: number) {
  const s = newShop(seed);
  readyShop(s);
  cmd(s, 'me', { c: 'open' });
  runUntil(s, (s) => s.phase === 'after', DAY_LEN + 120, cashier('me'));
  cmd(s, 'me', { c: 'endDay' });
  cmd(s, 'me', { c: 'nextDay' });
  cmd(s, 'me', { c: 'tillLeave' });   // who is on a till isn't saved (players aren't)
  return s;
}

test('save -> load keeps everything a save should keep', () => {
  const s = dayTwo(4);
  const saved = JSON.parse(saveOf(s));
  const back = restoreGame(saved);
  assert.deepEqual(JSON.parse(saveOf(back)), saved);
});

// A save is not a bit-exact snapshot (floats are rounded to 3 decimals and "_" internals such as
// the cat's current path are dropped), but loading the same save always replays the same way.
test('loading the same save twice plays on identically', () => {
  const save = saveOf(dayTwo(9));
  const s = restoreGame(JSON.parse(save)), back = restoreGame(JSON.parse(save));
  for (const g of [s, back]) {
    g.players = {};
    addPlayer(g, 'me', 'me', '#ff8fab', null);
    cmd(g, 'me', { c: 'lights' });
    cmd(g, 'me', { c: 'open' });
    run(g, 90, cashier('me'));
  }
  assert.equal(serialize(back), serialize(s));
});

test('the real v5 save migrates to the current version and is playable', () => {
  const s = restoreGame(V5);
  assert.equal(s.v, SAVE_V);
  assert.equal(typeof s.rng, 'number');
  assert.equal(s.phase, 'after', 'a save made while open resumes after closing');
  assert.equal(s.fixtures.length, V5.fixtures.length);
  assert.equal(s.money, V5.money);
  addPlayer(s, 'me', 'me', '#ff8fab', null);
  cmd(s, 'me', { c: 'endDay' });
  cmd(s, 'me', { c: 'nextDay' });
  assert.equal(s.day, V5.day + 1);
  cmd(s, 'me', { c: 'lights' });
  cmd(s, 'me', { c: 'open' });
  run(s, 30, cashier('me'));
  assert.equal(s.phase, 'open');
});

test('migrate does not modify its input and rejects saves from the future', () => {
  const copy = JSON.stringify(V5);
  migrate(V5);
  assert.equal(JSON.stringify(V5), copy);
  assert.throws(() => migrate({ ...V5, v: SAVE_V + 1 }), /newer version/);
});

test('a save from the old deep layout is set up again side-on, keeping its shelves and their stock', async () => {
  const { BACK_ROW, FRONT_ROW } = await import('../shared/data.ts');
  const { canPlace } = await import('../shared/sim.ts');
  const old = JSON.parse(JSON.stringify(V5));
  // a second shelf and some decor where the old layout had room for them
  old.fixtures.push({ id: 50, type: 'wood', x: 6, y: 9, rows: [{ p: 'rice', n: 4 }, { p: null, n: 0 }, { p: null, n: 0 }] });
  const s = restoreGame(old);
  assert.equal(s.fixtures.length, 2, 'both shelves are still there');
  for (const f of s.fixtures) {
    assert.equal(f.y, BACK_ROW, 'shelves stand against the back wall');
    assert.ok(canPlace(s, 'fixture', f.type, f.x, f.y, f.id).ok, `shelf ${f.id} sits somewhere valid`);
  }
  assert.deepEqual(s.fixtures.find(f => f.id === 50)?.rows[0], { p: 'rice', n: 4 }, 'with its stock');
  for (const d of s.decor) assert.ok([BACK_ROW, FRONT_ROW].includes(d.y) && canPlace(s, 'decor', d.type, d.x, d.y, d.id).ok);
  assert.equal(s.decor.length, 1);
  assert.equal(s.money, V5.money, 'nothing needed selling back');
  assert.equal((s as unknown as { relayout?: boolean }).relayout, undefined);
});
