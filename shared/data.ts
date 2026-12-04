// Static game data shared by the browser client and the Node server.
// Lookup tables are declared with `satisfies` so their keys become types (CatId, FixtureType, …),
// then exported with a uniform value type so code can read optional fields on any entry.

export type XY = [number, number];
export interface Spot { x: number; y: number }
// True when `k` is one of `o`'s own keys. Use it to check ids that arrive from the network.
export const isKey = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k);

export const DAY_LEN = 300;        // seconds the shop is open per in-game day (8am – 8pm)

// ---- The shape of a day ------------------------------------------------------------
// Rush hours: from/to are fractions of the open day (0 = 8 am, 1 = 8 pm); busy multiplies how often
// shoppers come in. Between rushes the shop is calm.
// who: the crowd that comes; items: what they tend to buy (shown on the Today note); wants: how often
// a rush-time shopper picks from those items when the shop has them.
export interface Rush { name: string; icon: string; from: number; to: number; busy: number; who: string; items: string[]; wants: number }
export const RUSHES: Rush[] = [
  { name: 'Morning rush', icon: '☕', from: 0.06, to: 0.17, busy: 1.7, who: 'Commuters on the way to work', items: ['coffee', 'bread', 'milk', 'croissant', 'juice'], wants: 0.35 },
  { name: 'Lunch rush', icon: '🍱', from: 0.33, to: 0.45, busy: 2.0, who: 'Office workers on their lunch break', items: ['rice', 'soup', 'dumpling', 'pasta', 'soda'], wants: 0.35 },
  { name: 'After-school rush', icon: '🎒', from: 0.62, to: 0.72, busy: 1.6, who: 'The school bus stops outside', items: ['pretzel', 'popcorn', 'choc', 'candy', 'lolly', 'juice', 'soda'], wants: 0.4 },
];
// How much over the usual price a shopper will still pay: each shopper rolls a thrift in this range,
// raised by a cozy shop (COZY_PAY per cozy point, up to COZY_PAY_MAX points) and by the shop's rating.
export const THRIFT: [number, number] = [1.0, 1.35];
export const COZY_PAY = 0.004, COZY_PAY_MAX = 40;
export const repPay = (rep: number): number => 0.9 + rep * 0.04;
// Phone orders: while open, a neighbour sometimes calls with a short list to pack from the shelves.
export const PHONE = {
  minLevel: 2,                // calls start at this level
  every: [70, 140] as [number, number],   // seconds between calls (only one open order at a time)
  kinds: [2, 3] as [number, number],      // how many different items
  maxQty: 3,
  window: 0.25,               // how long you have, as a fraction of the open day (~3 in-game hours)
  markup: 1.4,                // pays this × the shelf price of what's packed…
  fullBonus: 0.15,            // …plus this much more when the crate is complete
};
// Regulars who plan a visit each day (shown on the Today note); one more on market day.
export const PLANNED_VISITS = 2;
export const CALM_BUSY = 0.75;          // how busy the quiet stretches are
export const rushAt = (frac: number): Rush | null => RUSHES.find(r => frac >= r.from && frac < r.to) || null;
// Market day: every MARKET_EVERY days the town comes out. More shoppers, more regulars, bigger baskets.
export const MARKET_EVERY = 7;
export const MARKET = { busy: 1.3, regulars: 0.5, extraItem: 0.5 };
export const isMarketDay = (day: number): boolean => day % MARKET_EVERY === 0;
// Weather changes what people come in for: some shoppers pick from these when the shop has them.
export const WEATHER_WANTS: Record<string, { items: string[]; chance: number }> = {
  rain: { items: ['soup', 'coffee', 'cracker', 'bread', 'dumpling'], chance: 0.4 },
  sunny: { items: ['soda', 'juice', 'fizz', 'icecream', 'boba'], chance: 0.3 },
  cloudy: { items: ['cookie', 'choc', 'popcorn'], chance: 0.2 },
};
export const MAX_PLAYERS = 4;

// ---- Money: Philippine peso. Balance numbers below are written in "units" and scaled by PESO.
export const PESO = 50;
const k = (v: number): number => Math.round(v * PESO * 100) / 100;
export function peso(v: number, decimals = true): string {
  const n = Math.round(Math.abs(Number(v) || 0) * 100) / 100;
  const s = n.toLocaleString('en-US', { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: 2 });
  return (v < 0 ? '−₱' : '₱') + s;
}
export const START_MONEY = k(220);

