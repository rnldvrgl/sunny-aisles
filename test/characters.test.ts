// Customers and characters: raincoats on rainy days, regulars saying hello, Mochi visiting shoppers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, restock } from './helpers.ts';
import type { GameEvent } from '../shared/types.ts';

function openShop(seed: number, weather: 'sunny' | 'rain' = 'sunny') {
  const s = newShop(seed);
  readyShop(s);
  s.weather = weather;
  cmd(s, 'me', { c: 'open' });
  return s;
}

test('on rainy days most shoppers come in wearing raincoats; on sunny days nobody does', () => {
  const rainy = openShop(4, 'rain'), sunny = openShop(4, 'sunny');
  const seen = (s: ReturnType<typeof openShop>) => {
    const ids = new Map<number, boolean>();
    run(s, 150, (st) => { restock(st); for (const c of st.customers) ids.set(c.id, !!c.rain); });
    return [...ids.values()];
  };
  const r = seen(rainy), sun = seen(sunny);
  assert.ok(r.length >= 5 && sun.length >= 5, 'customers came in');
  assert.ok(r.filter(Boolean).length / r.length > 0.4, 'most rainy-day shoppers wear raincoats');
  assert.equal(sun.filter(Boolean).length, 0, 'nobody wears one in the sun');
});

test('a regular says hello when they come in', () => {
  const s = openShop(9);
  const events: GameEvent[] = run(s, 240, restock);
  const greets = events.filter(e => e.type === 'greet');
  assert.ok(greets.length > 0, 'a regular came by and said hello');
  assert.ok(greets.every(g => typeof g.who === 'string' && Number.isFinite(g.x)));
});

test('Mochi cheers up a shopper she brushes past, once', () => {
  const s = openShop(2);
  run(s, 60, restock);
  const c = s.customers.find(c => c.state !== 'leave');
  assert.ok(c, 'a shopper is in the shop');
  const mood0 = c.mood;
  s.cat._path = []; s.cat.x = c.x; s.cat.y = c.y; s.cat.t = 30;   // Mochi sits right next to them
  const ev = run(s, 0.1);
  assert.ok(ev.some(e => e.type === 'catVisit'));
  assert.ok(c.mood > mood0 || c.mood === 100, 'the shopper brightened up');
  const mood1 = c.mood;
  run(s, 0.5);
  assert.ok(c.mood <= mood1, 'only once per shopper');
});
