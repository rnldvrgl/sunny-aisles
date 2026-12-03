// Game simulation. Pure TypeScript, no DOM: runs in the browser (solo) and on the server (co-op).
// State is plain JSON. Keys starting with "_" are internal and never sent over the network.
import { BASKET_SPOT,
  W, H, DAY_LEN, START_MONEY, CALM_BUSY, rushAt, isMarketDay, MARKET, WEATHER_WANTS, PLANNED_VISITS, PHONE, THRIFT, COZY_PAY, COZY_PAY_MAX, repPay, DOOR, PALLET, STOCKROOM_DOOR, CAT_BED, CAT_BOWL, CAT_NAME, CAT_FOOD_COST, LIGHT_SWITCH,
  SKILL_SPEED, SKILL_MAX, SKILLS, skillCost, staffWage, STAFF_NAMES, STAFF_TRAITS, PESO, PAY_NOTES, peso, EVE_JOBS, rowCap,
  TILLS, tillCounter, tillCashier, RESERVED, ENTRY, PALLET_SPOT, BACK_ROW, FRONT_ROW, rowRot, EXPANSIONS, buildMaxX, wallX, CAT_BOWL_SPOT,
  CATS, PRODUCTS, PRODUCT_BY_ID, FIXTURES, DECOR, SELL_BACK, UPGRADES, upVal, STAFF, RENT, FIXTURE_UPKEEP,
  NEIGHBORS, MESS, EMOTES, xpFor, starGoals, starBonus, unlocksAt,
  isKey, STAIRS, FLOORS, CLIMB_TIME, floorOfCat,
} from './data.ts';
import type { FixtureType, DecorType, WorkerRole, MessType, XY, Product } from './data.ts';
import { STORY, ACHIEVEMENTS, makeDaily, dailyProgress, cozy, hearts } from './missions.ts';
import { rnd, rand, randInt, pick, chance, shuffle, newSeed } from './rng.ts';
import type {
  GameState, SaveData, Command, Fixture, Decor, Player, Look, Customer, Till, BeltItem, Worker, WorkerTask, Walker, GameEvent,
  Stats, Life, Accessory, Weather, Crew,
} from './types.ts';
import type { Skill } from './data.ts';
export type * from './types.ts';

type S = GameState;
type Grid = Uint8Array;
// Reads for untrusted command fields.
const num = (v: unknown): number => Number(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

const PLAYER_SPEED = 4.2;   // tiles / second
const PLAYER_R = 0.28;
const CUSTOMER_SPEED = 2.1;
const PICK_TIME = 0.8;
const STOCK_WAIT = 7;
const MESS_TYPES: MessType[] = ['spill', 'litter', 'mud'];

export const round2 = (v: number): number => Math.round(v * 100) / 100;
const key = (x: number, y: number): string => x + ',' + y;
export const fl = (o: { f?: number }): number => o.f || 0;   // which floor something is on
export const floorsOf = (s: S): number => s.floors || 1;
// What can be seen on one floor: the state with only that floor's things and people (for drawing).
export function floorView(s: S, floor: number): S {
  if (floorsOf(s) === 1 && !floor) return s;
  const on = (o: { f?: number }) => fl(o) === floor;
  return {
    ...s,
    fixtures: s.fixtures.filter(on), decor: s.decor.filter(on), mess: s.mess.filter(on), customers: s.customers.filter(on),
    players: Object.fromEntries(Object.entries(s.players).filter(([, p]) => on(p))),
    staff: Object.fromEntries(Object.entries(s.staff).filter(([, w]) => w && on(w))),
  };
}
const isEdit = (s: S): boolean => s.phase === 'closed' || s.phase === 'after';

// ---------------------------------------------------------------- creation

const newStats = (): Stats => ({ sold: 0, revenue: 0, spent: 0, served: 0, happy: 0, sad: 0, exact: 0, stocked: 0, lost: 0, tips: 0,
  perfectBags: 0, bestCombo: 0, cleaned: 0, expenses: 0, rewards: 0, bonus: 0, mailPay: 0, prepBonus: 0, gifts: 0, stars: 0, byProd: {} });
const newLife = (): Life => ({ served: 0, sold: 0, revenue: 0, days: 0, orders: 0, unloaded: 0, stocked: 0, exact: 0, opened: 0,
  mail: 0, pets: 0, fed: 0, lights: 0, cleaned: 0, perfectBags: 0, bestCombo: 0, bestStreak: 0, bestStars: 0, threeStars: 0, goals: 0 });
const emptyRows = (type: FixtureType) => Array.from({ length: FIXTURES[type].rows }, () => ({ p: null, n: 0 }));
const newTill = (open: boolean): Till => ({ open, staff: false, op: null, line: [], cust: null, stage: 'idle', belt: [], total: 0, method: null, given: 0, gave: 0, bad: 0, t: 0 });

export const SAVE_V = 8;

// A new game. Pass { seed } for a reproducible game (tests, replays); otherwise a random seed is picked.
export function createGame(opts: { seed?: number } = {}): S {
  const prices: Record<string, number> = {};
  for (const p of PRODUCTS) prices[p.id] = p.price;
  const licenses = Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, !c.license])) as S['licenses'];
  const s: S = {
    v: SAVE_V, shopName: 'Sunny Aisles',
    money: START_MONEY, rep: 4.0, day: 1, time: 0, phase: 'closed', level: 1, xp: 0, record: 0,
    prices, licenses, zone: 0, floors: 1, lights: false, weather: 'sunny', eve: {},
    up: Object.fromEntries(Object.keys(UPGRADES).map(k => [k, 0])) as S['up'],
    fixtures: [], decor: [], stock: [], pallet: [], deliveries: [], mess: [],
    tills: TILLS.map((t, i) => newTill(i === 0)),
    staff: {}, cashier: { name: 'Nena', trait: 'Counts change in her sleep', skills: { speed: 1, focus: 1, charm: 1 } },
    customers: [], players: {}, missing: {}, friends: {},
    cat: { x: CAT_BED.x + 0.5, y: CAT_BED.y + 0.5, fx: -1, fy: 0, state: 'nap', t: 20, fed: false, petted: false },
    mail: [], combo: 0, streak: 0,
    nextId: 1, spawnTimer: 2, messTimer: 40,
    rng: (opts.seed ?? newSeed()) >>> 0,
    story: 0, daily: [], ach: {},
    stats: newStats(), life: newLife(),
    events: [],
  };
  spawnMess(s, 'litter', 7, 3);
  s.daily = makeDaily(s);
  return s;
}

// Save migrations: MIGRATIONS[v] upgrades a save from version v to v + 1. Never edit an old step.
const MIGRATIONS: Record<number, (d: SaveData) => void> = {
  5: (d) => { d.rng = newSeed(); },   // v6: seeded random numbers
  // v7: staff have names and three skills; the old training level becomes their Speed.
  6: (d) => {
    const old = d as SaveData & { cashierLvl?: number };
    let n = 0;
    for (const w of Object.values(old.staff || {}) as (Worker & { lvl?: number })[]) {
      if (!w) continue;
      w.skills = { speed: Math.min(SKILL_MAX, w.lvl || 1), focus: 1, charm: 1 };
      w.name = STAFF_NAMES[n % STAFF_NAMES.length]; w.trait = STAFF_TRAITS[n % STAFF_TRAITS.length]; n++;
      delete w.lvl;
    }
    old.cashier = { name: 'Nena', trait: 'Counts change in her sleep', skills: { speed: Math.min(SKILL_MAX, old.cashierLvl || 1), focus: 1, charm: 1 } };
    delete old.cashierLvl;
  },
  // v8: the shop is seen side-on, a few rows deep (docs/PLAN.md). Old positions mean nothing in the new
  // layout, so restoreGame sets everything up again (relayout).
  7: (d) => { (d as SaveData & { relayout?: boolean }).relayout = true; },
};
// Returns an upgraded copy of a saved game. Throws if the save is from a newer version.
export function migrate(saved: SaveData): SaveData & { v: number } {
  const d = JSON.parse(JSON.stringify(saved)) as SaveData & { v: number };
  d.v = d.v || 5;
  if (d.v > SAVE_V) throw new Error(`This save is from a newer version of the game (v${d.v})`);
  while (d.v < SAVE_V) {
    if (!MIGRATIONS[d.v]) throw new Error(`No migration from save v${d.v}`);
    MIGRATIONS[d.v](d); d.v++;
  }
  return d;
}

// Prepare a saved game for play again (customers are not persisted). Fills in fields added later.
export function restoreGame(raw: SaveData): S {
  const saved = migrate(raw);
  const fresh = createGame();
  const s: S & { stocker?: unknown } = Object.assign(fresh, saved);
  s.up = Object.assign(Object.fromEntries(Object.keys(UPGRADES).map(k => [k, 0])) as S['up'], saved.up);
  s.life = Object.assign(newLife(), saved.life);
  s.stats = Object.assign(newStats(), saved.stats);
  s.prices = Object.assign(createGame().prices, saved.prices);
  s.customers = []; s.players = {}; s.events = [];
  for (const t of s.tills) Object.assign(t, { op: null, line: [], cust: null, stage: 'idle', belt: [], bad: 0 });
  if (saved.stocker && !s.staff.stocker) s.staff.stocker = newWorker(s, 'stocker');
  if (!saved.today) planToday(s);   // saves from before the Today note
  delete s.stocker;
  for (const w of workers(s)) { const h = STAFF[w.role].home; if (h) { w.x = h[0] + 0.5; w.y = h[1] + 0.5; } delete w.f; delete w._via; w.task = null; w.carry = null; }
  if (s.phase === 'open' || s.phase === 'closing') s.phase = 'after';
  pruneUnknown(s);
  if ((s as S & { relayout?: boolean }).relayout) relayout(s);
  return s;
}

// A save from the old 13-row layout: put every fixture and decor back on its floor in the first spot it
// fits (back row first, low displays and decor may use the front row). Anything that no longer fits is
// sold back at full price, and what was on its shelves goes to the stockroom.
function relayout(s: S): void {
  delete (s as S & { relayout?: boolean }).relayout;
  const fixtures = [...s.fixtures].sort((a, b) => a.id - b.id), decor = [...s.decor].sort((a, b) => a.id - b.id);
  s.fixtures = []; s.decor = []; s.mess = [];
  Object.assign(s.cat, { x: CAT_BED.x + 0.5, y: CAT_BED.y + 0.5, state: 'nap', _path: [] });
  let refund = 0;
  const spot = (kind: 'fixture' | 'decor', type: string, floor: number): XY | null => {
    for (const y of [BACK_ROW, FRONT_ROW]) for (let x = 1; x < W - 1; x++) if (canPlace(s, kind, type, x, y, undefined, 0, floor).ok) return [x, y];
    return null;
  };
  for (const f of fixtures) {
    const at = spot('fixture', f.type, fl(f));
    if (at) { const rot = rowRot(at[1]); delete f.rot; s.fixtures.push(Object.assign(f, { x: at[0], y: at[1] }, rot ? { rot } : {})); continue; }
    refund += FIXTURES[f.type].cost;
    for (const r of f.rows) if (r.p && r.n > 0) addStock(s, r.p, r.n);
  }
  for (const d of decor) {
    const at = spot('decor', d.type, fl(d));
    if (at) { delete d.rot; s.decor.push(Object.assign(d, { x: at[0], y: at[1] })); continue; }
    refund += DECOR[d.type].cost;
  }
  if (refund) { s.money += refund; emit(s, { type: 'toast', text: `🏗️ The shop was rebuilt side-on: what didn't fit was sold back for ${peso(refund)}` }); }
}

// Content changes between versions: a product, fixture or decor type can be renamed or retired. A save
// that still mentions one would crash wherever the game looks it up, so drop what's no longer in the data:
// shelves keep their space (the row is emptied), boxes, letters and orders for it go away.
function pruneUnknown(s: S): void {
  const isProd = (p: unknown): p is string => typeof p === 'string' && !!PRODUCT_BY_ID[p];
  s.fixtures = s.fixtures.filter(f => isKey(FIXTURES, f.type));
  for (const f of s.fixtures) {
    const n = FIXTURES[f.type].rows;
    f.rows = Array.from({ length: n }, (_, i) => { const r = f.rows[i]; return r && isProd(r.p) ? r : { p: null, n: 0 }; });
  }
  s.decor = s.decor.filter(d => isKey(DECOR, d.type));
  s.stock = s.stock.filter(b => isProd(b.p));
  s.pallet = s.pallet.filter(b => isProd(b.p));
  s.deliveries = s.deliveries.filter(b => isProd(b.p));
  s.mail = s.mail.filter(m => isProd(m.p));
  if (s.phone) s.phone = s.phone.filter(o => o.items.every(i => isProd(i.p)));
  if (s.today) for (const v of s.today.visits) v.wants = v.wants.filter(w => isProd(w.p));
  for (const id of Object.keys(s.prices)) if (!isProd(id)) delete s.prices[id];
}

