// Content checks: the tables in shared/data.ts agree with each other, so adding a product, fixture, decor
// piece, neighbour or staff role can't half-work. And saves survive content changing between versions.
// (How to add things: docs/ADDING_CONTENT.md.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS, PRODUCT_BY_ID, CATS, FIXTURES, DECOR, NEIGHBORS, RUSHES, WEATHER_WANTS, STAFF, SKILLS,
} from '../shared/data.ts';
import type { CatId } from '../shared/data.ts';
import { createGame, restoreGame, serialize, step, addPlayer } from '../shared/sim.ts';

const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

test('products: unique ids, a real category, sensible numbers', () => {
  assert.deepEqual(dupes(PRODUCTS.map(p => p.id)), [], 'duplicate product ids');
  for (const p of PRODUCTS) {
    assert.ok(/^[a-z][a-z0-9_]*$/.test(p.id), `${p.id}: ids are lower-case words (used in saves and sprite names p_<id>)`);
    assert.ok(p.cat in CATS, `${p.id}: category ${p.cat} doesn't exist`);
    assert.ok(p.name && p.icon, `${p.id}: needs a name and an icon`);
    assert.ok(p.c > 0 && p.price > p.c, `${p.id}: shelf price must be above cost`);
    assert.ok(p.pcs > 0 && p.lvl >= 1 && Number.isInteger(p.lvl), `${p.id}: pieces per box and an unlock level`);
    assert.equal(PRODUCT_BY_ID[p.id], p);
  }
});

test('every category can be sold: some fixture shelves it, and it can be licensed (or is free)', () => {
  for (const [id, cat] of Object.entries(CATS)) {
    const shelves = Object.entries(FIXTURES).filter(([, f]) => f.cats.includes(id as CatId)).map(([k]) => k);
    assert.ok(shelves.length, `category ${id} has no fixture that can hold it`);
    if (cat.license) assert.ok(cat.license.lvl >= 1 && cat.license.cost >= 0, `category ${id}: license needs a level and a cost`);
    if (PRODUCTS.some(p => p.cat === id)) continue;
    assert.fail(`category ${id} has no products`);
  }
});

test('fixtures and decor: sensible sizes, costs and categories', () => {
  for (const [id, f] of Object.entries(FIXTURES)) {
    assert.ok(f.w >= 1 && f.rows >= 1 && f.cap >= 1 && f.cost >= 0 && f.lvl >= 1, `fixture ${id}: size, rows, capacity, cost, level`);
    for (const c of f.cats) assert.ok(c in CATS, `fixture ${id}: unknown category ${c}`);
    if (f.license) assert.ok(f.license in CATS, `fixture ${id}: unknown license ${f.license}`);
  }
  for (const [id, d] of Object.entries(DECOR)) {
    assert.ok(d.w >= 1 && d.cost >= 0 && d.lvl >= 1 && d.cozy >= 0 && d.name && d.icon, `decor ${id}: size, cost, level, cozy, name, icon`);
    if (d.license) assert.ok(d.license in CATS, `decor ${id}: unknown license ${d.license}`);
  }
});

test('tables that name products or categories only name real ones', () => {
  for (const r of RUSHES) for (const p of r.items) assert.ok(PRODUCT_BY_ID[p], `rush "${r.name}": unknown product ${p}`);
  for (const [w, v] of Object.entries(WEATHER_WANTS)) for (const p of v.items) assert.ok(PRODUCT_BY_ID[p], `weather ${w}: unknown product ${p}`);
  assert.deepEqual(dupes(NEIGHBORS.map(n => n.name)), [], 'duplicate neighbour names');
  for (const n of NEIGHBORS) assert.ok(n.fav in CATS, `${n.name}: favourite category ${n.fav} doesn't exist`);
});

test('every staff role explains all three skills', () => {
  for (const [role, st] of Object.entries(STAFF)) {
    for (const k of SKILLS) assert.ok(st.skills[k], `${role}: no note for ${k}`);
    assert.ok(st.cost > 0 && st.wage > 0 && st.lvl >= 1, `${role}: cost, wage, level`);
  }
});

