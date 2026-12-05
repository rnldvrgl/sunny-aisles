import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, cashier } from './helpers.ts';
import { serialize } from '../shared/sim.ts';

function play(seed: number): string {
  const s = newShop(seed);
  readyShop(s);
  cmd(s, 'me', { c: 'open' });
  run(s, 150, cashier('me'));
  return serialize(s);
}

test('the same seed and commands give exactly the same game', () => {
  assert.equal(play(123), play(123));
});

test('different seeds give different games', () => {
  assert.notEqual(play(1), play(2));
});