// ---- Store layout -------------------------------------------------------------
// Every floor is a shallow strip seen side-on from the street (docs/PLAN.md): x runs left to right along
// the shop, y is depth, from the back wall (y = 0) towards the camera. The rows inside (like Fresh Today:
// rows of shelves across the shop, everything facing you):
//   y = 1        the back row: tall shelves and fridges against the back wall, the stairs, the tills
//   y = 2, 3     the aisle in front of the back row and a walking lane
//   y = 4        the island row: shorter displays standing in the middle of the shop, facing you
//   y = 5, 6     the aisle in front of the island row and the front walking lane (the street door opens here)
//   y = 7        the low front row: low displays (facing back), the pallet, baskets and the cat's corner
//   y = 8        the cut-away front of the building (never walkable)
// Walls: x = 0 on the left (with the street door) and the right wall, which moves out each time the
// shop is extended (see wallX). W is the widest the shop gets.
export const W = 44;
export const H = 9;
export const BACK_ROW = 1, ISLAND_ROW = 4, FRONT_ROW = H - 2;
export type ShopRow = 'back' | 'island' | 'front';
export const ROW_Y: Record<ShopRow, number> = { back: BACK_ROW, island: ISLAND_ROW, front: FRONT_ROW };
export const ROW_NAME: Record<ShopRow, string> = { back: 'against the back wall', island: 'in the island row', front: 'in the front row' };
export const DOOR: XY[] = [[0, 5], [0, 6]];          // the street door in the left wall, onto the front lanes: customers come in and leave here
export const ENTRY: Spot = { x: 1, y: 5 };            // the first tile inside the door
export const BASKET_SPOT: Spot = { x: 2, y: 6 };      // customers stand here to take / return a basket (the stack is in front of it)
export const BASKET_STACK: Spot = { x: 2, y: 7 };
export const PALLET: Spot = { x: 1, y: 7 };           // deliveries are dropped here, by the door
export const PALLET_SPOT: Spot = { x: 1, y: 6 };      // where a porter stands to pick boxes up
export const STOCKROOM_DOOR: Spot = { x: 1, y: 1 };   // tile in front of the stockroom door (back wall)
export const LIGHT_SWITCH: Spot = { x: 2, y: 1 };     // on the back wall, beside the stockroom door
export const CAT_BED: Spot = { x: 3, y: 7 };
export const CAT_BOWL: Spot = { x: 4, y: 7 };
export const CAT_BOWL_SPOT: Spot = { x: 4, y: 6 };    // the tile in front of the bowl (kept clear)
export const STAIRS: Spot = { x: 17, y: 1 };          // the foot of the stairs, on every floor (by the back wall)
export const CAT_NAME = 'Mochi';
export const CAT_FOOD_COST = k(1);

// Tills, side-on: the cashier stands on the left (x - 1), the counter runs from the back wall into the
// aisle (x, rows 1 and 2), and customers queue to the right of it along the aisle.
export interface TillDef { x: number; cost: number; lvl: number; queue: XY[] }
export const TILLS: TillDef[] = [
  { x: 4, cost: 0, lvl: 1, queue: [[5, 2], [6, 2], [7, 2], [8, 2]] },
  { x: 10, cost: k(400), lvl: 5, queue: [[11, 2], [12, 2], [13, 2], [14, 2]] },
];
export const tillCounter = (t: TillDef): XY[] => [[t.x, 1], [t.x, 2]];
export const tillCashier = (t: TillDef): Spot => ({ x: t.x - 0.5, y: 2 });

// The shop starts small and grows sideways: each expansion pushes the right wall out
// and adds a new stretch of floor and shop window (x ranges, inclusive).
export interface Expansion { name: string; icon: string; x0: number; x1: number; cost: number; lvl: number }
export const EXPANSIONS: Expansion[] = [
  { name: 'East wing',   icon: '🏗️', x0: 19, x1: 24, cost: k(350), lvl: 3 },
  { name: 'Snack hall',  icon: '🏗️', x0: 25, x1: 32, cost: k(900), lvl: 6 },
  { name: 'Grand aisle', icon: '🏗️', x0: 33, x1: 42, cost: k(1800), lvl: 9 },
];
export const wallX = (zone: number): number => (zone >= EXPANSIONS.length ? W - 1 : EXPANSIONS[zone].x0);   // the right wall's tile
export const buildMaxX = (zone: number): number => wallX(zone) - 1;