const workers = (s: S): Worker[] => Object.values(s.staff).filter((w): w is Worker => !!w);

function newWorker(s: S, role: WorkerRole): Worker {
  const h = STAFF[role].home || [6, 6];
  const used = new Set([s.cashier.name, ...workers(s).map(w => w.name)]);
  const free = STAFF_NAMES.filter(n => !used.has(n));
  return { role, name: pick(s, free.length ? free : STAFF_NAMES), trait: pick(s, STAFF_TRAITS), skills: { speed: 1, focus: 1, charm: 1 },
    x: h[0] + 0.5, y: h[1] + 0.5, fx: 0, fy: 1, task: null, t: 0, carry: null, _path: [] };
}
const workerSpeed = (c: Crew): number => SKILL_SPEED[Math.min(c.skills.speed, SKILL_MAX) - 1];

// Only accept known-safe appearance fields from clients.
const ACCESSORIES: Accessory[] = ['none', 'clip', 'bow', 'cap', 'glasses'];
export function cleanLook(raw: unknown): Look | null {
  if (!raw || typeof raw !== 'object') return null;
  const L = raw as Record<string, unknown>;
  const hex = (v: unknown) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : undefined;
  const int = (v: unknown, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < max ? v : undefined;
  return { body: L.body === 'boy' ? 'boy' : 'girl', skin: int(L.skin, 6), hair: int(L.hair, 8), hairColor: hex(L.hairColor), eye: hex(L.eye), apron: hex(L.apron), shirt: hex(L.shirt),
    acc: ACCESSORIES.find(a => a === L.acc) };
}
export function addPlayer(s: S, id: string, name: unknown, color: string, look: unknown): Player {
  const n = Object.keys(s.players).length;
  s.players[id] = { id, name: String(name || 'Shopkeeper').slice(0, 14), color, look: cleanLook(look), x: 6.5 + n, y: 3.5, fx: 0, fy: 1, ax: 0, ay: 1, emote: null, emoteT: 0 };
  return s.players[id];
}
export function removePlayer(s: S, id: string): void {
  for (const t of s.tills) if (t.op === id) t.op = null;
  delete s.players[id];
}

function emit(s: S, ev: GameEvent): void { s.events.push(ev); }
function toast(s: S, player: string | undefined, text: string): void { emit(s, { type: 'toast', player, text }); }

// ---------------------------------------------------------------- map / grid

// Turning: rot 0 faces the front of the shop (+y), 1 faces right (+x), 2 faces the back wall, 3 faces left.
// Turned a quarter, a 2-wide shelf runs front-to-back instead of side-to-side.
export const ROT_DIR: XY[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
// Something placed on the floor (a fixture or decor, or a candidate spot while placing).
type Footprint = { type: FixtureType | DecorType; x: number; y: number; rot?: number; id?: number };
type FixtureSpot = { type: FixtureType; x: number; y: number; rot?: number; id?: number };
type DecorSpot = { type: DecorType; x: number; y: number; rot?: number; id?: number };
export const tilesAt = (w: number, x: number, y: number, rot = 0): XY[] => Array.from({ length: w }, (_, i): XY => (rot & 1 ? [x, y + i] : [x + i, y]));
export const fixtureTiles = (f: Footprint & { kind?: 'fixture' | 'decor' }, def: { w: number } = f.kind === 'decor' ? DECOR[f.type as DecorType] : FIXTURES[f.type as FixtureType]): XY[] =>
  tilesAt(def.w, f.x, f.y, f.rot || 0);
// the tiles you stand on to use a shelf: one step out from its front
export const accessTiles = (f: FixtureSpot): XY[] => { const [dx, dy] = ROT_DIR[f.rot || 0]; return tilesAt(FIXTURES[f.type].w, f.x, f.y, f.rot || 0).map(([x, y]): XY => [x + dx, y + dy]); };
export const objCenter = (f: { x: number; y: number; rot?: number }, w: number): { x: number; y: number } => ((f.rot || 0) & 1 ? { x: f.x + 0.5, y: f.y + w / 2 } : { x: f.x + w / 2, y: f.y + 0.5 });
export const fixtureCenter = (f: FixtureSpot) => objCenter(f, FIXTURES[f.type].w);

// 0 = walkable, 1 = blocked. Cached per layout.
export function grid(s: S, floor = 0): Grid {
  const fx = s.fixtures.filter(f => fl(f) === floor), dc = s.decor.filter(d => fl(d) === floor);
  const sig = s.zone + '|' + fx.map(f => f.x + ':' + f.y + ':' + f.type + ':' + (f.rot || 0)).join() + '|' + dc.map(d => d.x + ':' + d.y + ':' + d.type + ':' + (d.rot || 0)).join();
  const cache = (s._grids = s._grids || {}), hit = cache[floor];
  if (hit && hit.sig === sig) return hit.g;
  const g = buildGrid(fx, dc, s.zone, floor);
  cache[floor] = { sig, g };
  return g;
}
// The ground floor has the door, the pallet, the cat's bowl and the tills; upper floors are just shop floor.
function buildGrid(fixtures: FixtureSpot[], decor: DecorSpot[], zone = 0, floor = 0): Grid {
  const g = new Uint8Array(W * H), wx = wallX(zone);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x === 0 || x >= wx || y === 0 || y === H - 1) g[y * W + x] = 1;
  }
  if (floor === 0) {
    for (const [x, y] of DOOR) g[y * W + x] = 0;
    g[PALLET.y * W + PALLET.x] = 1;
    g[CAT_BOWL.y * W + CAT_BOWL.x] = 1;
    for (const t of TILLS) for (const [x, y] of tillCounter(t)) g[y * W + x] = 1;
  }
  for (const f of fixtures) for (const [x, y] of fixtureTiles(f, FIXTURES[f.type])) g[y * W + x] = 1;
  for (const d of decor) if (!DECOR[d.type].walk) for (const [x, y] of fixtureTiles(d, DECOR[d.type])) g[y * W + x] = 1;
  return g;
}
export const walkable = (g: Grid, x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] === 0;