// A save that mentions things a later version retired (a renamed product, a removed fixture) loads anyway.
test('old saves load after content is renamed or removed', () => {
  const s = createGame();
  addPlayer(s, 'me', 'Tester', '#ff8fab', null);
  s.fixtures.push({ id: 900, type: 'wood', x: 4, y: 2, rows: [{ p: 'pasta', n: 5 }, { p: 'ghost_bread', n: 7 }, { p: null, n: 0 }] } as never);
  s.fixtures.push({ id: 901, type: 'spaceship', x: 8, y: 2, rows: [] } as never);
  s.decor.push({ id: 902, type: 'old_lamp', x: 2, y: 8 } as never);
  s.stock.push({ p: 'ghost_bread', n: 12 }, { p: 'rice', n: 12 });
  s.mail.push({ id: 903, who: 'Mrs. Okafor', p: 'ghost_bread', n: 2, reward: 100, until: 2, state: 'new' } as never);
  s.prices.ghost_bread = 9;
  const loaded = restoreGame(JSON.parse(serialize(s, { players: {}, customers: [], events: [] })));
  assert.equal(loaded.fixtures.length, 1, 'the unknown fixture is gone');
  assert.deepEqual(loaded.fixtures[0].rows.map(r => r.p), ['pasta', null, null], 'the retired product left its shelf row empty');
  assert.deepEqual(loaded.decor, []);
  assert.deepEqual(loaded.stock.map(b => b.p), ['rice']);
  assert.equal(loaded.mail.length, 0);
  assert.ok(!('ghost_bread' in loaded.prices));
  addPlayer(loaded, 'me', 'Tester', '#ff8fab', null);
  for (let i = 0; i < 300; i++) step(loaded, 0.1);   // and the game runs
});

test('a product added after a save was made gets its usual price when that save loads', () => {
  const s = createGame();
  const saved = JSON.parse(serialize(s, { players: {}, customers: [], events: [] }));
  delete saved.prices[PRODUCTS[PRODUCTS.length - 1].id];   // as if the save predates the newest product
  const loaded = restoreGame(saved);
  const newest = PRODUCTS[PRODUCTS.length - 1];
  assert.equal(loaded.prices[newest.id], newest.price);
});

// Art lives in client/ (browser code), so read it as text: every product should have its own picture
// (a painted sprite in PROD_SPR, or a drawing in PRODUCTS_ART), and every sprite it names must exist.
test('every product has art, and painted product sprites exist on a sheet', async () => {
  const { readFileSync } = await import('node:fs');
  const art = readFileSync('client/art.js', 'utf8'), sheet = readFileSync('client/sheet.js', 'utf8');
  const sprBlock = art.slice(art.indexOf('const PROD_SPR = {'), art.indexOf('};', art.indexOf('const PROD_SPR = {')));
  const prodSpr = Object.fromEntries([...sprBlock.matchAll(/(\w+): '(\w+)'/g)].map(m => [m[1], m[2]]));
  const drawnBlock = art.slice(art.indexOf('const PRODUCTS_ART = {'));
  const drawn = new Set([...drawnBlock.slice(0, drawnBlock.indexOf('\n};')).matchAll(/^ {2}(\w+)\(g\)/gm)].map(m => m[1]));
  const sprites = new Set([...sheet.matchAll(/^ {2}(\w+): \[/gm)].map(m => m[1]));
  const pending = JSON.parse(art.match(/export const ART_PENDING = (\[[^\]]*\]);/)![1].replace(/'/g, '"')) as string[];
  const missing = PRODUCTS.filter(p => !prodSpr[p.id] && !drawn.has(p.id) && !pending.includes(p.id)).map(p => p.id);
  assert.deepEqual(missing, [], 'products with no art: add a sprite to PROD_SPR, a drawing to PRODUCTS_ART, or (while it is being painted) the id to ART_PENDING');
  for (const id of pending) {
    assert.ok(PRODUCT_BY_ID[id], `ART_PENDING names an unknown product ${id}`);
    assert.ok(!prodSpr[id] && !drawn.has(id), `${id} has art now: take it off ART_PENDING`);
  }
  for (const [id, sn] of Object.entries(prodSpr)) {
    assert.ok(PRODUCT_BY_ID[id], `PROD_SPR names an unknown product ${id}`);
    assert.ok(sprites.has(sn), `PROD_SPR: ${id} uses sprite ${sn}, which isn't in sheet.js`);
  }
});