// Tiles where nothing can be built.
export const RESERVED = new Set<string>();
{
  const r = (x: number, y: number) => RESERVED.add(x + ',' + y);
  for (let y = 1; y < H - 1; y++) r(1, y);   // the doorway column: stockroom door, way in, pallet
  r(PALLET.x, PALLET.y); r(PALLET_SPOT.x, PALLET_SPOT.y); r(BASKET_STACK.x, BASKET_STACK.y);
  r(STOCKROOM_DOOR.x, STOCKROOM_DOOR.y);
  r(CAT_BED.x, CAT_BED.y); r(CAT_BOWL.x, CAT_BOWL.y); r(CAT_BOWL_SPOT.x, CAT_BOWL_SPOT.y);
  r(LIGHT_SWITCH.x, LIGHT_SWITCH.y);
  r(STAIRS.x, STAIRS.y); r(STAIRS.x + 1, STAIRS.y);   // the flight of stairs rises along the back wall
  for (const t of TILLS) {
    for (const [x, y] of tillCounter(t)) r(x, y);
    r(t.x - 1, 1); r(t.x - 1, 2);   // where the cashier stands
    for (const [x, y] of t.queue) r(x, y);
  }
}
// Fixtures in the back and island rows face us (rot 0); the low front row faces back into the shop (rot 2).
export const rowRot = (y: number): number => (y === FRONT_ROW ? 2 : 0);
// Which row a tile row is, if any.
export const shopRow = (y: number): ShopRow | null => (y === BACK_ROW ? 'back' : y === ISLAND_ROW ? 'island' : y === FRONT_ROW ? 'front' : null);

// ---- Products -----------------------------------------------------------------
// Only the pantry is open at the start; everything else is a license you earn.
export interface Category { name: string; icon: string; license: { lvl: number; cost: number } | null }
const CAT_DEFS = {
  pantry:  { name: 'Pantry',  icon: '🥫', license: null },
  snacks:  { name: 'Snacks',  icon: '🥨', license: { lvl: 2, cost: 60 } },
  sweets:  { name: 'Sweets',  icon: '🍭', license: { lvl: 3, cost: 90 } },
  drinks:  { name: 'Drinks',  icon: '🥤', license: { lvl: 4, cost: 150 } },
  dairy:   { name: 'Dairy',   icon: '🥛', license: { lvl: 5, cost: 220 } },
  produce: { name: 'Produce', icon: '🍎', license: { lvl: 6, cost: 280 } },
  bakery:  { name: 'Bakery',  icon: '🍞', license: { lvl: 8, cost: 350 } },
  frozen:  { name: 'Frozen',  icon: '🍨', license: { lvl: 10, cost: 480 } },
  toys:    { name: 'Toys',    icon: '🧸', license: null },   // sold upstairs: the Toys floor is the licence (FLOORS)
} satisfies Record<string, Category>;
export type CatId = keyof typeof CAT_DEFS;
export const CATS: Record<CatId, Category> = CAT_DEFS;
for (const c of Object.values(CATS)) if (c.license) c.license.cost = k(c.license.cost);