// Check whether a fixture/decor of `type` fits at x,y. Returns {ok, why}.
export function canPlace(s: S, kind: 'fixture' | 'decor', type: string, x: number, y: number, ignoreId?: number, rotIn: unknown = 0, floor = 0): { ok: boolean; why?: string } {
  const def = kind === 'decor' ? (isKey(DECOR, type) ? DECOR[type] : null) : (isKey(FIXTURES, type) ? FIXTURES[type] : null);
  if (!def) return { ok: false, why: 'Unknown item' };
  if (!Number.isInteger(floor) || floor < 0 || floor >= floorsOf(s)) return { ok: false, why: 'Build that floor first' };
  if (kind === 'fixture' && 'cats' in def && !def.cats.some(c => floorOfCat(c) === floor)) {
    const home = FLOORS[floorOfCat(def.cats[0])];
    return { ok: false, why: `This goes on the ${home.name} floor ${home.icon}` };
  }
  void rotIn;   // side-on, a fixture's facing comes from its row (rowRot)
  if (x < 1 || x > W - 2) return { ok: false, why: 'Out of bounds' };
  if (kind === 'fixture' ? !(y === BACK_ROW || (y === FRONT_ROW && 'low' in def && def.low)) : !(y === BACK_ROW || y === FRONT_ROW || ('walk' in def && def.walk && y > 0 && y < H - 1))) {
    return { ok: false, why: kind === 'fixture' && y === FRONT_ROW ? 'Only low displays fit in the front row' : kind === 'fixture' ? 'Shelves stand against the back wall' : 'Put it by the back wall or in the front row' };
  }
  const rot = kind === 'fixture' ? rowRot(y) : 0;
  const tiles = tilesAt(def.w, x, y, rot);
  const others = [...s.fixtures.map(f => ({ ...f, kind: 'fixture' as const })), ...s.decor.map(d => ({ ...d, kind: 'decor' as const }))].filter(o => o.id !== ignoreId && fl(o) === floor);
  const taken = new Set(others.flatMap(o => fixtureTiles(o)).map(([a, b]) => key(a, b)));
  for (const [tx, ty] of tiles) {
    if (tx < 1 || ty < 1 || tx > W - 2 || ty > H - 2) return { ok: false, why: 'Out of bounds' };
    if (tx > buildMaxX(s.zone)) return { ok: false, why: 'Expand the shop to build here 🏗️' };
    if (RESERVED.has(key(tx, ty))) return { ok: false, why: 'Keep this spot clear' };
    if (taken.has(key(tx, ty))) return { ok: false, why: 'Something is already here' };
  }
  const fixtures: FixtureSpot[] = s.fixtures.filter(f => f.id !== ignoreId && fl(f) === floor);
  const decor: DecorSpot[] = s.decor.filter(d => d.id !== ignoreId && fl(d) === floor);
  if (kind === 'decor') decor.push({ type: type as DecorType, x, y, rot }); else fixtures.push({ type: type as FixtureType, x, y, rot });
  const g = buildGrid(fixtures, decor, s.zone, floor);
  // upstairs everything must be reachable from the stairs; downstairs from the door (and the stairs, once there are some)
  const reach = floor ? flood(g, STAIRS.x, STAIRS.y) : flood(g, ENTRY.x, ENTRY.y);
  const stairs: XY[] = floorsOf(s) > 1 ? [[STAIRS.x, STAIRS.y]] : [];
  const must: XY[] = floor ? [] : [[PALLET_SPOT.x, PALLET_SPOT.y], [STOCKROOM_DOOR.x, STOCKROOM_DOOR.y], [CAT_BOWL_SPOT.x, CAT_BOWL_SPOT.y], ...TILLS.flatMap(t => t.queue), ...stairs];
  for (const [mx, my] of must) if (!reach.has(key(mx, my))) return { ok: false, why: 'That would block the way' };
  for (const f of fixtures) if (!accessTiles(f).some(([ax, ay]) => reach.has(key(ax, ay)))) return { ok: false, why: 'Customers could not reach a shelf' };
  return { ok: true };
}
function flood(g: Grid, sx: number, sy: number): Set<string> {
  const seen = new Set([key(sx, sy)]);
  const q: XY[] = [[sx, sy]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (seen.has(k) || !walkable(g, nx, ny)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}

// ---------------------------------------------------------------- player movement

export const playerSpeed = () => PLAYER_SPEED;

export function movePlayer(s: S, p: Player, dx: number, dy: number, dt: number, speed = PLAYER_SPEED): boolean {
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return false;
  dx /= Math.max(1, len); dy /= Math.max(1, len);
  const g = grid(s, fl(p));
  // the street door is for customers coming and going: shopkeepers stay inside (x >= 1)
  const blocked = (x: number, y: number) => x < 1 || !walkable(g, Math.floor(x), Math.floor(y));
  const r = PLAYER_R;
  const box = (x: number, y: number) => blocked(x - r, y - r) || blocked(x + r, y - r) || blocked(x - r, y + r) || blocked(x + r, y + r);
  // If something was built on top of you, you can always walk out.
  const trapped = box(p.x, p.y);
  const hits = trapped ? () => false : box;
  const st = speed * dt;
  const nx = p.x + dx * st; if (!hits(nx, p.y)) p.x = nx;
  const ny = p.y + dy * st; if (!hits(p.x, ny)) p.y = ny;
  const l = Math.hypot(dx, dy);
  p.ax = Math.round(dx / l * 100) / 100; p.ay = Math.round(dy / l * 100) / 100;
  if (Math.abs(dx) >= Math.abs(dy)) { p.fx = Math.sign(dx); p.fy = 0; } else { p.fx = 0; p.fy = Math.sign(dy); }
  return true;
}

// Can the player walk in a straight line from where they stand to (tx, ty)? Used to cut corners off a tile path,
// so clicking somewhere doesn't first send them sideways to the middle of a tile and then back the other way.
export function canWalkStraight(s: S, p: Player, tx: number, ty: number): boolean {
  const g = grid(s, fl(p)), r = PLAYER_R;
  const blocked = (x: number, y: number) => x < 1 || !walkable(g, Math.floor(x), Math.floor(y));
  const d = Math.hypot(tx - p.x, ty - p.y), n = Math.max(1, Math.ceil(d / 0.1));
  for (let i = 1; i <= n; i++) {
    const x = p.x + (tx - p.x) * i / n, y = p.y + (ty - p.y) * i / n;
    if (blocked(x - r, y - r) || blocked(x + r, y - r) || blocked(x - r, y + r) || blocked(x + r, y + r)) return false;
  }
  return true;
}

// ---------------------------------------------------------------- stockroom helpers

export const stockCount = (s: S, p: string): number => s.stock.reduce((a, b) => a + (b.p === p ? b.n : 0), 0);
export const storageCap = (s: S): number => upVal(s, 'storage');
export const boxesUsed = (s: S): number => s.stock.length + s.pallet.length + s.deliveries.length + ((s.staff && s.staff.porter && s.staff.porter.carry) || []).length;
// The share of shoppers who'd still buy a product at this price (thrift is uniform in THRIFT, scaled by
// the cozy and rating factors), as shown in the notebook and on the price tag.
export function buyChance(s: S, prod: Product, price = s.prices[prod.id]): number {
  const f = repPay(s.rep) * (1 + Math.min(cozy(s), COZY_PAY_MAX) * COZY_PAY);
  const need = price / prod.price / f;   // the thrift a shopper needs to pay this
  return Math.max(0, Math.min(1, (THRIFT[1] - need) / (THRIFT[1] - THRIFT[0])));
}
export const onShelf = (s: S, id: string): number => s.fixtures.reduce((a, f) => a + f.rows.reduce((b, r) => b + (r.p === id ? r.n : 0), 0), 0);
export const shelfCapFor = (s: S, id: string): number => s.fixtures.reduce((a, f) => a + f.rows.reduce((b, r) => b + (r.p === id ? rowCap(f.type, id) : 0), 0), 0);
export const incoming = (s: S, id: string): number => s.pallet.concat(s.deliveries, (s.staff && s.staff.porter && s.staff.porter.carry) || []).reduce((a, b) => a + (b.p === id ? b.n : 0), 0);

function takeStock(s: S, p: string, n: number): number {
  let got = 0;
  const boxes = s.stock.filter(b => b.p === p).sort((a, b) => a.n - b.n);
  for (const b of boxes) {
    const t = Math.min(b.n, n - got);
    b.n -= t; got += t;
    if (got >= n) break;
  }
  s.stock = s.stock.filter(b => b.n > 0);
  return got;
}
function boxesNeeded(s: S, p: string, n: number): number {
  const pcs = PRODUCT_BY_ID[p].pcs;
  const room = s.stock.filter(b => b.p === p).reduce((a, b) => a + (pcs - b.n), 0);
  return Math.max(0, Math.ceil((n - room) / pcs));
}
function addStock(s: S, p: string, n: number): void {
  const pcs = PRODUCT_BY_ID[p].pcs;
  for (const b of s.stock) if (b.p === p && b.n < pcs && n > 0) { const t = Math.min(pcs - b.n, n); b.n += t; n -= t; }
  while (n > 0) { const t = Math.min(pcs, n); s.stock.push({ p, n: t }); n -= t; }
}

export const available = (s: S, prod: Product): boolean => s.licenses[prod.cat] && s.level >= prod.lvl && floorOfCat(prod.cat) < floorsOf(s);
export const fits = (f: { type: FixtureType }, prod: Product): boolean => FIXTURES[f.type].cats.includes(prod.cat);

function spend(s: S, pid: string, cost: number): boolean {
  if (s.money < cost - 1e-9) { toast(s, pid, 'Not enough money'); return false; }
  s.money = round2(s.money - cost);
  return true;
}

// ---------------------------------------------------------------- morning prep

// The checklist shown while the shop is closed. Finishing it before opening grows your streak.
export function prepList(s: S): { k: string; icon: string; text: string; done: boolean }[] {
  const labelled = s.fixtures.flatMap(f => f.rows).filter(r => r.p);
  return [
    { k: 'lights', icon: '💡', text: 'Turn on the lights', done: !!s.lights },
    { k: 'clean', icon: '🧹', text: s.mess.length ? `Tidy up (${s.mess.length} left)` : 'Tidy up', done: s.mess.length === 0 },
    { k: 'cat', icon: '🐱', text: `Feed ${CAT_NAME}`, done: !!s.cat.fed },
    { k: 'stock', icon: '🧺', text: labelled.length ? `Stock every row (${labelled.filter(r => r.n > 0).length}/${labelled.length})` : 'Stock a shelf', done: labelled.length > 0 && labelled.every(r => r.n > 0) },
  ];
}

function spawnMess(s: S, type: MessType, x: number, y: number, floor = 0): void {
  if (s.mess.some(m => m.x === x && m.y === y && fl(m) === floor)) return;
  s.mess.push({ id: s.nextId++, type, x, y, ...(floor ? { f: floor } : {}), hp: MESS[type].hp });
}
function randomMessSpot(s: S): XY | null {
  const g = grid(s);
  for (let i = 0; i < 30; i++) {
    const x = 1 + randInt(s, wallX(s.zone) - 1), y = 2 + randInt(s, H - 4);
    if (walkable(g, x, y) && !RESERVED.has(key(x, y))) return [x, y];
  }
  return null;
}

// ---------------------------------------------------------------- commands

export function command(s: S, pid: string, raw: unknown): void {
  const p = s.players[pid];
  if (!p || !raw || typeof raw !== 'object') return;
  const cmd = raw as Command;
  const F = (id: unknown) => s.fixtures.find(f => f.id === Number(id));
  const T = (i: unknown): Till | undefined => s.tills[Number(i)];
  switch (cmd.c) {
    case 'shopName':
      if (typeof cmd.name === 'string' && cmd.name.trim()) s.shopName = cmd.name.trim().slice(0, 18);
      break;
    case 'nameFixture': {          // a custom name for a shelf's sign (empty = back to the category)
      const f = s.fixtures.find(o => o.id === cmd.id);
      if (f) { const n = typeof cmd.name === 'string' ? cmd.name.replace(/\s+/g, ' ').trim().slice(0, 16) : ''; if (n) f.name = n; else delete f.name; }
      break;
    }
    case 'emote':
      { const e = EMOTES.find(x => x === cmd.e); if (e) { p.emote = e; p.emoteT = 2.5; } }
      break;

    // ---- day flow
    case 'open': {
      if (s.phase !== 'closed') return;
      if (!s.lights) return toast(s, pid, 'Turn on the lights first 💡 (switch by the door)');
      const list = prepList(s);
      if (list.every(i => i.done)) {
        s.streak++;
        s.life.bestStreak = Math.max(s.life.bestStreak, s.streak);
        const bonus = (5 + s.level * 3 + Math.min(s.streak, 10) * 2) * PESO;
        s.money = round2(s.money + bonus); s.stats.prepBonus = bonus;
        addXp(s, 5 + s.streak);
        emit(s, { type: 'prep', text: `✅ Perfect prep! +${peso(bonus, false)} · 🔥 ${s.streak}-day streak` });
      } else if (s.streak) {
        emit(s, { type: 'toast', text: `Prep streak lost (was ${s.streak}) · finish the checklist before opening` });
        s.streak = 0;
      }
      s.phase = 'open'; s.time = 0; s.spawnTimer = 1.5; s.life.opened++; s.combo = 0;
      for (const o of [...s.fixtures, ...s.decor]) delete o.fresh;
      emit(s, { type: 'open', text: `Day ${s.day}: the shop is open!` });
      break;
    }
    case 'endDay': if (s.phase === 'after') endDay(s); break;
    case 'eveJob': {
      const job = EVE_JOBS.find(j => j.k === cmd.k);
      s.eve = s.eve || {};
      if (!job || s.phase !== 'after' || s.eve[job.k]) return;
      s.eve[job.k] = cmd.skip ? 'skip' : 'done';
      if (!cmd.skip) {
        const tip = round2(job.tip * PESO * (1 + rnd(s) * 0.3));
        s.money = round2(s.money + tip); s.stats.tips = round2(s.stats.tips + tip);
        addXp(s, 3);
        emit(s, { type: 'evejob', player: pid, text: `✨ ${job.name}: done! +${peso(tip)}` });
      }
      if (EVE_JOBS.every(j => s.eve[j.k] === 'done')) { s.rep = Math.min(5, s.rep + 0.05); emit(s, { type: 'prep', text: '🌙 The shop is tidy for tonight! Reputation +0.05' }); }
      break;
    }
    case 'nextDay': if (s.phase === 'summary') nextDay(s); break;
    case 'lights':
      s.lights = !s.lights;
      if (s.lights) s.life.lights++;
      emit(s, { type: 'lights', on: s.lights });
      break;

    // ---- wholesaler & stockroom
    case 'order': {
      const items = Object.entries(cmd.items && typeof cmd.items === 'object' ? cmd.items : {})
        .map(([id, q]): [Product | undefined, number] => [PRODUCT_BY_ID[id], Math.max(0, Math.min(40, Math.floor(Number(q) || 0)))])
        .filter((e): e is [Product, number] => !!e[0] && e[1] > 0 && available(s, e[0]));
      if (!items.length) return;
      const boxes = items.reduce((a, [, q]) => a + q, 0);
      if (boxesUsed(s) + boxes > storageCap(s)) return toast(s, pid, `The stockroom only has room for ${storageCap(s) - boxesUsed(s)} more boxes`);
      const cost = round2(items.reduce((a, [prod, q]) => a + prod.box * q, 0));
      if (!spend(s, pid, cost)) return;
      s.stats.spent = round2(s.stats.spent + cost);
      let k = 0;
      for (const [prod, q] of items) for (let i = 0; i < q; i++) s.deliveries.push({ p: prod.id, n: prod.pcs, t: upVal(s, 'express') + (k++) * 0.15 });
      s.life.orders++;
      emit(s, { type: 'order', player: pid, text: `Ordered ${boxes} box${boxes > 1 ? 'es' : ''} 🚚 arriving in ${upVal(s, 'express')}s` });
      break;
    }
    case 'license': {
      if (!isKey(CATS, cmd.k)) return;
      const c = CATS[cmd.k];
      if (!c.license || s.licenses[cmd.k]) return;
      if (s.level < c.license.lvl) return toast(s, pid, `Reach level ${c.license.lvl} first`);
      if (!spend(s, pid, c.license.cost)) return;
      s.licenses[cmd.k] = true;
      emit(s, { type: 'unlock', text: `${c.icon} ${c.name} license! New products at the wholesaler.` });
      break;
    }
    case 'unload': {
      if (!s.pallet.length) return;
      const n = s.pallet.length;
      s.stock.push(...s.pallet);
      s.pallet = [];
      s.life.unloaded++;
      emit(s, { type: 'unload', player: pid, text: `${n} box${n > 1 ? 'es' : ''} moved to the stockroom` });
      break;
    }

    // ---- shelves (cmd.n: how many to put up; the client sends 1 at a time while you hold)
    case 'fill': {
      const f = F(cmd.f), row = f && f.rows[Number(cmd.r)];
      if (!row) return;
      const prodId = row.p && (row.n > 0 || !cmd.p) ? row.p : str(cmd.p);
      const prod = PRODUCT_BY_ID[prodId] as Product | undefined;
      if (!prod) {
        const fitting = [...new Set(s.stock.map(b => b.p))].filter(id => fits(f, PRODUCT_BY_ID[id]));
        if (!fitting.length) return shelfMsg(s, pid, 'No boxes in the stockroom fit this shelf', `${FIXTURES[f.type].name}: ${FIXTURES[f.type].cats.map(c => CATS[c].name).join(', ')}`);
        return;
      }
      if (!fits(f, prod)) return shelfMsg(s, pid, `${prod.name} doesn't go on a ${FIXTURES[f.type].name.toLowerCase()}`, `It needs a fixture for ${CATS[prod.cat].name.toLowerCase()}`);
      const cap = rowCap(f.type, prod.id);
      if (row.n >= cap) return emit(s, { type: 'rowFull', player: pid });
      if (!stockCount(s, prod.id)) return shelfMsg(s, pid, `No ${prod.name} left in the stockroom`, 'Order more from the wholesaler');
      const want = Math.max(1, Math.min(cap - row.n, Math.floor(Number(cmd.n) || cap)));
      const amt = takeStock(s, prod.id, want);
      row.p = prod.id; row.n += amt;
      s.stats.stocked += amt; s.life.stocked += amt;
      emit(s, { type: 'stock', f: f.id, r: Number(cmd.r), n: row.n, cap, player: pid, text: `+${amt}` });
      break;
    }
    case 'takeBack': {
      const f = F(cmd.f), row = f && f.rows[Number(cmd.r)];
      if (!row || !row.p) return;
      if (row.n > 0) {
        if (s.stock.length + s.pallet.length + boxesNeeded(s, row.p, row.n) > storageCap(s)) return shelfMsg(s, pid, 'The stockroom is full');
        addStock(s, row.p, row.n);
        emit(s, { type: 'takeBack', player: pid });
      }
      row.p = null; row.n = 0;
      break;
    }
    case 'price': {
      const prod = PRODUCT_BY_ID[str(cmd.p)] as Product | undefined;
      const v = Number(cmd.v);
      if (!prod || !Number.isFinite(v)) return;
      s.prices[prod.id] = round2(Math.min(prod.price * 3, Math.max(1, Math.round(v * 4) / 4)));
      break;
    }

    // ---- tidying & the cat
    case 'clean': {
      const m = s.mess.find(m => m.id === Number(cmd.id));
      if (!m || fl(m) !== fl(p) || Math.hypot(m.x + 0.5 - p.x, m.y + 0.5 - p.y) > 2.2) return;
      m.hp--;
      emit(s, { type: 'scrub', x: m.x + 0.5, y: m.y + 0.5 });
      if (m.hp <= 0) {
        s.mess = s.mess.filter(o => o !== m);
        s.stats.cleaned++; s.life.cleaned++;
        addXp(s, 1);
        emit(s, { type: 'clean', x: m.x + 0.5, y: m.y + 0.5, text: '✨' });
      }
      break;
    }
    case 'feed': {
      const cat = s.cat;
      if (cat.fed) return toast(s, pid, `${CAT_NAME} is full 😺`);
      if (!spend(s, pid, CAT_FOOD_COST)) return;
      cat.fed = true; s.life.fed++;
      cat.state = 'sit'; cat.t = 5; cat._path = [];
      emit(s, { type: 'pet', x: CAT_BOWL.x + 0.5, y: CAT_BOWL.y + 0.5, text: '😻' });
      break;
    }
    case 'pet': {
      const cat = s.cat;
      if (fl(p) || Math.hypot(cat.x - p.x, cat.y - p.y) > 2.2) return;   // Mochi lives downstairs
      cat.state = 'sit'; cat.t = 4; cat._path = [];
      if (!cat.petted) { cat.petted = true; addXp(s, 2); }
      s.life.pets++;
      emit(s, { type: 'pet', x: cat.x, y: cat.y, text: '💕' });
      break;
    }

    // ---- tills
    case 'tillJoin': {
      const t = T(cmd.i);
      if (!t || !t.open) return;
      if (t.op && t.op !== pid && s.players[t.op]) return toast(s, pid, `${s.players[t.op].name} is already on this till`);
      for (const o of s.tills) if (o.op === pid) o.op = null;
      t.op = pid;
      const c = tillCashier(TILLS[Number(cmd.i)]);
      p.x = c.x; p.y = c.y; p.fx = 1; p.fy = 0; p.ax = 1; p.ay = 0;
      break;
    }
    case 'tillLeave': for (const t of s.tills) if (t.op === pid) t.op = null; break;
    case 'scan': {
      const t = T(cmd.i);
      if (!t || t.stage !== 'scan') return;
      const it = t.belt[Number(cmd.k)];
      if (it && !it.sc) scan(s, t, it);
      break;
    }
    case 'scanAll': {
      const t = T(cmd.i);
      if (!t || t.stage !== 'scan' || !upVal(s, 'scanner')) return;
      for (const it of t.belt) if (!it.sc && t.stage === 'scan') scan(s, t, it);
      break;
    }
    case 'bag': {
      const t = T(cmd.i);
      if (!t || t.stage !== 'bag') return;
      const it = t.belt[Number(cmd.k)];
      if (it && it.sc && !it.bg) bagItem(s, t, it);
      break;
    }
    case 'card': { const t = T(cmd.i); if (t && t.stage === 'pay' && t.method === 'card') finish(s, Number(cmd.i), pid); break; }
    case 'cash': {
      const t = T(cmd.i);
      if (!t || t.stage !== 'pay' || t.method !== 'cash') return;
      t.stage = 'change'; t.gave = 0;
      if (t.given - t.total < 0.005) finish(s, Number(cmd.i), pid);
      break;
    }
    case 'change': {
      const t = T(cmd.i), v = round2(Number(cmd.v));
      if (!t || t.stage !== 'change' || !Number.isFinite(v) || v < 0 || v > 5000) return;
      t.gave = round2(t.gave + v);
      const due = round2(t.given - t.total);
      const c = s.customers.find(c => c.id === t.cust);
      if (t.gave < due - 0.005) {
        if (c) { c.mood -= 6; cEmote(c, '🤨'); }
        toast(s, pid, `"I'm still owed ${peso(due - t.gave)} po!"`);
        return;
      }
      finish(s, Number(cmd.i), pid);
      break;
    }

    // ---- edit mode
    case 'place': {
      if (!isEdit(s)) return toast(s, pid, 'Close the shop to rearrange it');
      const kind = cmd.kind === 'decor' ? 'decor' : 'fixture';
      const type = str(cmd.type);
      const def = kind === 'decor' ? (isKey(DECOR, type) ? DECOR[type] : null) : (isKey(FIXTURES, type) ? FIXTURES[type] : null);
      if (!def) return;
      if (s.level < def.lvl) return toast(s, pid, `Reach level ${def.lvl} first`);
      if (def.license && !s.licenses[def.license]) return toast(s, pid, `Needs the ${CATS[def.license].name} license`);
      const x = Math.floor(num(cmd.x)), y = Math.floor(num(cmd.y)), rot = kind === 'fixture' ? rowRot(y) : 0, floor = Math.floor(num(cmd.f) || 0);
      const ok = canPlace(s, kind, type, x, y, undefined, rot, floor);
      if (!ok.ok) return toast(s, pid, ok.why ?? '');
      if (!spend(s, pid, def.cost)) return;
      // 'fresh' items (placed since the shop last opened) can be returned for a full refund.
      const at = { x, y, ...(floor ? { f: floor } : {}) };
      if (kind === 'decor') s.decor.push({ id: s.nextId++, type: type as DecorType, ...at, fresh: true, ...(rot ? { rot } : {}) });
      else s.fixtures.push({ id: s.nextId++, type: type as FixtureType, ...at, rows: emptyRows(type as FixtureType), fresh: true, ...(rot ? { rot } : {}) });
      emit(s, { type: 'place', player: pid, kind, id: s.nextId - 1, text: `${def.name} placed!` });
      break;
    }
    case 'rotate': {           // turn a placed shelf a quarter in place
      if (!isEdit(s)) return toast(s, pid, 'Close the shop to rearrange it');
      const kind = cmd.kind === 'decor' ? 'decor' : 'fixture';
      const o = (kind === 'decor' ? s.decor : s.fixtures as (Fixture | Decor)[]).find(o => o.id === Number(cmd.id));
      if (!o) return;
      // side-on, everything faces the aisle: a shelf's facing comes from its row, so there's nothing to turn
      return toast(s, pid, 'Shelves always face the aisle');
    }
    case 'move': {
      if (!isEdit(s)) return;
      const kind = cmd.kind === 'decor' ? 'decor' : 'fixture';
      const o = (kind === 'decor' ? s.decor : s.fixtures as (Fixture | Decor)[]).find(o => o.id === Number(cmd.id));
      if (!o) return;
      const x = Math.floor(num(cmd.x)), y = Math.floor(num(cmd.y)), rot = kind === 'fixture' ? rowRot(y) : 0;
      const ok = canPlace(s, kind, o.type, x, y, o.id, rot, fl(o));
      if (!ok.ok) return toast(s, pid, ok.why ?? '');
      o.x = x; o.y = y; if (rot) o.rot = rot; else delete o.rot;
      emit(s, { type: 'place' });
      break;
    }
    case 'sell': {
      if (!isEdit(s)) return;
      if (cmd.kind === 'decor') {
        const d = s.decor.find(o => o.id === Number(cmd.id));
        if (!d) return;
        s.decor = s.decor.filter(o => o !== d);
        s.money = round2(s.money + DECOR[d.type].cost * (d.fresh ? 1 : SELL_BACK));
      } else {
        const f = F(cmd.id);
        if (!f) return;
        const need = f.rows.reduce((a, r) => a + (r.n && r.p ? boxesNeeded(s, r.p, r.n) : 0), 0);
        if (s.stock.length + s.pallet.length + need > storageCap(s)) return toast(s, pid, 'No room in the stockroom for the items on it');
        for (const r of f.rows) if (r.n && r.p) addStock(s, r.p, r.n);
        s.fixtures = s.fixtures.filter(o => o !== f);
        s.money = round2(s.money + FIXTURES[f.type].cost * (f.fresh ? 1 : SELL_BACK));
      }
      emit(s, { type: 'sell', player: pid, text: 'Removed. The money is back in your till.' });
      break;
    }
    case 'buyFloor': {          // build the next floor up
      const n = floorsOf(s), def = FLOORS[n];
      if (!def || !isEdit(s)) return;
      if (s.level < def.lvl) return toast(s, pid, `Reach level ${def.lvl} first`);
      if (!flood(grid(s, 0), ENTRY.x, ENTRY.y).has(key(STAIRS.x, STAIRS.y))) return toast(s, pid, 'Clear the spot by the back wall where the stairs go first');
      if (!spend(s, pid, def.cost)) return;
      s.floors = n + 1;
      emit(s, { type: 'unlock', text: `${def.icon} The ${def.name} floor is open upstairs!` });
      break;
    }
    case 'stairs': {            // go up or down from the foot of the stairs
      const to = Math.floor(num(cmd.to));
      if (!Number.isInteger(to) || to < 0 || to >= floorsOf(s) || to === fl(p)) return;
      if (Math.hypot(p.x - STAIRS.x - 0.5, p.y - STAIRS.y - 0.5) > 1.6) return;
      if (to) p.f = to; else delete p.f;
      p.x = STAIRS.x + 0.5; p.y = STAIRS.y + 0.5; p.fx = 0; p.fy = 1;
      emit(s, { type: 'stairs', player: pid, f: to, quiet: true });
      break;
    }
    case 'expand': {
      const e = EXPANSIONS[s.zone];
      if (!e || !isEdit(s)) return;
      if (s.level < e.lvl) return toast(s, pid, `Reach level ${e.lvl} first`);
      if (!spend(s, pid, e.cost)) return;
      s.zone++;
      emit(s, { type: 'unlock', text: `🏗️ ${e.name} is yours! More room to build.` });
      break;
    }
    case 'upgrade': {
      if (!isKey(UPGRADES, cmd.k)) return;
      const u = UPGRADES[cmd.k];
      const tier = s.up[cmd.k];
      if (tier >= u.costs.length) return;
      if (s.level < u.need[tier]) return toast(s, pid, `Reach level ${u.need[tier]} first`);
      if (!spend(s, pid, u.costs[tier])) return;
      s.up[cmd.k] = tier + 1;
      emit(s, { type: 'unlock', text: `${u.icon} ${u.name} upgraded!` });
      break;
    }
    case 'buyTill': {
      const i = Number(cmd.i), t = T(i);
      if (!t || t.open) return;
      if (s.level < TILLS[i].lvl) return toast(s, pid, `Reach level ${TILLS[i].lvl} first`);
      if (!spend(s, pid, TILLS[i].cost)) return;
      t.open = true;
      emit(s, { type: 'unlock', text: `Till ${i + 1} is open! 🧾` });
      break;
    }
    case 'hire': {
      if (!isKey(STAFF, cmd.role)) return;
      const st = STAFF[cmd.role], role = cmd.role;
      if (s.level < st.lvl) return toast(s, pid, `Reach level ${st.lvl} first`);
      if (role === 'cashier') {
        const t = T(cmd.i);
        if (!t || !t.open || t.staff) return;
        if (!spend(s, pid, st.cost)) return;
        t.staff = true;
      } else {
        if (s.staff[role]) return;
        if (!spend(s, pid, st.cost)) return;
        s.staff[role] = newWorker(s, role);
      }
      emit(s, { type: 'hired', text: `${st.icon} ${st.name} hired! They start right away.` });
      break;
    }
    case 'skill': {             // train one of a helper's skills (raises their wage)
      if (!isKey(STAFF, cmd.role) || !SKILLS.includes(cmd.k as Skill)) return;
      const st = STAFF[cmd.role], role = cmd.role, k = cmd.k as Skill;
      const crew: Crew | undefined = role === 'cashier' ? (s.tills.some(t => t.staff) ? s.cashier : undefined) : s.staff[role];
      if (!crew) return;
      const lvl = crew.skills[k];
      if (lvl >= SKILL_MAX) return;
      if (!spend(s, pid, skillCost(st, lvl))) return;
      crew.skills[k] = lvl + 1;
      emit(s, { type: 'hired', text: `🎓 ${crew.name} the ${st.name.toLowerCase()} trained: ${k} ${lvl + 1}. Wage now ${peso(staffWage(st, crew.skills))} a day.` });
      break;
    }
    case 'fire': {
      if (!isKey(STAFF, cmd.role)) return;
      const st = STAFF[cmd.role], role = cmd.role;
      if (role === 'cashier') { const t = T(cmd.i); if (t) t.staff = false; }
      else {
        const w = s.staff[role];
        if (!w) return;
        if (w.carry && role === 'porter') s.stock.push(...w.carry);
        delete s.staff[role];
      }
      emit(s, { type: 'toast', player: pid, text: `${st.icon} ${st.name} has the rest of the week off. Re-hire any time.` });
      break;
    }

    // ---- mail
    // ---- phone orders
    case 'pack': {               // put one item from the shelves into the crate
      const o = (s.phone || []).find(o => o.id === Number(cmd.id) && o.state === 'open');
      const p = str(cmd.p), want = o && o.items.find(i => i.p === p);
      if (!o || !want) return;
      if ((o.packed[p] || 0) >= want.q) return toast(s, pid, 'That one is already packed');
      // take from the fullest row that has it
      let row: Fixture['rows'][number] | null = null;
      for (const f of s.fixtures) for (const r of f.rows) if (r.p === p && r.n > 0 && (!row || r.n > row.n)) row = r;
      if (!row) return toast(s, pid, `No ${PRODUCT_BY_ID[p].name} on the shelves`);
      row.n--; o.packed[p] = (o.packed[p] || 0) + 1;
      emit(s, { type: 'packed', player: pid, id: o.id, p });
      break;
    }
    case 'sendOrder': {          // the courier takes the crate; pay for what's in it
      const o = (s.phone || []).find(o => o.id === Number(cmd.id) && o.state === 'open');
      if (!o) return;
      const value = o.items.reduce((a, i) => a + s.prices[i.p] * Math.min(i.q, o.packed[i.p] || 0), 0);
      if (value <= 0) return toast(s, pid, 'The crate is empty: pack something first');
      const full = o.items.every(i => (o.packed[i.p] || 0) >= i.q);
      const pay = round2(value * PHONE.markup * (full ? 1 + PHONE.fullBonus : 1));
      o.state = 'sent'; o.paid = pay;
      s.money = round2(s.money + pay); s.stats.revenue = round2(s.stats.revenue + pay); s.life.revenue = round2(s.life.revenue + pay);
      addXp(s, full ? 6 : 3);
      if (full) s.friends[o.who] = (s.friends[o.who] || 0) + 1;
      emit(s, { type: 'phoneSent', id: o.id, text: `📦 Crate sent to ${o.who}: +${peso(pay)}${full ? ' (complete!)' : ''}` });
      break;
    }

    case 'setAside': {
      const m = s.mail.find(m => m.id === Number(cmd.id));
      if (!m || m.state !== 'new') return;
      if (stockCount(s, m.p) < m.n) return toast(s, pid, `You need ${m.n} ${PRODUCT_BY_ID[m.p].name} in the stockroom`);
      takeStock(s, m.p, m.n);
      m.state = 'ready';
      emit(s, { type: 'mail', text: `Set aside for ${m.who}. They'll pick it up tonight 💌` });
      break;
    }
  }
}

function shelfMsg(s: S, player: string, text: string, sub?: string): void { emit(s, { type: 'shelfMsg', player, text, sub }); }

// ---------------------------------------------------------------- pathfinding

const DIRS: XY[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function bfs(g: Grid, sx: number, sy: number, goals: Set<string>): XY[] | null {
  if (goals.has(key(sx, sy))) return [];
  const prev = new Map<string, string | null>([[key(sx, sy), null]]);
  const q: XY[] = [[sx, sy]];
  for (let qi = 0; qi < q.length; qi++) {
    const [x, y] = q[qi];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (prev.has(k) || !walkable(g, nx, ny)) continue;
      prev.set(k, key(x, y));
      if (goals.has(k)) {
        const path: XY[] = [];
        let cur: string | null | undefined = k;
        while (cur && cur !== key(sx, sy)) { const [px, py] = cur.split(',').map(Number); path.push([px, py]); cur = prev.get(cur); }
        return path.reverse();
      }
      q.push([nx, ny]);
    }
  }
  return null;
}

// Where the pos-th customer in till i's line stands. The marked spots come first; a longer line
// carries on over the nearest free floor beyond the last spot (breadth-first, in a fixed order so
// every co-op client agrees), never onto another till's spots, so nobody stacks on one tile.
export function queueSpot(s: S, i: number, pos: number): XY {
  const spots = TILLS[i].queue;
  if (pos < spots.length) return spots[pos];
  const g = grid(s), marked = new Set(TILLS.flatMap(t => t.queue).map(([x, y]) => key(x, y)));
  const [sx, sy] = spots[spots.length - 1];
  const seen = new Set([key(sx, sy)]), q: XY[] = [[sx, sy]], extra: XY[] = [];
  const want = pos - spots.length;
  for (let k = 0; k < q.length && extra.length <= want; k++) {
    const [x, y] = q[k];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, kk = key(nx, ny);
      if (seen.has(kk) || !walkable(g, nx, ny) || nx < 2 || ny < 2) continue;   // not in the doorway or the back row
      seen.add(kk); q.push([nx, ny]);
      if (!marked.has(kk)) extra.push([nx, ny]);
    }
  }
  return extra[want] ?? spots[spots.length - 1];
}

// Plan a walk to any of `goals` on `floor`. On another floor: walk to the stairs, and keep the path from
// the stairs on the other floor for after the climb (moveAlong does the climbing).
function walkTo(s: S, c: Walker, goals: Set<string>, floor = 0): boolean {
  const here = fl(c), sx = Math.floor(c.x), sy = Math.floor(c.y);
  delete c._via; delete c._climb;
  if (floor === here) {
    const path = bfs(grid(s, here), sx, sy, goals);
    c._path = path || [];
    return !!path;
  }
  const toStairs = bfs(grid(s, here), sx, sy, new Set([key(STAIRS.x, STAIRS.y)]));
  const after = toStairs && bfs(grid(s, floor), STAIRS.x, STAIRS.y, goals);
  if (!toStairs || !after) { c._path = []; return false; }
  c._path = toStairs; c._via = { f: floor, path: after };
  return true;
}

function moveAlong(c: Walker, dt: number, speed = CUSTOMER_SPEED): boolean {
  if ((!c._path || c._path.length === 0) && c._via) {
    // at the foot of the stairs: climb, then come out on the other floor
    c._climb = (c._climb ?? CLIMB_TIME) - dt;
    if (c._climb > 0) return false;
    if (c._via.f) c.f = c._via.f; else delete c.f;
    c.x = STAIRS.x + 0.5; c.y = STAIRS.y + 0.5;
    c._path = c._via.path; delete c._via; delete c._climb;
  }
  if (!c._path || c._path.length === 0) return true;
  let budget = speed * dt;
  while (budget > 0 && c._path.length) {
    const [tx, ty] = c._path[0];
    const gx = tx + 0.5, gy = ty + 0.5;
    const dx = gx - c.x, dy = gy - c.y, d = Math.hypot(dx, dy);
    if (d > 0.001) { if (Math.abs(dx) > Math.abs(dy)) { c.fx = Math.sign(dx); c.fy = 0; } else { c.fx = 0; c.fy = Math.sign(dy); } }
    if (d <= budget) { c.x = gx; c.y = gy; budget -= d; c._path.shift(); }
    else { c.x += dx / d * budget; c.y += dy / d * budget; budget = 0; }
  }
  return c._path.length === 0 && !c._via;   // reaching the stairs is not arriving: the climb comes next
}

// ---------------------------------------------------------------- customers

// Plan today's visits: a few regulars pick a time and a short list from what the shop is licensed to sell.
export function planToday(s: S): void {
  const avail = PRODUCTS.filter(p => available(s, p));
  const n = PLANNED_VISITS + (isMarketDay(s.day) ? 1 : 0);
  const who = shuffle(s, NEIGHBORS.slice()).slice(0, n);
  const visits: NonNullable<S['today']>['visits'] = who.map((reg) => {
    const favs = avail.filter(p => p.cat === reg.fav), pool = favs.length ? favs : avail;
    const wants: { p: string; q: number }[] = [];
    for (let k = 0; k < 2 && pool.length; k++) { const p = pick(s, pool).id; if (!wants.some(w => w.p === p)) wants.push({ p, q: 1 + randInt(s, 2) }); }
    return { who: reg.name, at: Math.round(rand(s, 0.1, 0.85) * 100) / 100, wants };
  }).filter(v => v.wants.length).sort((a, b) => a.at - b.at);
  s.today = { visits };
}

function spawnCustomer(s: S, planned?: NonNullable<S['today']>['visits'][number]): void {
  const shown = [...new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)).filter((p): p is string => !!p))];
  if (!shown.length) return;
  const extra = PRODUCTS.filter(p => available(s, p) && !shown.includes(p.id)).map(p => p.id);
  // Sometimes a regular neighbour drops by; they love one aisle in particular.
  let reg = planned ? NEIGHBORS.find(n => n.name === planned.who) || null : null;
  const plannedToday = new Set((s.today?.visits || []).filter(v => !v.done).map(v => v.who));
  if (!planned && chance(s, isMarketDay(s.day) ? MARKET.regulars : 0.3)) {
    const here = new Set(s.customers.map(c => c.reg));
    const free = NEIGHBORS.filter(n => !here.has(n.name) && !plannedToday.has(n.name));   // planned regulars keep their time
    if (free.length) reg = pick(s, free);
  }
  const count = 1 + randInt(s, 3) + (s.level >= 5 ? 1 : 0) + (isMarketDay(s.day) && chance(s, MARKET.extraItem) ? 1 : 0);
  // the weather puts some things on people's minds (only what the shop actually shows)
  const want = WEATHER_WANTS[s.weather], weatherPicks = want ? shown.filter(id => want.items.includes(id)) : [];
  const list: Customer['list'] = [];
  // the rush crowd has its favourites too
  const rush = rushAt(s.time / DAY_LEN), rushPicks = rush ? shown.filter(id => rush.items.includes(id)) : [];
  if (planned) list.push(...planned.wants.map(w => ({ ...w })));   // exactly what they said they'd want
  else if (reg) {
    const favs = shown.filter(id => PRODUCT_BY_ID[id].cat === reg.fav);
    if (favs.length) list.push({ p: pick(s, favs), q: 2 });
  }
  for (let i = list.length; i < (planned ? 0 : count); i++) {
    const from = rushPicks.length && chance(s, rush!.wants) ? rushPicks
      : weatherPicks.length && chance(s, want.chance) ? weatherPicks : (chance(s, 0.12) && extra.length) ? extra : shown;
    const p = pick(s, from);
    if (!list.some(l => l.p === p)) list.push({ p, q: chance(s, 0.7) ? 1 : 2 });
  }
  const [dx, dy] = pick(s, DOOR);
  const cz = cozy(s);
  s.customers.push({
    id: s.nextId++, x: dx + 0.5, y: dy + 0.5, fx: 1, fy: 0,
    look: reg ? reg.hue : randInt(s, 360), hat: reg ? 1 + (reg.hue % 3) : randInt(s, 4),
    reg: reg ? reg.name : null,
    list, idx: 0, basket: [], mood: Math.min(100, 75 + cz + (reg ? 5 : 0)), state: 'decide', timer: 0, wait: 0, till: -1,
    thrift: rand(s, THRIFT[0], THRIFT[1]) * (1 + Math.min(cz, COZY_PAY_MAX) * COZY_PAY), emote: null, emoteT: 0,
    rain: s.weather === 'rain' && chance(s, 0.7),
    _path: [], _fix: -1, _seen: [],
  });
  const nc = s.customers[s.customers.length - 1];
  if (walkTo(s, nc, new Set([key(BASKET_SPOT.x, BASKET_SPOT.y)]))) nc.state = 'toBaskets';
  else { nc.hasBasket = true; s.basketsOut = (s.basketsOut || 0) + 1; }
  emit(s, { type: 'enter' });
  // a regular says hello as they come in
  if (reg) emit(s, { type: 'greet', who: reg.name, x: dx + 0.5, y: dy + 1.2, quiet: true });
}

