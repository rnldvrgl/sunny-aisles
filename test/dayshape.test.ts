// The shape of a day: rush hours, market day, and weather that changes what people want.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShop, cmd, readyShop, run, restock } from './helpers.ts';
import { RUSHES, DAY_LEN, MARKET_EVERY, isMarketDay, WEATHER_WANTS } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

function openShop(seed: number, opts: { day?: number; weather?: GameState['weather']; rows?: string[] } = {}) {
  const s = newShop(seed);
  if (opts.rows) { s.level = 20; for (const k of Object.keys(s.licenses) as (keyof typeof s.licenses)[]) s.licenses[k] = true; }
  readyShop(s, 'me', opts.rows);
  if (opts.day) s.day = opts.day;
  if (opts.weather) s.weather = opts.weather;
  cmd(s, 'me', { c: 'open' });
  return s;
}

test('each rush hour is announced once, in order, during the day', () => {
  const s = openShop(5);
  const rushes = run(s, DAY_LEN, restock).filter(e => e.type === 'rush').map(e => e.text);
  assert.deepEqual(rushes, RUSHES.map(r => `${r.icon} ${r.name}!`));
});

test('more shoppers come in during a rush than in a calm stretch of the same length', () => {
  const s = openShop(7);
  const seen = new Set<number>(), arrivals: number[] = [];
  run(s, DAY_LEN, (st) => { restock(st); for (const c of st.customers) if (!seen.has(c.id)) { seen.add(c.id); arrivals.push(st.time / DAY_LEN); } });
  const lunch = RUSHES[1], len = lunch.to - lunch.from;
  const inRush = arrivals.filter(f => f >= lunch.from && f < lunch.to).length;
  const calm = arrivals.filter(f => f >= 0.5 && f < 0.5 + len).length;   // the quiet afternoon
  assert.ok(inRush > calm, `lunch rush ${inRush} vs calm ${calm}`);
});

test('market day comes every week and brings more shoppers', () => {
  assert.ok(isMarketDay(MARKET_EVERY) && !isMarketDay(MARKET_EVERY - 1));
  const count = (day: number, seed: number) => { const s = openShop(seed, { day }); const ids = new Set<number>(); run(s, DAY_LEN, (st) => { restock(st); for (const c of st.customers) ids.add(c.id); }); return ids.size; };
  let market = 0, normal = 0;
  for (const seed of [1, 2, 3]) { market += count(MARKET_EVERY, seed); normal += count(MARKET_EVERY + 1, seed); }
  assert.ok(market > normal, `market ${market} vs normal ${normal}`);
});

test('rain puts soup and coffee on shopping lists', () => {
  const rows = ['soup', 'pasta', 'rice'];
  const share = (weather: GameState['weather']) => {
    const s = openShop(11, { weather, rows });
    const lists: string[] = [], seen = new Set<number>();
    run(s, 200, (st) => { restock(st); for (const c of st.customers) if (!seen.has(c.id)) { seen.add(c.id); lists.push(...c.list.map(l => l.p)); } });
    return lists.filter(p => WEATHER_WANTS.rain.items.includes(p)).length / Math.max(1, lists.length);
  };
  assert.ok(share('rain') > share('cloudy'), 'soup is wanted more often in the rain');
});