// c = cost per item, price = usual shelf price, pcs = items per box,
// wt = how it bags: 3 heavy (bottom), 2 normal, 1 fragile (top).
// Shelf prices are rounded to whole pesos (or 50 sentimo) like a real sari-sari price tag.
export type Weight = 1 | 2 | 3;
export interface Product { id: string; name: string; icon: string; cat: CatId; c: number; price: number; pcs: number; lvl: number; wt: Weight; box: number }
const P = (id: string, name: string, icon: string, cat: CatId, c: number, price: number, pcs: number, lvl: number, wt: Weight = 2): Product => {
  const cost = Math.round(k(c) * 4) / 4, shelf = Math.round(k(price) * 2) / 2;
  return { id, name, icon, cat, c: cost, price: shelf, pcs, lvl, wt, box: Math.round(cost * pcs * 100) / 100 };
};
export const PRODUCTS = [
  P('pasta', 'Pasta', '🍝', 'pantry', 0.9, 1.9, 12, 1, 2),
  P('rice', 'Rice', '🍚', 'pantry', 1.0, 2.1, 12, 1, 3),
  P('flour', 'Flour', '🌾', 'pantry', 1.2, 2.4, 12, 2, 3),
  P('soup', 'Soup cans', '🥫', 'pantry', 1.1, 2.3, 12, 2, 3),
  P('coffee', 'Coffee', '☕', 'pantry', 3.0, 6.0, 6, 4, 2),
  P('oil', 'Olive oil', '🫒', 'pantry', 3.6, 7.2, 6, 5, 3),
  P('honey', 'Honey', '🍯', 'pantry', 3.2, 6.8, 6, 7, 2),
  P('pretzel', 'Pretzels', '🥨', 'snacks', 0.7, 1.5, 12, 1, 1),
  P('popcorn', 'Popcorn', '🍿', 'snacks', 0.8, 1.7, 12, 1, 1),
  P('peanuts', 'Peanuts', '🥜', 'snacks', 0.9, 1.9, 12, 3, 2),
  P('cracker', 'Rice crackers', '🍘', 'snacks', 1.1, 2.3, 12, 5, 1),
  P('lolly', 'Lollipops', '🍭', 'sweets', 0.45, 1.05, 24, 1, 2),
  P('choc', 'Chocolate', '🍫', 'sweets', 0.8, 1.75, 24, 1, 2),
  P('candy', 'Candy', '🍬', 'sweets', 0.4, 0.95, 24, 3, 2),
  P('cookie', 'Cookies', '🍪', 'sweets', 1.2, 2.6, 12, 4, 1),
  P('soda', 'Soda', '🥤', 'drinks', 0.8, 1.8, 12, 1, 3),
  P('juice', 'Juice box', '🧃', 'drinks', 0.9, 2.0, 12, 1, 3),
  P('fizz', 'Sparkling water', '🫧', 'drinks', 0.7, 1.6, 12, 5, 3),
  P('boba', 'Bubble tea', '🧋', 'drinks', 1.8, 3.9, 6, 7, 2),
  P('milk', 'Milk', '🥛', 'dairy', 1.1, 2.4, 12, 1, 3),
  P('cheese', 'Cheese', '🧀', 'dairy', 2.5, 5.2, 6, 1, 2),
  P('butter', 'Butter', '🧈', 'dairy', 1.6, 3.4, 12, 6, 2),
  P('eggs', 'Eggs', '🥚', 'dairy', 2.0, 4.2, 6, 6, 1),
  P('apple', 'Apples', '🍎', 'produce', 0.5, 1.1, 24, 1, 2),
  P('banana', 'Bananas', '🍌', 'produce', 0.4, 0.95, 24, 1, 1),
  P('carrot', 'Carrots', '🥕', 'produce', 0.35, 0.85, 24, 7, 2),
  P('tomato', 'Tomatoes', '🍅', 'produce', 0.55, 1.2, 24, 8, 1),
  P('avocado', 'Avocados', '🥑', 'produce', 1.2, 2.6, 12, 9, 2),
  P('bread', 'Bread', '🍞', 'bakery', 1.4, 3.0, 12, 1, 1),
  P('croissant', 'Croissants', '🥐', 'bakery', 0.9, 2.1, 12, 1, 1),
  P('baguette', 'Baguettes', '🥖', 'bakery', 1.2, 2.6, 12, 9, 1),
  P('bagel', 'Bagels', '🥯', 'bakery', 0.8, 1.9, 12, 10, 1),
  P('icecream', 'Ice cream', '🍨', 'frozen', 2.0, 4.5, 12, 1, 2),
  P('pizza', 'Frozen pizza', '🍕', 'frozen', 3.0, 6.5, 6, 1, 3),
  P('dumpling', 'Dumplings', '🥟', 'frozen', 2.2, 4.8, 12, 11, 2),
  P('teddy', 'Teddy bear', '🧸', 'toys', 4.0, 9.0, 6, 7, 2),
  P('toy_car', 'Toy car', '🚗', 'toys', 2.2, 5.0, 6, 7, 2),
  P('blocks', 'Building blocks', '🧱', 'toys', 3.0, 6.5, 6, 7, 3),
  P('beach_ball', 'Beach ball', '🏐', 'toys', 1.2, 2.8, 12, 7, 1),
  P('rubber_duck', 'Rubber duck', '🦆', 'toys', 0.6, 1.5, 12, 7, 1),
  P('puzzle', 'Jigsaw puzzle', '🧩', 'toys', 2.5, 5.5, 6, 8, 2),
];
export const PRODUCT_BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
// How big each product is on a shelf: small things pack in (more per row, 3 deep),
// big sacks and loaves take room (fewer per row, stacked).
export interface Size { cap: number; w: number; h: number; deep: number }
export const SIZES: Record<'s' | 'm' | 'l', Size> = {
  s: { cap: 1.5, w: 0.2, h: 0.2, deep: 3 },
  m: { cap: 1, w: 0.27, h: 0.27, deep: 2 },
  l: { cap: 0.5, w: 0.4, h: 0.36, deep: 1 },
};
const SIZE_OF: Record<string, 's' | 'l'> = {
  lolly: 's', candy: 's', choc: 's', soda: 's', juice: 's', apple: 's', tomato: 's', carrot: 's', avocado: 's', peanuts: 's', butter: 's', bagel: 's', croissant: 's',
  rice: 'l', flour: 'l', bread: 'l', baguette: 'l', pizza: 'l', popcorn: 'l',
  rubber_duck: 's', teddy: 'l', blocks: 'l',
};
export const sizeOf = (id: string): Size => SIZES[SIZE_OF[id] || 'm'];
// How many of a product fit on one row of a fixture.
export const rowCap = (type: FixtureType, id?: string | null): number => Math.max(2, Math.round(FIXTURES[type].cap * (id ? sizeOf(id).cap : 1)));
export const WT_NAME: Record<Weight, string> = { 3: 'heavy', 2: 'normal', 1: 'fragile' };