function cEmote(c: Customer, e: string): void { c.emote = e; c.emoteT = 1.8; }

function fixturesWith(s: S, p: string, needStock: boolean): Fixture[] {
  return s.fixtures.filter(f => f.rows.some(r => r.p === p && (!needStock || r.n > 0)));
}
function nearestFixture(c: Customer, list: Fixture[]): Fixture {
  let best = list[0], bd = Infinity;
  for (const f of list) {
    const m = fixtureCenter(f), [fx, fy] = ROT_DIR[f.rot || 0];
    const d = Math.abs(m.x + fx - c.x) + Math.abs(m.y + fy - c.y) + (fl(f) === fl(c) ? 0 : 30);   // another floor is a climb away
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}
function goToFixture(s: S, c: Customer, f: Fixture, state: Customer['state']): void {
  c._fix = f.id; c.state = state;
  if (!walkTo(s, c, new Set(accessTiles(f).map(([x, y]) => key(x, y))), fl(f))) { c.idx++; c.state = 'decide'; }
}

function chooseNext(s: S, c: Customer): void {
  if (c.idx >= c.list.length) return goCheckout(s, c);
  const { p } = c.list[c.idx];
  const stocked = fixturesWith(s, p, true);
  if (stocked.length) return goToFixture(s, c, nearestFixture(c, stocked), 'toShelf');
  const labelled = fixturesWith(s, p, false);
  if (labelled.length) { c.timer = 0; return goToFixture(s, c, nearestFixture(c, labelled), 'toEmpty'); }
  s.missing[p] = (s.missing[p] || 0) + 1;
  c.mood -= 10; cEmote(c, '❓'); c.idx++;
}

function takeFromShelf(s: S, c: Customer): boolean {
  const item = c.list[c.idx];
  const f = s.fixtures.find(f => f.id === c._fix);
  const row = f && f.rows.find(r => r.p === item.p && r.n > 0);
  if (!row) return false;
  const prod = PRODUCT_BY_ID[item.p];
  const price = s.prices[item.p];
  const maxPay = prod.price * c.thrift * repPay(s.rep);
  if (price > maxPay) { c.mood -= 8; cEmote(c, '💸'); return true; }
  const q = Math.min(item.q, row.n);
  row.n -= q;
  for (let i = 0; i < q; i++) c.basket.push({ p: item.p, price });
  emit(s, { type: 'take', c: c.id, f: f.id, r: f.rows.indexOf(row), p: item.p, n: q, quiet: true });
  if (price < prod.price * 0.9) { cEmote(c, '😍'); c.mood += 5; }
  return true;
}

function goCheckout(s: S, c: Customer): void {
  if (c.basket.length === 0) { c.mood -= 15; return leave(s, c, '😞'); }
  let best = -1;
  const load = (t: Till) => t.line.length - (t.op || t.staff ? 0.5 : 0);
  s.tills.forEach((t, i) => { if (t.open && (best < 0 || load(t) < load(s.tills[best]))) best = i; });
  c.till = best;
  s.tills[best].line.push(c.id);
  c.state = 'queue'; c.wait = 0; c._qpos = -1;
}

function leave(s: S, c: Customer, emote?: string): void {
  if (c.till >= 0) {
    const t = s.tills[c.till];
    t.line = t.line.filter(id => id !== c.id);
    if (t.cust === c.id) resetTill(t);
    c.till = -1;
  }
  if (emote) cEmote(c, emote);
  if (!c.rated) {
    c.rated = true;
    const stars = c.mood >= 80 ? 5 : c.mood >= 60 ? 4 : c.mood >= 40 ? 3 : c.mood >= 20 ? 2 : 1;
    s.rep = Math.max(1, Math.min(5, s.rep + (stars - s.rep) * 0.05));
    if (stars <= 2) { s.stats.sad++; s.combo = 0; }
  }
  if (c.hasBasket && walkTo(s, c, new Set([key(BASKET_SPOT.x, BASKET_SPOT.y)]))) { c.state = 'returnBasket'; return; }
  dropBasket(s, c);
  c.state = 'leave';
  walkTo(s, c, new Set(DOOR.map(([x, y]) => key(x, y))));
}
function dropBasket(s: S, c: Customer): void { if (c.hasBasket) { c.hasBasket = false; s.basketsOut = Math.max(0, (s.basketsOut || 0) - 1); } }

function faceFixture(s: S, c: Customer): void {
  const f = s.fixtures.find(o => o.id === c._fix), [dx, dy] = ROT_DIR[(f && f.rot) || 0];
  c.fx = -dx; c.fy = -dy;
}
function updateCustomer(s: S, c: Customer, dt: number): void {
  if (c.emoteT > 0) c.emoteT -= dt;
  for (const m of s.mess) {
    if (!c._seen.includes(m.id) && fl(m) === fl(c) && !c._via && Math.abs(m.x + 0.5 - c.x) < 1.2 && Math.abs(m.y + 0.5 - c.y) < 1.2) {
      c._seen.push(m.id); c.mood -= 5; cEmote(c, '🤢');
    }
  }
  switch (c.state) {
    case 'decide': chooseNext(s, c); break;
    case 'toShelf':
      if (moveAlong(c, dt)) { c.state = 'pick'; c.timer = PICK_TIME; faceFixture(s, c); }
      break;
    case 'pick':
      c.timer -= dt;
      if (c.timer <= 0) {
        if (!takeFromShelf(s, c)) { c.state = 'decide'; break; }
        c.idx++; c.state = 'decide';
      }
      break;
    case 'toEmpty':
      if (moveAlong(c, dt)) { c.state = 'waitStock'; c.timer = 0; faceFixture(s, c); cEmote(c, '⏳'); }
      break;
    case 'waitStock': {
      c.timer += dt;
      const { p } = c.list[c.idx];
      const f = s.fixtures.find(f => f.id === c._fix);
      if (f && f.rows.some(r => r.p === p && r.n > 0)) { c.state = 'pick'; c.timer = PICK_TIME; }
      else if (fixturesWith(s, p, true).length) c.state = 'decide';
      else if (c.timer > STOCK_WAIT || !f) { s.missing[p] = (s.missing[p] || 0) + 1; c.mood -= 12; cEmote(c, '😕'); c.idx++; c.state = 'decide'; }
      break;
    }
    case 'queue':
    case 'atTill': {
      const t = s.tills[c.till];
      const pos = t.line.indexOf(c.id);
      if (pos !== c._qpos) {
        c._qpos = pos;
        const [qx, qy] = queueSpot(s, c.till, pos);
        walkTo(s, c, new Set([key(qx, qy)]));
        c.state = 'queue';
      }
      const arrived = moveAlong(c, dt);
      if (arrived && pos === 0 && c.state === 'queue') { c.state = 'atTill'; c.fx = -1; c.fy = 0; }
      else if (arrived && pos > 0) {
        // wait facing the person ahead
        const [ax, ay] = queueSpot(s, c.till, pos - 1);
        const dx = ax + 0.5 - c.x, dy = ay + 0.5 - c.y;
        if (Math.abs(dx) >= Math.abs(dy)) { c.fx = Math.sign(dx); c.fy = 0; } else { c.fx = 0; c.fy = Math.sign(dy); }
      }
      c.wait += dt;
      const served = t.op || t.staff;
      if (c.wait > 25) c.mood -= 1.2 * dt;
      if (c.state === 'atTill' && !served && c.wait > 8) c.mood -= 2.5 * dt;
      if (c.mood <= 0) leave(s, c, '😠');
      break;
    }
    case 'leave':
      if (moveAlong(c, dt)) c.state = 'gone';
      break;
    // the basket stack by the door
    case 'toBaskets':
      if (moveAlong(c, dt)) { c.state = 'grab'; c.timer = 0.55; c.fx = 1; c.fy = 0; }
      break;
    case 'grab':
      c.timer -= dt;
      if (c.timer <= 0) { c.hasBasket = true; s.basketsOut = (s.basketsOut || 0) + 1; c.state = 'decide'; }
      break;
    case 'returnBasket':
      if (moveAlong(c, dt)) { c.state = 'drop'; c.timer = 0.45; c.fx = 1; c.fy = 0; }
      break;
    case 'drop':
      c.timer -= dt;
      if (c.timer <= 0) { dropBasket(s, c); c.state = 'leave'; walkTo(s, c, new Set(DOOR.map(([x, y]) => key(x, y)))); }
      break;
  }
}

// ---------------------------------------------------------------- tills: scan → bag → pay

function resetTill(t: Till): void {
  Object.assign(t, { cust: null, stage: 'idle', belt: [], total: 0, method: null, given: 0, gave: 0, bad: 0, t: 0, _treat: false });
}

function scan(s: S, t: Till, it: BeltItem): void {
  it.sc = 1;
  t.total = round2(t.total + it.price);
  t.t = 0;
  emit(s, { type: 'beep' });
  bagItem(s, t, it);
}

// Heavy goods go in first; putting something heavier on top of a lighter item is a mistake,
// and on top of something fragile it squishes it.
function bagItem(s: S, t: Till, it: BeltItem): void {
  if (t.belt.filter(b => b.bg).length === 0) t.bad = 0;
  const last = t.belt.filter(b => b.bg).sort((a, b) => a.bg - b.bg).pop();
  it.bg = (last ? last.bg : 0) + 1;
  const c = s.customers.find(c => c.id === t.cust);
  if (last && PRODUCT_BY_ID[it.p].wt > PRODUCT_BY_ID[last.p].wt) {
    t.bad++;
    if (PRODUCT_BY_ID[last.p].wt === 1) {
      if (c) { c.mood -= 8; cEmote(c, '😱'); }
      emit(s, { type: 'squish', text: `Oops! The ${PRODUCT_BY_ID[last.p].icon} got squished` });
    } else if (c) c.mood -= 3;
  } else emit(s, { type: 'bagged' });
  if (t.belt.every(b => b.bg)) {
    if (!t.bad && t.belt.length >= 2) {
      s.stats.perfectBags++; s.life.perfectBags++;
      if (c) { c.mood += 6; cEmote(c, '🥰'); }
      emit(s, { type: 'perfectBag', text: '🛍️ Perfect bag!' });
    }
    toPay(s, t);
  }
}

function toPay(s: S, t: Till): void {
  t.stage = 'pay'; t.t = 0;
  t.method = chance(s, 0.55) ? 'card' : 'cash';
  if (t.method === 'cash') {
    t.given = cashGiven(t.total, rnd(s));
  }
}

// What a shopper hands over: the exact amount, a rounder amount (next ₱10, ₱50 or ₱100),
// or the smallest note that covers it, sometimes the next note up.
// r: a random number in [0, 1) from the caller (the sim passes its seeded generator).
export function cashGiven(total: number, r: number): number {
  const up = (step: number) => Math.ceil(total / step - 1e-9) * step;
  const note = PAY_NOTES.find(n => n >= total) || Math.ceil(total / 1000) * 1000;
  const bigger = PAY_NOTES.find(n => n > note) || note;
  const opts = [...new Set([up(10), up(50), up(100), note, bigger])].filter(v => v > total + 1e-9).sort((a, b) => a - b);
  if (r < 0.3 || !opts.length) return round2(total);
  return opts[Math.min(opts.length - 1, Math.floor(((r - 0.3) / 0.7) * opts.length))];
}

function finish(s: S, i: number, pid: string | null): void {
  const t = s.tills[i];
  const c = s.customers.find(c => c.id === t.cust);
  const total = t.total;
  let received = total, exact = false;
  if (t.method === 'cash') {
    const due = round2(t.given - total);
    received = round2(t.given - t.gave);
    exact = !!pid && Math.abs(t.gave - due) < 0.005 && due > 0;
    if (t.gave - due > 0.005) { s.stats.lost = round2(s.stats.lost + t.gave - due); if (c) cEmote(c, '🤑'); }
  }
  const items = t.belt.length;
  if (exact) { s.stats.exact++; s.life.exact++; if (c) c.mood += 8; }
  // Charm: a hired cashier, or the till helper next to you, leaves customers a little happier
  if (c && pid === null && t.staff) c.mood += 2 * s.cashier.skills.charm;
  else if (c && t.op && s.staff.bagger) c.mood += 1.5 * s.staff.bagger.skills.charm;
  const happy = !!c && c.mood >= 70;
  // Happy customers in a row build a combo; the combo grows the tips.
  if (happy) s.combo++; else s.combo = 0;
  s.stats.bestCombo = Math.max(s.stats.bestCombo, s.combo);
  s.life.bestCombo = Math.max(s.life.bestCombo, s.combo);
  let tip = 0;
  if (happy) tip = Math.round((0.25 * PESO + total * 0.06) * (1 + Math.min(s.combo, 10) * 0.1) + (exact ? 0.25 * PESO : 0) + (!t.bad && items >= 2 ? 0.25 * PESO : 0));
  s.money = round2(s.money + received + tip);
  s.stats.tips = round2(s.stats.tips + tip);
  s.stats.revenue = round2(s.stats.revenue + total);
  s.life.revenue = round2(s.life.revenue + total);
  s.stats.sold += items; s.life.sold += items;
  s.stats.served++; s.life.served++;
  for (const b of t.belt) s.stats.byProd[b.p] = (s.stats.byProd[b.p] || 0) + 1;
  let xp = items + (exact ? 2 : 0) + (happy ? 1 : 0) + Math.min(s.combo, 5);
  if (happy) s.stats.happy++;
  if (c) {
    emit(s, { type: 'cash', x: c.x, y: c.y, text: `+${peso(received)}`, tip, combo: happy ? s.combo : 0, till: i, exact });
    if (c.reg && happy) befriend(s, c.reg, c);
  }
  addXp(s, xp);
  t.line = t.line.filter(id => id !== t.cust);
  resetTill(t);
  if (c) { c.till = -1; leave(s, c, happy ? '😊' : c.mood >= 40 ? '🙂' : '😒'); }
}

function befriend(s: S, name: string, c: Customer): void {
  const before = hearts(s, name);
  s.friends[name] = (s.friends[name] || 0) + 1;
  const after = hearts(s, name);
  emit(s, { type: 'like', x: c.x, y: c.y, quiet: true });   // a little heart floats up
  if (after > before) {
    const gift = 10 * PESO * after;
    s.money = round2(s.money + gift); s.stats.gifts = round2(s.stats.gifts + gift);
    addXp(s, 5 * after);
    emit(s, { type: 'friend', x: c.x, y: c.y, text: `💛 ${name} is now a ${after}♥ friend and left you a ${peso(gift, false)} gift!` });
  }
}

function updateTill(s: S, i: number, dt: number): void {
  const t = s.tills[i];
  if (!t.open) return;
  if (t.op && !s.players[t.op]) t.op = null;
  if (!t.cust) {
    const c = s.customers.find(c => c.id === t.line[0]);
    if (c && c.state === 'atTill') {
      resetTill(t);
      t.cust = c.id; t.stage = 'belt';
      t.belt = shuffle(s, c.basket.map(b => ({ p: b.p, price: b.price, sc: 0, bg: 0 })));
    }
    return;
  }
  if (!s.customers.some(c => c.id === t.cust)) return resetTill(t);
  t.t += dt;
  if (t.stage === 'belt' && t.t > 0.8) { t.stage = 'scan'; t.t = 0; }
  const heaviest = () => t.belt.filter(b => !b.sc).sort((a, b) => PRODUCT_BY_ID[b.p].wt - PRODUCT_BY_ID[a.p].wt)[0];
  if (t.stage === 'bag') toPay(s, t);   // older saves
  // A hired till helper scans alongside you, heaviest things first.
  const helper = s.staff.bagger;
  if (t.op && helper && t.stage === 'scan' && t.t > 0.9 / workerSpeed(helper)) {
    // Focus: how often they pick the heaviest item first (otherwise the next one on the belt)
    const it = chance(s, helper.skills.focus / SKILL_MAX) ? heaviest() : t.belt.find(b => !b.sc);
    if (it) scan(s, t, it);
  }
  if (t.op || !t.staff) return;
  // The hired cashier works on their own and always packs neatly.
  const sp = workerSpeed(s.cashier);
  if (t.stage === 'scan' && t.t > 0.6 / sp) {
    // Focus: offers a treat from the counter before the last scan, now and then
    if (!t._treat && t.belt.filter(b => !b.sc).length === 1) {
      t._treat = true;
      const treat = chance(s, 0.05 * s.cashier.skills.focus) ? PRODUCTS.filter(p => available(s, p)).sort((a, b) => a.price - b.price)[0] : null;
      if (treat) t.belt.push({ p: treat.id, price: s.prices[treat.id], sc: 0, bg: 0 });
    }
    const it = heaviest(); if (it) scan(s, t, it);
  }
  else if ((t.stage === 'pay' || t.stage === 'change') && t.t > 1.2 / sp) {
    if (t.method === 'cash') t.gave = round2(t.given - t.total);
    finish(s, i, null);
  }
}

// ---------------------------------------------------------------- stocker, cat, mess

// ---- staff: each worker walks to a job and does it a bit at a time
function goalsNear(s: S, x: number, y: number, floor = 0): Set<string> {
  const g = grid(s, floor), out = new Set<string>();
  for (const [dx, dy] of [[0, 0] as XY, ...DIRS]) if (walkable(g, x + dx, y + dy)) out.add(key(x + dx, y + dy));
  return out;
}
function sendWorker(s: S, w: Worker, task: WorkerTask, goals: Set<string>, floor = 0): void {
  w.task = task; w.t = 0;
  if (!walkTo(s, w, goals, floor)) { w.task = null; w._wait = 2; }
}
function goHome(s: S, w: Worker): void {
  const h = STAFF[w.role].home;
  if (!h || w._home) return;
  if (Math.hypot(w.x - h[0] - 0.5, w.y - h[1] - 0.5) < 0.3) return;
  w._home = true;
  walkTo(s, w, goalsNear(s, h[0], h[1]));
}

const WORKERS: Record<WorkerRole, (s: S, w: Worker, dt: number, sp: number) => void> = {
  janitor(s, w, dt, sp) {
    if (!w.task) {
      let best: S['mess'][number] | null = null, bd = Infinity;
      for (const m of s.mess) { const d = Math.abs(m.x - w.x) + Math.abs(m.y - w.y) + (fl(m) === fl(w) ? 0 : 30); if (d < bd) { bd = d; best = m; } }
      if (best) return sendWorker(s, w, { k: 'mess', id: best.id }, goalsNear(s, best.x, best.y, fl(best)), fl(best));
      return goHome(s, w);
    }
    const task = w.task;
    const m = task.k === 'mess' ? s.mess.find(m => m.id === task.id) : undefined;
    if (!m) { w.task = null; return; }
    if (!moveAlong(w, dt, 2 * sp)) return;
    w.t += dt;
    if (w.t > 0.55 / sp) {
      w.t = 0; m.hp -= 1 + Math.floor((w.skills.focus - 1) / 2);   // Focus: harder scrubs
      emit(s, { type: 'scrub', x: m.x + 0.5, y: m.y + 0.5, quiet: true });
      if (m.hp <= 0) {
        s.mess = s.mess.filter(o => o !== m);
        s.stats.cleaned++; s.life.cleaned++;
        emit(s, { type: 'clean', x: m.x + 0.5, y: m.y + 0.5, text: '✨' });
        w.task = null;
      }
    }
  },
  porter(s, w, dt, sp) {
    if (!w.task) {
      if (s.pallet.length) return sendWorker(s, w, { k: 'pick' }, goalsNear(s, PALLET_SPOT.x, PALLET_SPOT.y));
      return goHome(s, w);
    }
    if (!moveAlong(w, dt, 2 * sp)) return;
    if (w.task.k === 'pick') {
      w.carry = s.pallet.splice(0, 1 + w.skills.focus);   // Focus: one more box per level
      if (!w.carry.length) { w.carry = null; w.task = null; return; }
      sendWorker(s, w, { k: 'drop' }, goalsNear(s, STOCKROOM_DOOR.x, STOCKROOM_DOOR.y));
    } else {
      if (w.carry) { s.stock.push(...w.carry); s.life.unloaded++; emit(s, { type: 'stored', x: w.x, y: w.y, text: `📦 +${w.carry.length}` }); }
      w.carry = null; w.task = null;
    }
  },
  stocker(s, w, dt, sp) {
    if (!w.task) {
      let best: [Fixture, number] | null = null, br = 0.45 + 0.07 * w.skills.focus;   // Focus: tops up sooner
      for (const f of s.fixtures) {
        f.rows.forEach((row, r) => { const cap = rowCap(f.type, row.p); if (row.p && row.n / cap < br && stockCount(s, row.p) > 0) { br = row.n / cap; best = [f, r]; } });
      }
      if (best) {
        const [bf, br2] = best as [Fixture, number];
        return sendWorker(s, w, { k: 'stock', f: bf.id, r: br2 }, new Set(accessTiles(bf).map(([x, y]) => key(x, y))), fl(bf));
      }
      w.carry = null;
      return goHome(s, w);
    }
    const task = w.task;
    if (task.k !== 'stock') { w.task = null; return; }
    const f = s.fixtures.find(f => f.id === task.f), row = f && f.rows[task.r];
    if (!f || !row || !row.p) { w.task = null; return; }
    w.carry = [{ p: row.p, n: 1 }];
    if (!moveAlong(w, dt, 2 * sp)) return;
    w.fx = 0; w.fy = -1;
    w.t += dt;
    const cap = rowCap(f.type, (row || {}).p);
    while (w.t > 0.3 / sp) {
      w.t -= 0.3 / sp;
      if (row.n >= cap || !takeStock(s, row.p, 1)) { w.task = null; w.carry = null; emit(s, { type: 'stock', f: f.id, r: 0, text: '✓', worker: true }); return; }
      row.n++; s.stats.stocked++; s.life.stocked++;
    }
  },
  opener(s, w, dt, sp) {
    if (s.phase !== 'closed') { w.task = null; return goHome(s, w); }
    if (!w.task) {
      if (!s.lights) return sendWorker(s, w, { k: 'lights' }, goalsNear(s, LIGHT_SWITCH.x, LIGHT_SWITCH.y));
      if (!s.cat.fed && s.money >= CAT_FOOD_COST) return sendWorker(s, w, { k: 'feed' }, goalsNear(s, CAT_BOWL_SPOT.x, CAT_BOWL_SPOT.y));
      // Focus: wipes up one mess per level above 1 each morning
      if (w._tidyDay !== s.day) { w._tidyDay = s.day; w._tidied = 0; }
      if ((w._tidied || 0) < w.skills.focus - 1 && s.mess.length) { const m = s.mess[0]; return sendWorker(s, w, { k: 'mess', id: m.id }, goalsNear(s, m.x, m.y, fl(m)), fl(m)); }
      return goHome(s, w);
    }
    if (!moveAlong(w, dt, 2 * sp)) return;
    const tk = w.task;
    if (tk.k === 'mess') {
      const m = s.mess.find(o => o.id === tk.id);
      if (m) { s.mess = s.mess.filter(o => o !== m); s.stats.cleaned++; s.life.cleaned++; w._tidied = (w._tidied || 0) + 1; emit(s, { type: 'clean', x: m.x + 0.5, y: m.y + 0.5, text: '✨' }); }
      w.task = null; return;
    }
    if (w.task.k === 'lights' && !s.lights) { s.lights = true; s.life.lights++; emit(s, { type: 'lights', on: true }); }
    if (w.task.k === 'feed' && !s.cat.fed && s.money >= CAT_FOOD_COST) {
      s.money = round2(s.money - CAT_FOOD_COST); s.cat.fed = true; s.life.fed++;
      emit(s, { type: 'pet', x: CAT_BOWL.x + 0.5, y: CAT_BOWL.y + 0.5, text: '😻' });
    }
    w.task = null;
  },
  buyer(s, w, dt, sp) {
    goHome(s, w);
    moveAlong(w, dt, 2);
    w.t += dt;
    if (w.t < 8 / sp) return;
    w.t = 0;
    // Keep each product on display covered by its shelf space plus a few boxes in the back.
    const reserve = 60 * PESO;
    const items: Record<string, number> = {};
    let boxes = 0, cost = 0;
    for (const id of new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)).filter((p): p is string => !!p))) {
      const prod = PRODUCT_BY_ID[id];
      if (!available(s, prod)) continue;
      const target = shelfCapFor(s, id) + prod.pcs * w.skills.focus;   // Focus: more boxes in reserve
      const have = onShelf(s, id) + stockCount(s, id) + incoming(s, id);
      if (have > target * 0.6) continue;
      let q = Math.ceil((target - have) / prod.pcs);
      while (q > 0 && (boxesUsed(s) + boxes + q > storageCap(s) || s.money - cost - prod.box * q < reserve)) q--;
      if (q > 0) { items[id] = q; boxes += q; cost += prod.box * q; }
    }
    cost = round2(cost * (1 - 0.03 * (w.skills.charm - 1)));   // Charm: haggles a discount
    if (!boxes) return;
    s.money = round2(s.money - cost); s.stats.spent = round2(s.stats.spent + cost);
    let k = 0;
    for (const [id, q] of Object.entries(items)) for (let i = 0; i < q; i++) s.deliveries.push({ p: id, n: PRODUCT_BY_ID[id].pcs, t: upVal(s, 'express') + (k++) * 0.15 });
    s.life.orders++;
    emit(s, { type: 'toast', text: `📋 Buyer ordered ${boxes} box${boxes > 1 ? 'es' : ''} (${peso(cost)})` });
  },
  bagger(s, w) {
    // Stands next to whichever till a player is working.
    const i = s.tills.findIndex(t => t.op);
    const tx = TILLS[Math.max(0, i)].x;
    w.x = tx - 0.5; w.y = 1.3; w.fx = 1; w.fy = 0;
  },
};