// ---- Fixtures & decor (placed in Edit mode) -----------------------------------------
// w = width in tiles; every fixture is 1 tile deep and faces the camera (+y).
// fits: the rows it can stand in. Tall ones go against the back wall; low ones in the island or front row,
// so the back wall stays in view over the island row.
export interface FixtureDef { name: string; w: number; rows: number; cap: number; cats: CatId[]; cost: number; lvl: number; license?: CatId; low?: boolean; fits: ShopRow[] }
export interface DecorDef { name: string; icon: string; w: number; cozy: number; cost: number; lvl: number; walk?: boolean; license?: CatId }
const FIXTURE_DEFS = {
  wood:    { name: 'Wooden shelf',  w: 2, rows: 3, cap: 12, cats: ['pantry', 'snacks'], cost: 120, lvl: 1, fits: ['back'] },
  table:   { name: 'Display table', w: 2, rows: 1, cap: 18, cats: ['pantry', 'snacks'], cost: 150, lvl: 2, low: true, fits: ['island', 'front'] },
  candy:   { name: 'Candy stand',   w: 2, rows: 2, cap: 16, cats: ['sweets'], cost: 160, lvl: 3, license: 'sweets', low: true, fits: ['island', 'front'] },
  wide:    { name: 'Wide shelf',    w: 3, rows: 3, cap: 14, cats: ['pantry', 'snacks', 'sweets'], cost: 260, lvl: 4, fits: ['back'] },
  cooler:  { name: 'Drinks cooler', w: 2, rows: 3, cap: 12, cats: ['drinks'], cost: 300, lvl: 4, license: 'drinks', fits: ['back'] },
  fridge:  { name: 'Dairy fridge',  w: 2, rows: 3, cap: 12, cats: ['dairy'], cost: 420, lvl: 5, license: 'dairy', fits: ['back'] },
  produce: { name: 'Produce stand', w: 2, rows: 2, cap: 16, cats: ['produce'], cost: 480, lvl: 6, license: 'produce', low: true, fits: ['island', 'front'] },
  bread:   { name: 'Bread rack',    w: 2, rows: 3, cap: 10, cats: ['bakery'], cost: 360, lvl: 8, license: 'bakery', fits: ['back'] },
  freezer: { name: 'Chest freezer', w: 2, rows: 2, cap: 14, cats: ['frozen'], cost: 500, lvl: 10, license: 'frozen', low: true, fits: ['island', 'front'] },
  toyshelf: { name: 'Toy shelf',    w: 2, rows: 3, cap: 8,  cats: ['toys'], cost: 380, lvl: 7, fits: ['back'] },
} satisfies Record<string, FixtureDef>;
export type FixtureType = keyof typeof FIXTURE_DEFS;
export const FIXTURES: Record<FixtureType, FixtureDef> = FIXTURE_DEFS;
const DECOR_DEFS = {
  plant:   { name: 'Potted plant', icon: '🪴', w: 1, cozy: 2, cost: 40,  lvl: 1 },
  flowers: { name: 'Flower pot',   icon: '🌷', w: 1, cozy: 2, cost: 50,  lvl: 2 },
  rug:     { name: 'Round rug',    icon: '🟠', w: 2, cozy: 3, cost: 60,  lvl: 2, walk: true },
  lamp:    { name: 'Floor lamp',   icon: '💡', w: 1, cozy: 3, cost: 70,  lvl: 3 },
  bench:   { name: 'Bench',        icon: '🪑', w: 2, cozy: 4, cost: 90,  lvl: 4 },
  gumball: { name: 'Gumball machine', icon: '🫙', w: 1, cozy: 5, cost: 130, lvl: 5 },
  jukebox: { name: 'Jukebox',      icon: '🎵', w: 1, cozy: 7, cost: 220, lvl: 7 },
  tank:    { name: 'Fish tank',    icon: '🐠', w: 2, cozy: 10, cost: 320, lvl: 9 },
} satisfies Record<string, DecorDef>;
export type DecorType = keyof typeof DECOR_DEFS;
export const DECOR: Record<DecorType, DecorDef> = DECOR_DEFS;
for (const f of Object.values(FIXTURES)) f.cost = k(f.cost);
for (const d of Object.values(DECOR)) d.cost = k(d.cost);
export const SELL_BACK = 0.5;