function updateWorkers(s: S, dt: number): void {
  for (const w of workers(s)) {
    if (w._wait && w._wait > 0) { w._wait -= dt; continue; }
    const before = w.task;
    WORKERS[w.role](s, w, dt, workerSpeed(w));
    // Charm (janitor, porter, stocker): a friendly word to shoppers nearby every couple of seconds
    if (w.role === 'janitor' || w.role === 'porter' || w.role === 'stocker') {
      w._chat = (w._chat || 0) + dt;
      if (w._chat > 2) {
        w._chat = 0;
        for (const c of s.customers) if (fl(c) === fl(w) && Math.hypot(c.x - w.x, c.y - w.y) < 1.6) c.mood = Math.min(100, c.mood + 0.5 * (w.skills.charm - 1));
      }
    }
    if (w._home && w.task) w._home = false;
    if (w._home && !w.task && !before) { moveAlong(w, dt, 1.5); if (!w._path?.length) w._home = false; }
  }
}

function updateCat(s: S, dt: number): void {
  const cat = s.cat;
  cat.t -= dt;
  // Shoppers Mochi brushes past brighten up (once each)
  if (s.phase === 'open') for (const c of s.customers) {
    if (!c._cat && c.state !== 'leave' && !fl(c) && !c._via && Math.hypot(c.x - cat.x, c.y - cat.y) < 0.9) {
      c._cat = true; c.mood = Math.min(100, c.mood + 6); cEmote(c, '😻');
      emit(s, { type: 'catVisit', x: c.x, y: c.y, quiet: true });
    }
  }
  if (cat._path && cat._path.length) { moveAlong(cat, dt, 1.3); return; }
  if (cat.state === 'walk') { cat.state = chance(s, 0.3) ? 'nap' : 'sit'; cat.t = rand(s, 4, 12); }
  if (cat.t > 0) return;
  const g = grid(s);
  // A hungry cat hangs around its bowl.
  const goHome = !cat.fed || chance(s, 0.25);
  // a fed cat sometimes goes to say hello to a shopper
  const shopper = !goHome && s.phase === 'open' && chance(s, 0.45)
    ? pick(s, s.customers.filter(c => !c._cat && !fl(c) && (c.state === 'pick' || c.state === 'queue' || c.state === 'waitStock')).concat([null as unknown as Customer]))
    : null;
  const tx = goHome ? CAT_BED.x : shopper ? Math.floor(shopper.x) : Math.floor(rand(s, 1, wallX(s.zone)));
  const ty = goHome ? CAT_BED.y : shopper ? Math.floor(shopper.y) : Math.floor(rand(s, 2, H - 1));
  if (walkable(g, tx, ty)) {
    const path = bfs(g, Math.floor(cat.x), Math.floor(cat.y), new Set([key(tx, ty)]));
    if (path && path.length < 16) { cat._path = path; cat.state = 'walk'; return; }
  }
  cat.t = 1;
}

// The phone rings now and then while open (one order at a time); unanswered orders lapse gently.
function updatePhone(s: S, dt: number): void {
  if (s.phase !== 'open' || s.level < PHONE.minLevel) return;
  const t = s.time / DAY_LEN;
  for (const o of s.phone || []) if (o.state === 'open' && t >= o.until) {
    o.state = 'missed';
    emit(s, { type: 'toast', text: `📞 ${o.who} found what they needed elsewhere. No harm done.` });
  }
  if ((s.phone || []).some(o => o.state === 'open')) return;
  s.phoneTimer = (s.phoneTimer ?? rand(s, PHONE.every[0] / 2, PHONE.every[1] / 2)) - dt;
  if (s.phoneTimer > 0) return;
  s.phoneTimer = rand(s, PHONE.every[0], PHONE.every[1]);
  if (t + PHONE.window > 1) return;   // too late in the day to call
  const shown = [...new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)).filter((p): p is string => !!p))];
  if (!shown.length) return;
  const n = Math.min(shown.length, PHONE.kinds[0] + randInt(s, PHONE.kinds[1] - PHONE.kinds[0] + 1));
  const items = shuffle(s, shown.slice()).slice(0, n).map(p => ({ p, q: 1 + randInt(s, PHONE.maxQty) }));
  const who = pick(s, NEIGHBORS).name;
  const o = { id: s.nextId++, who, items, packed: {}, at: t, until: Math.round((t + PHONE.window) * 1000) / 1000, state: 'open' as const };
  (s.phone = s.phone || []).push(o);
  emit(s, { type: 'phone', id: o.id, text: `📞 ${who} is calling with an order!` });
}