// ---- Floors ---------------------------------------------------------------------------
// The shop grows upwards too: each floor is bought once and sells its own categories. Fixtures go on
// the floor that sells what they hold; the stairs (STAIRS, the same spot on every floor) join them, and
// everyone pays at the tills on the ground floor. The floor list follows art-src/items.csv.
export interface FloorDef { name: string; icon: string; cats: CatId[]; lvl: number; cost: number }
export const FLOORS: FloorDef[] = [
  { name: 'Grocery', icon: '🛒', cats: ['pantry', 'snacks', 'sweets', 'drinks', 'dairy', 'produce', 'bakery', 'frozen'], lvl: 1, cost: 0 },
  { name: 'Toys', icon: '🧸', cats: ['toys'], lvl: 7, cost: k(1500) },
];
export const CLIMB_TIME = 1.2;   // seconds to go up or down a floor
export const floorOfCat = (c: CatId): number => Math.max(0, FLOORS.findIndex(f => f.cats.includes(c)));

// ---- Upgrades, staff, money ---------------------------------------------------------
// levels[i] = value at tier i, costs[i] = price of tier i -> i+1, need[i] = player level for that step.
export interface Upgrade { name: string; icon: string; desc: string; levels: number[]; costs: number[]; need: number[]; fmt: (v: number) => string }
const UPGRADE_DEFS = {
  express: { name: 'Express delivery', icon: '🚚', desc: 'Boxes reach the door sooner', levels: [10, 7, 4, 2], costs: [100, 260, 600], need: [2, 5, 9], fmt: v => `${v}s` },
  storage: { name: 'Bigger stockroom', icon: '📦', desc: 'Room for more boxes', levels: [20, 35, 60, 100], costs: [120, 300, 700], need: [2, 4, 8], fmt: v => `${v} boxes` },
  hands:   { name: 'Quick hands', icon: '🧤', desc: 'Stock shelves faster', levels: [1, 1.6, 2.4], costs: [150, 400], need: [3, 7], fmt: v => `×${v}` },
  scanner: { name: 'Scanner gun', icon: '🔫', desc: 'Scan the whole belt in one go', levels: [0, 1], costs: [250], need: [5], fmt: v => v ? 'yes' : 'no' },
  pos:     { name: 'Smart POS', icon: '🧮', desc: 'Shows the change due and counts it for you', levels: [0, 1], costs: [350], need: [6], fmt: v => v ? 'yes' : 'no' },
} satisfies Record<string, Upgrade>;
export type UpgradeId = keyof typeof UPGRADE_DEFS;
export const UPGRADES: Record<UpgradeId, Upgrade> = UPGRADE_DEFS;
for (const u of Object.values(UPGRADES)) u.costs = u.costs.map(k);
export const upVal = (s: { up: Record<UpgradeId, number> }, key: UpgradeId): number => UPGRADES[key].levels[s.up[key]];

// ---- Staff ----------------------------------------------------------------------------
// Every helper has three skills, each from 1 to 5. Speed is how fast they work; Focus and Charm do
// something different for each job (the notes below are shown in the Staff panel). Training a skill
// costs money and raises the helper's daily wage, so a well-trained team costs more to keep.
export type Skill = 'speed' | 'focus' | 'charm';
export type Skills = Record<Skill, number>;
export const SKILLS: Skill[] = ['speed', 'focus', 'charm'];
export const SKILL_NAME: Record<Skill, string> = { speed: 'Speed', focus: 'Focus', charm: 'Charm' };
export const SKILL_MAX = 5;
export const SKILL_SPEED = [1, 1.3, 1.6, 1.9, 2.2];   // work speed at Speed 1–5
export const SKILL_WAGE = 0.15;                        // each skill level above 1 adds 15% to the base wage
export const SKILL_COST = 0.4;                         // training to the next level costs 40% of the hire price × current level