function updateMess(s: S, dt: number): void {
  if (s.phase !== 'open') return;
  s.messTimer -= dt;
  if (s.messTimer > 0) return;
  s.messTimer = rand(s, 35, 65);
  const shoppers = s.customers.filter(c => c.state === 'toShelf' || c.state === 'pick' || c.state === 'queue');
  if (!shoppers.length || s.mess.length >= 5) return;
  const c = pick(s, shoppers);
  const x = Math.floor(c.x), y = Math.floor(c.y);
  if (!c._via && !RESERVED.has(key(x, y)) && walkable(grid(s, fl(c)), x, y)) {
    spawnMess(s, pick(s, MESS_TYPES), x, y, fl(c));
    cEmote(c, '😳');
    emit(s, { type: 'spill' });
  }
}

// ---------------------------------------------------------------- days, xp, missions

function addXp(s: S, n: number): void {
  s.xp += n;
  while (s.xp >= xpFor(s.level + 1)) {
    s.level++;
    emit(s, { type: 'levelUp', level: s.level, unlocks: unlocksAt(s.level), text: `Level ${s.level}!` });
  }
}

function reward(s: S, money: number, xp: number): void {
  s.money = round2(s.money + money);
  s.stats.rewards = round2(s.stats.rewards + money);
  addXp(s, xp);
}