export interface StaffDef {
  name: string; icon: string; color: string; desc: string; cost: number; wage: number; lvl: number; home?: XY;
  skills: Record<Skill, string>;   // what each skill does in this job
}
const CHAT = 'Chats with shoppers they pass: a small mood lift';
const STAFF_DEFS = {
  janitor: { name: 'Janitor', icon: '🧹', color: '#7ec4cf', desc: 'Mops up spills and litter all day', cost: 220, wage: 8, lvl: 3, home: [9, 3],
    skills: { speed: 'Walks and mops faster', focus: 'Scrubs harder: messes need fewer swipes', charm: CHAT } },
  porter:  { name: 'Porter', icon: '📦', color: '#f4a261', desc: 'Carries deliveries from the door into the stockroom', cost: 260, wage: 10, lvl: 4, home: [2, 2],
    skills: { speed: 'Walks faster between the door and the stockroom', focus: 'Carries one more box each trip per level', charm: CHAT } },
  bagger:  { name: 'Till helper', icon: '🛍️', color: '#ff8fab', desc: 'Scans items with you at the till', cost: 280, wage: 10, lvl: 4, home: [3, 3],
    skills: { speed: 'Scans faster alongside you', focus: 'Scans heavy things first more often: more perfect bags', charm: 'Shoppers at your till leave happier' } },
  opener:  { name: 'Morning helper', icon: '☀️', color: '#ffd166', desc: `Turns on the lights and feeds ${'Mochi'} every morning`, cost: 300, wage: 8, lvl: 5, home: [6, 3],
    skills: { speed: 'Gets the morning jobs done sooner', focus: 'Also wipes up one mess each morning per level above 1', charm: `${'Mochi'} adores them: the shop feels cozier` } },
  stocker: { name: 'Stocker', icon: '🧺', color: '#95d5b2', desc: 'Refills shelves from the stockroom', cost: 450, wage: 15, lvl: 6, home: [12, 3],
    skills: { speed: 'Fills shelves faster', focus: 'Tops rows up before they run low', charm: CHAT } },
  buyer:   { name: 'Buyer', icon: '📋', color: '#b39cd0', desc: 'Re-orders stock before it runs out (always keeps ₱3,000 in the till)', cost: 500, wage: 18, lvl: 7, home: [15, 3],
    skills: { speed: 'Checks the stockroom more often', focus: 'Keeps more boxes in reserve', charm: 'Haggles with the wholesaler: 3% off per level above 1' } },
  cashier: { name: 'Cashier', icon: '🧑‍💼', color: '#5fb3e6', desc: 'Runs a till on their own (one per till)', cost: 500, wage: 20, lvl: 7,
    skills: { speed: 'Rings customers up faster', focus: 'Offers a treat at the till: sometimes sells one more item', charm: 'Customers leave happier, so they tip more' } },
} satisfies Record<string, StaffDef>;
export type StaffRole = keyof typeof STAFF_DEFS;
// Roles that walk around the shop (the cashier lives at a till instead).
export type WorkerRole = Exclude<StaffRole, 'cashier'>;
export const STAFF: Record<StaffRole, StaffDef> = STAFF_DEFS;
for (const st of Object.values(STAFF)) { st.cost = k(st.cost); st.wage = k(st.wage); }
const cents = (v: number): number => Math.round(v * 100) / 100;
// Price to train a skill from `lvl` to `lvl + 1`.
export const skillCost = (st: StaffDef, lvl: number): number => cents(st.cost * SKILL_COST * lvl);
// Daily wage for a helper with these skills.
export const staffWage = (st: StaffDef, sk: Skills): number => cents(st.wage * (1 + SKILL_WAGE * (sk.speed + sk.focus + sk.charm - 3)));
export const skillTotal = (sk: Skills): number => sk.speed + sk.focus + sk.charm;
// New hires get a name and a little trait (made up, picked with the game's seeded dice).
export const STAFF_NAMES = ['Amihan', 'Bayani', 'Carmela', 'Dante', 'Elena', 'Ferdie', 'Gemma', 'Hiro', 'Isko', 'Jojo', 'Kaye', 'Lito',
  'Maya', 'Nonoy', 'Odette', 'Paco', 'Rina', 'Sol', 'Toto', 'Vicky', 'Wena', 'Yuan'];
// What a helper says now and then, by trait (shown over their head in the shop).
export const STAFF_CHATTER: Record<string, string[]> = {
  'Hums while working': ['♪ hm-hmm-hmm ♪', '♪ la la la ♪'],
  'Loves rainy days': ['Is that rain I hear?', 'Perfect weather for soup!'],
  'Collects stickers': ['Got a new sticker today!', 'This one has glitter!'],
  'An early bird': ['Up since five!', 'Morning is the best part'],
  'Makes the best adobo': ['Adobo for lunch, anyone?', 'Secret is the bay leaf'],
  'Plays the ukulele': ['♪ strum strum ♪', 'Learning a new song!'],
  'Always has a snack': ['*munch munch*', 'Want a cracker?'],
  'Knows every regular by name': ['Hi there, suki!', 'The usual today?'],
  'Waters the plants': ['The plants look happy', 'Needs a little water…'],
  'Tells terrible jokes': ['Why did the egg… never mind!', 'I know a pun about rice. It\'s grainy.'],
  'Saving up for a bike': ['Almost enough for that bike!', 'Red or blue bike…?'],
  'Counts change in her sleep': ['…eighty, ninety, one hundred', 'Exact change, every time'],
};
export const STAFF_TRAITS = ['Hums while working', 'Loves rainy days', 'Collects stickers', 'An early bird', 'Makes the best adobo',
  'Plays the ukulele', 'Always has a snack', 'Knows every regular by name', 'Waters the plants', 'Tells terrible jokes', 'Saving up for a bike'];