export const dailyWages = (s: S): number => round2(s.tills.filter(t => t.staff).length * staffWage(STAFF.cashier, s.cashier.skills)
  + workers(s).reduce((a, w) => a + staffWage(STAFF[w.role], w.skills), 0));

function endDay(s: S): void {
  const st = s.stats;
  st.stars = starGoals(s.level).filter(n => st.served >= n).length;
  st.bonus = st.stars * starBonus(s.level);
  let mailPay = 0;
  for (const m of s.mail) {
    if (m.state === 'ready') { m.state = 'done'; mailPay += m.reward; s.life.mail++; addXp(s, 10); }
    else if (m.state === 'new' && s.day >= m.until) m.state = 'expired';
  }
  st.mailPay = round2(mailPay);
  const wages = dailyWages(s);
  st.expenses = RENT + FIXTURE_UPKEEP * s.fixtures.length + wages;
  s.money = round2(s.money + st.bonus + mailPay - st.expenses);
  st.newRecord = st.served > s.record && st.served > 0;
  st.wages = wages;
  s.record = Math.max(s.record, st.served);
  s.life.days++;
  s.life.bestStars = Math.max(s.life.bestStars, st.stars);
  if (st.stars === 3) s.life.threeStars++;
  s.phase = 'summary';
  emit(s, { type: 'dayEnd' });
}

// Weather for the day: mostly sunny, sometimes cloudy or rainy. Rain keeps a few shoppers at home.
export const WEATHER: Record<Weather, { icon: string; name: string; busy: number }> = { sunny: { icon: '☀️', name: 'Sunny', busy: 1 }, cloudy: { icon: '⛅', name: 'Cloudy', busy: 0.95 }, rain: { icon: '🌧️', name: 'Rainy', busy: 0.85 } };
function rollWeather(s: S): Weather {
  if (s.day <= 2) return 'sunny';
  const r = rnd(s);
  return r < 0.5 ? 'sunny' : r < 0.78 ? 'cloudy' : 'rain';
}

function nextDay(s: S): void {
  const served = s.stats.served;
  s.day++; s.time = 0; s.phase = 'closed'; s.eve = {}; s.basketsOut = 0;
  s.stats = newStats(); s.missing = {}; s.combo = 0;
  s.lights = false;
  s.weather = rollWeather(s);
  planToday(s);
  s.phone = []; s.phoneTimer = undefined;
  s.cat.fed = false; s.cat.petted = false;
  s.daily = makeDaily(s);
  // A busy day leaves a bit of a mess behind.
  const messes = 1 + Math.min(3, Math.floor(served / 8));
  for (let i = 0; i < messes; i++) { const spot = randomMessSpot(s); if (spot) spawnMess(s, pick(s, MESS_TYPES), spot[0], spot[1]); }
  s.mail = s.mail.filter(m => m.state === 'new' || m.state === 'ready');
  const avail = PRODUCTS.filter(p => available(s, p));
  if (s.mail.length < 3 && chance(s, 0.8) && avail.length) {
    const prod = pick(s, avail), n = 2 + randInt(s, 3);
    const m: S['mail'][number] = { id: s.nextId++, who: pick(s, NEIGHBORS).name, p: prod.id, n, reward: Math.round(prod.price * n * 1.5 + (5 + s.level * 2) * PESO), state: 'new', until: s.day + 1 };
    s.mail.push(m);
    emit(s, { type: 'mail', text: `💌 New letter from ${m.who}` });
  }
  emit(s, { type: 'dayStart', text: isMarketDay(s.day) ? `🎪 Day ${s.day} is market day! Expect a busy shop and lots of regulars.` : `Good morning! Day ${s.day}. Get the shop ready, then open up.` });
}

function checkMissions(s: S): void {
  const st = STORY[s.story];
  if (st && (st.done ? st.done(s) : st.val(s) >= st.n)) {
    s.story++;
    reward(s, st.money, st.xp);
    emit(s, { type: 'mission', text: `✅ ${st.text}  +${peso(st.money, false)}` });
  }
  for (const g of s.daily) {
    if (!g.done && dailyProgress(s, g) >= g.n) {
      g.done = true; s.life.goals++;
      reward(s, g.money, g.xp);
      emit(s, { type: 'mission', text: `📋 Daily goal: ${g.text}  +${peso(g.money, false)}` });
    }
  }
  for (const a of ACHIEVEMENTS) {
    if (!s.ach[a.id] && a.val(s) >= a.n) {
      s.ach[a.id] = true;
      reward(s, 25 * PESO, 10);
      emit(s, { type: 'achievement', text: `🏅 ${a.icon} ${a.name}` });
    }
  }
}

// ---------------------------------------------------------------- main step

export function step(s: S, dt: number): void {
  for (const p of Object.values(s.players)) if (p.emoteT > 0) { p.emoteT -= dt; if (p.emoteT <= 0) p.emote = null; }

  if (s.phase !== 'summary') {
    for (const d of s.deliveries) d.t -= dt;
    const arrived = s.deliveries.filter(d => d.t <= 0);
    if (arrived.length) {
      s.deliveries = s.deliveries.filter(d => d.t > 0);
      const was = s.pallet.length;
      s.pallet.push(...arrived.map(d => ({ p: d.p, n: d.n })));
      if (!was) emit(s, { type: 'delivery', text: '📦 Delivery at the door!' });
    }
  }

  if (s.phase === 'open') {
    s.time += dt;
    const t = s.time / DAY_LEN;
    for (const v of s.today?.visits || []) if (!v.done && t >= v.at) { v.done = true; spawnCustomer(s, v); }
    const rush = rushAt(t);
    const busy = (rush ? rush.busy : CALM_BUSY) * (isMarketDay(s.day) ? MARKET.busy : 1);
    if ((rush ? rush.name : '') !== (s.rush || '')) {
      if (rush) { s.spawnTimer = Math.min(s.spawnTimer, 1); emit(s, { type: 'rush', text: `${rush.icon} ${rush.name}!` }); }
      s.rush = rush ? rush.name : '';
    }
    const interval = 10 / ((0.55 + s.rep * 0.12) * busy * ((WEATHER[s.weather] || WEATHER.sunny).busy) * (1 + cozy(s) * 0.012) * (0.8 + s.fixtures.length * 0.12));
    const maxCustomers = Math.min(24, 3 + s.fixtures.length * 2);
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0) {
      if (s.customers.length < maxCustomers) spawnCustomer(s);
      s.spawnTimer = interval * rand(s, 0.7, 1.3);
    }
    if (s.time >= DAY_LEN) {
      s.phase = 'closing';
      emit(s, { type: 'closing', text: 'Closing time! Serve the last customers.' });
    }
  } else if (s.phase === 'closing' && s.customers.length === 0) {
    s.phase = 'after';
    emit(s, { type: 'closed', text: 'All done for today. End the day when you are ready.' });
  }

  s.tills.forEach((t, i) => updateTill(s, i, dt));
  if (s.phase !== 'summary') updateWorkers(s, dt);
  updateCat(s, dt);
  updateMess(s, dt);
  updatePhone(s, dt);
  for (const c of s.customers) updateCustomer(s, c, dt);
  s.customers = s.customers.filter(c => c.state !== 'gone');

  s._missionT = (s._missionT || 0) + dt;
  if (s._missionT > 0.5) { s._missionT = 0; checkMissions(s); }
}

export function serialize(s: S, extra?: Record<string, unknown>): string {
  return JSON.stringify(Object.assign({}, s, extra), (k: string, v: unknown) => {
    if (k[0] === '_') return undefined;
    if (typeof v === 'number' && !Number.isInteger(v)) return Math.round(v * 1000) / 1000;
    return v;
  });
}