export const RENT = k(8);
export const FIXTURE_UPKEEP = k(2);

// Philippine notes and coins in the till drawer (pesos). 0.25 = 25 sentimo.
export const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 1, 0.25];
// Little jobs after closing time: each is a short tap game with a tip.
export interface EveJob { k: string; name: string; icon: string; how: string; tip: number }
export const EVE_JOBS: EveJob[] = [
  { k: 'till', name: 'Count the till', icon: '🧾', how: 'Tap or swipe across the money to sort it into the tray. Tap a slot to gather all of that kind.', tip: 1.6 },
  { k: 'baskets', name: 'Tidy the baskets', icon: '🧺', how: 'Tap the baskets to stack them by the door', tip: 1.4 },
  { k: 'sweep', name: 'Sweep the floor', icon: '🧹', how: 'Swipe or tap the dust bunnies away', tip: 1.2 },
];
export const PAY_NOTES = [20, 50, 100, 200, 500, 1000];

// Regular customers: they come back, have a favourite aisle and become friends.
export interface Neighbor { name: string; fav: CatId; hue: number }
export const NEIGHBORS: Neighbor[] = [
  { name: 'Grandpa Otto', fav: 'pantry', hue: 30 },  { name: 'Miss Juniper', fav: 'sweets', hue: 300 },
  { name: 'Coach Ray', fav: 'drinks', hue: 200 },    { name: 'Little Pip', fav: 'sweets', hue: 50 },
  { name: 'Mrs. Okafor', fav: 'produce', hue: 120 }, { name: 'Dr. Lin', fav: 'dairy', hue: 180 },
  { name: 'Uncle Bo', fav: 'snacks', hue: 10 },      { name: 'Nana Rosa', fav: 'bakery', hue: 340 },
  { name: 'Mr. Finch', fav: 'pantry', hue: 90 },     { name: 'Aunt Wren', fav: 'frozen', hue: 260 },
];
export const HEART_XP = 4;      // happy visits per friendship heart
export const MAX_HEARTS = 5;

export interface MessDef { icon: string; hp: number }
const MESS_DEFS = { spill: { icon: '💧', hp: 3 }, litter: { icon: '🧻', hp: 2 }, mud: { icon: '👣', hp: 2 } } satisfies Record<string, MessDef>;
export type MessType = keyof typeof MESS_DEFS;
export const MESS: Record<MessType, MessDef> = MESS_DEFS;

export const PLAYER_COLORS = ['#ff8fab', '#7ec4cf', '#ffd166', '#95d5b2', '#b39cd0', '#f4a261'];
export const EMOTES = ['❤️', '👍', '😂', '🎉'];

// Total XP needed to reach a level.
export const xpFor = (level: number): number => 50 * (level - 1) * level;
// Customers served today for 1, 2 and 3 stars.
export const starGoals = (level: number): number[] => [3 + level * 2, 6 + level * 3, 10 + level * 4];
export const starBonus = (level: number): number => k(5 + level * 5);

// Everything that unlocks at a given level (for the level-up popup).
export function unlocksAt(level: number): string[] {
  const out: string[] = [];
  for (const c of Object.values(CATS)) if (c.license && c.license.lvl === level) out.push(`${c.icon} ${c.name} license`);
  for (const f of Object.values(FIXTURES)) if (f.lvl === level) out.push(`🗄️ ${f.name}`);
  for (const d of Object.values(DECOR)) if (d.lvl === level) out.push(`${d.icon} ${d.name}`);
  for (const u of Object.values(UPGRADES)) u.need.forEach((n, i) => { if (n === level) out.push(`${u.icon} ${u.name}${i ? ' ' + (i + 1) : ''}`); });
  for (const e of EXPANSIONS) if (e.lvl === level) out.push(`${e.icon} Expand: ${e.name}`);
  TILLS.forEach((t, i) => { if (i && t.lvl === level) out.push(`🧾 Till ${i + 1}`); });
  for (const st of Object.values(STAFF)) if (st.lvl === level) out.push(`${st.icon} Job: ${st.name}`);
  for (const p of PRODUCTS) if (p.lvl === level && p.lvl > 1) out.push(`${p.icon} ${p.name}`);
  return out;
}
