// Story milestones ("Next goal"), daily goals and achievements.
import { PRODUCT_BY_ID, CATS, FIXTURES, DECOR, EXPANSIONS, HEART_XP, MAX_HEARTS, CAT_NAME, STAFF, PESO, peso } from './data.ts';
import type { CatId, FixtureType, WorkerRole } from './data.ts';
import { pick, randInt } from './rng.ts';
import type { GameState, DailyGoal } from './types.ts';

type S = GameState;
// A story step. Progress is val(s) out of n; done(s), when given, decides completion instead.
export interface StoryGoal {
  text: string; icon: string; n: number; fmt?: 'money'; val: (s: S) => number; done?: (s: S) => boolean;
  money: number; xp: number; hint?: string; ui?: string;
}
export interface Achievement { id: string; icon: string; name: string; text: string; val: (s: S) => number; n: number }

export const countFix = (s: S, type: FixtureType): number => s.fixtures.filter(f => f.type === type).length;
export const cozy = (s: S): number => s.decor.reduce((a, d) => a + DECOR[d.type].cozy, 0) + (s.cat && s.cat.fed && s.cat.petted ? 3 : 0)
  + (s.staff && s.staff.opener ? s.staff.opener.skills.charm - 1 : 0);   // the morning helper's Charm
export const hearts = (s: S, name: string): number => Math.min(MAX_HEARTS, Math.floor((s.friends[name] || 0) / HEART_XP));
const licensed = (s: S): number => (Object.keys(CATS) as CatId[]).filter(k => s.licenses[k]).length;
const stockedRows = (s: S): number => s.fixtures.reduce((a, f) => a + f.rows.filter(r => r.n > 0).length, 0);

// A "buy X" goal tracks your money towards the price, like a savings bar.
const buyGoal = (text: string, icon: string, cost: number, has: (s: S) => boolean, money: number, xp: number, hint: string, ui: string): StoryGoal =>
  ({ text, icon, n: cost, fmt: 'money', val: (s) => has(s) ? cost : Math.min(s.money, cost), done: has, money, xp, hint, ui });
const lic = (k: CatId) => buyGoal(`Get the ${CATS[k].name} license`, CATS[k].icon, CATS[k].license?.cost ?? 0, s => s.licenses[k], 40, 30,
  'Wholesaler → Licenses', '#btn-whole');
const fix = (type: FixtureType, total: number, icon: string) => buyGoal(`Buy a ${FIXTURES[type].name}`, icon, FIXTURES[type].cost, s => countFix(s, type) >= total, 30, 20,
  'While closed: Build, then drag it onto the floor', '#btn-edit');
export const teamSize = (s: S): number => Object.keys(s.staff || {}).length + s.tills.filter(t => t.staff).length;
const hire = (role: WorkerRole) => buyGoal(`Hire a ${STAFF[role].name.toLowerCase()}`, STAFF[role].icon, STAFF[role].cost, s => !!(s.staff || {})[role], 30, 25, '👥 Staff → Hire', '#btn-staff');
const lvl = (n: number): StoryGoal => ({ text: `Reach level ${n}`, icon: '⭐', n, val: s => s.level, money: 20 + n * 5, xp: 0, hint: 'Sell, serve happy customers and finish goals for XP' });

// Each goal can point at a button (`ui`) that pulses until it's done, plus a short how-to `hint`.
export const STORY: StoryGoal[] = [
  fix('wood', 1, '🗄️'),
  { text: 'Order stock from the wholesaler', icon: '🚚', n: 1, val: s => s.life.orders, money: 10, xp: 5, hint: 'Pick Pasta or Rice and press Order', ui: '#btn-whole' },
  { text: 'Bring the delivery inside', icon: '📦', n: 1, val: s => s.life.unloaded, money: 10, xp: 5, hint: 'Tap the boxes on the pallet by the door', ui: '#door-chip' },
  { text: 'Stock 12 items on your shelf', icon: '🧺', n: 12, val: s => s.life.stocked, money: 15, xp: 10, hint: 'Tap the shelf, then hold the 🧺 button' },
  { text: 'Turn on the lights', icon: '💡', n: 1, val: s => s.life.lights, money: 5, xp: 5, hint: 'The switch is on the wall left of the door' },
  { text: `Feed ${CAT_NAME} the cat`, icon: '🐱', n: 1, val: s => s.life.fed, money: 5, xp: 5, hint: 'Tap the food bowl next to the cat bed' },
  { text: 'Open the shop', icon: '🔑', n: 1, val: s => s.life.opened, money: 15, xp: 5, ui: '#btn-day' },
  { text: 'Serve 3 customers at the till', icon: '🧾', n: 3, val: s => s.life.served, money: 20, xp: 10, hint: 'Press 🧾 Till when someone is waiting', ui: '#btn-till' },
  { text: 'Pack a perfect bag', icon: '🛍️', n: 1, val: s => s.life.perfectBags, money: 15, xp: 10, hint: 'At the till, scan heavy things first and fragile things last' },
  { text: 'Give perfect change 3 times', icon: '🪙', n: 3, val: s => s.life.exact, money: 25, xp: 10 },
  lvl(2),
  lic('snacks'),
  fix('wood', 2, '🗄️'),
  { text: 'Tidy up 5 messes', icon: '🧹', n: 5, val: s => s.life.cleaned, money: 20, xp: 10, hint: 'Tap puddles and litter to clean them' },
  { text: 'Earn 3 stars in one day', icon: '🌟', n: 3, val: s => Math.max(s.life.bestStars, s.stats.stars), money: 40, xp: 20 },
  lvl(3),
  lic('sweets'),
  hire('janitor'),
  fix('candy', 1, '🍭'),
  { text: 'Decorate with 2 items', icon: '🪴', n: 2, val: s => s.decor.length, money: 25, xp: 10, hint: 'Build → Decorate', ui: '#btn-edit' },
  { text: 'Make friends with a regular', icon: '💛', n: 1, val: s => Math.max(0, ...Object.keys(s.friends).map(n => hearts(s, n))), money: 25, xp: 15, hint: 'Regulars have name tags. Keep them happy!' },
  buyGoal(`Expand: ${EXPANSIONS[0].name}`, '🏗️', EXPANSIONS[0].cost, s => s.zone >= 1, 40, 30, 'Build → Expand', '#btn-edit'),
  { text: 'Fill a mail request', icon: '💌', n: 1, val: s => s.life.mail, money: 30, xp: 20, ui: '#btn-mail' },
  lvl(4),
  hire('porter'),
  lic('drinks'),
  fix('cooler', 1, '🥤'),
  { text: 'Get a combo of 5 happy customers', icon: '🔥', n: 5, val: s => s.life.bestCombo, money: 40, xp: 20 },
  { text: 'Keep a 3-day prep streak', icon: '✅', n: 3, val: s => s.life.bestStreak, money: 40, xp: 20, hint: 'Finish the morning checklist before opening' },
  lvl(5),
  hire('opener'),
  lic('dairy'),
  fix('fridge', 1, '🧊'),
  buyGoal('Open a second till', '🧾', 400, s => s.tills[1].open, 50, 30, 'Build', '#btn-edit'),
  lvl(6),
  buyGoal(`Expand: ${EXPANSIONS[1].name}`, '🏗️', EXPANSIONS[1].cost, s => s.zone >= 2, 60, 40, 'Build → Expand', '#btn-edit'),
  hire('stocker'),
  lic('produce'),
  fix('produce', 1, '🍎'),
  { text: 'Train a helper skill to level 3', icon: '🎓', n: 3, val: s => Math.max(1, ...Object.values(s.staff || {}).flatMap(w => w ? Object.values(w.skills) : [1]),
    ...(s.tills.some(t => t.staff) ? Object.values(s.cashier.skills) : [1])), money: 60, xp: 30, hint: '👥 Staff → tap + on a skill', ui: '#btn-staff' },
  hire('buyer'),
  { text: 'Reach a 4.7 rating', icon: '⭐', n: 47, val: s => Math.round(s.rep * 10), money: 60, xp: 30 },
  buyGoal('Hire a cashier', '🧑‍💼', 500, s => s.tills.some(t => t.staff), 60, 30, '👥 Staff → Hire', '#btn-staff'),
  lic('bakery'),
  fix('bread', 1, '🥐'),
  { text: 'Make the shop cozy (25 cozy)', icon: '🛋️', n: 25, val: s => cozy(s), money: 80, xp: 40 },
  lic('frozen'),
  fix('freezer', 1, '🍨'),
  { text: `Save up ${peso(3000 * PESO, false)}`, icon: '💰', n: 3000 * PESO, fmt: 'money', val: s => s.money, money: 150, xp: 60 },
  { text: 'Serve 1,000 customers', icon: '🏆', n: 1000, val: s => s.life.served, money: 250, xp: 100 },
];

// Story rewards above are written in units; pay them out in pesos.
for (const m of STORY) m.money = Math.round(m.money * PESO);

// ---- Daily goals ---------------------------------------------------------------
type Template = (s: S) => Omit<DailyGoal, 'money' | 'xp' | 'done'> | null;
const TEMPLATES: Template[] = [
  (s) => { const n = 4 + s.level * 2; return { kind: 'serve', n, text: `Serve ${n} customers` }; },
  (s) => {
    const shown = [...new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)).filter((p): p is string => !!p))];
    if (!shown.length) return null;
    const p = pick(s, shown), n = 3 + s.level;
    return { kind: 'sell', p, n, text: `Sell ${n} ${PRODUCT_BY_ID[p].icon} ${PRODUCT_BY_ID[p].name}` };
  },
  (s) => { const n = (30 + s.level * 25) * PESO; return { kind: 'revenue', n, text: `Take in ${peso(n, false)} at the till` }; },
  (s) => { const n = 2 + Math.floor(s.level / 2); return { kind: 'exact', n, text: `Give perfect change ${n} times` }; },
  (s) => { const n = 2 + Math.floor(s.level / 2); return { kind: 'bags', n, text: `Pack ${n} perfect bags` }; },
  (s) => { const n = 15 + s.level * 5; return { kind: 'stock', n, text: `Stock ${n} items` }; },
  (s) => { const n = 3 + s.level; return { kind: 'happy', n, text: `Make ${n} customers really happy` }; },
  (s) => { const n = 3 + Math.floor(s.level / 2); return { kind: 'combo', n, text: `Reach a ×${n} happy combo` }; },
  (s) => { const n = round(1 + s.level * 0.8) * PESO; return { kind: 'tips', n, text: `Earn ${peso(n, false)} in tips` }; },
];
const round = (v: number): number => Math.max(1, Math.round(v));

export function makeDaily(s: S): DailyGoal[] {
  const pool = TEMPLATES.slice(), out: DailyGoal[] = [];
  while (out.length < 3 && pool.length) {
    const g = pool.splice(randInt(s, pool.length), 1)[0](s);
    if (g) out.push({ ...g, money: (12 + s.level * 5) * PESO, xp: 8 + s.level * 2, done: false });
  }
  return out;
}

export function dailyProgress(s: S, g: DailyGoal): number {
  const st = s.stats;
  switch (g.kind) {
    case 'serve': return st.served;
    case 'sell': return (g.p && st.byProd[g.p]) || 0;
    case 'revenue': return Math.floor(st.revenue);
    case 'exact': return st.exact;
    case 'bags': return st.perfectBags;
    case 'stock': return st.stocked;
    case 'happy': return st.happy;
    case 'combo': return st.bestCombo;
    case 'tips': return Math.floor(st.tips);
  }
  return 0;
}

// ---- Achievements ---------------------------------------------------------------
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'serve50', icon: '🛒', name: 'Regulars', text: 'Serve 50 customers', val: s => s.life.served, n: 50 },
  { id: 'serve500', icon: '🏪', name: 'Town favourite', text: 'Serve 500 customers', val: s => s.life.served, n: 500 },
  { id: 'exact25', icon: '🪙', name: 'Counting coins', text: 'Give perfect change 25 times', val: s => s.life.exact, n: 25 },
  { id: 'exact200', icon: '🧮', name: 'Human calculator', text: 'Give perfect change 200 times', val: s => s.life.exact, n: 200 },
  { id: 'bags50', icon: '🛍️', name: 'Bagging pro', text: 'Pack 50 perfect bags', val: s => s.life.perfectBags, n: 50 },
  { id: 'combo10', icon: '🔥', name: 'On fire', text: 'Reach a ×10 happy combo', val: s => s.life.bestCombo, n: 10 },
  { id: 'streak7', icon: '✅', name: 'Early bird', text: 'Keep a 7-day prep streak', val: s => s.life.bestStreak, n: 7 },
  { id: 'rev1k', icon: '💵', name: 'First fifty thousand', text: `Take in ${peso(1000 * PESO, false)}`, val: s => Math.floor(s.life.revenue), n: 1000 * PESO },
  { id: 'rev10k', icon: '💰', name: 'Big business', text: `Take in ${peso(10000 * PESO, false)}`, val: s => Math.floor(s.life.revenue), n: 10000 * PESO },
  { id: 'days7', icon: '📅', name: 'One week in', text: 'Finish 7 days', val: s => s.life.days, n: 7 },
  { id: 'days30', icon: '🗓️', name: 'Old hand', text: 'Finish 30 days', val: s => s.life.days, n: 30 },
  { id: 'fix8', icon: '🗄️', name: 'Well stocked', text: 'Own 8 fixtures', val: s => s.fixtures.length, n: 8 },
  { id: 'cozy20', icon: '🛋️', name: 'Snug as a bug', text: 'Reach 20 cozy', val: s => cozy(s), n: 20 },
  { id: 'friend', icon: '💛', name: 'Best friends', text: 'Get a regular to 5 hearts', val: s => Math.max(0, ...Object.keys(s.friends).map(n => hearts(s, n))), n: MAX_HEARTS },
  { id: 'mail10', icon: '💌', name: 'Good neighbour', text: 'Fill 10 mail requests', val: s => s.life.mail, n: 10 },
  { id: 'clean50', icon: '🧹', name: 'Spotless', text: 'Tidy up 50 messes', val: s => s.life.cleaned, n: 50 },
  { id: 'lic', icon: '📜', name: 'Licensed to sell', text: 'Own every license', val: s => licensed(s), n: Object.keys(CATS).length },
  { id: 'cat', icon: '🐱', name: `${CAT_NAME}'s favourite`, text: `Pet ${CAT_NAME} 25 times`, val: s => s.life.pets, n: 25 },
  { id: 'full', icon: '🧺', name: 'Full shelves', text: 'Have 20 stocked rows at once', val: s => stockedRows(s), n: 20 },
  { id: 'lvl10', icon: '👑', name: 'Shopkeeper', text: 'Reach level 10', val: s => s.level, n: 10 },
  { id: 'team', icon: '👥', name: 'Dream team', text: 'Have 6 people on staff', val: s => teamSize(s), n: 6 },
  { id: 'auto', icon: '🤖', name: 'Runs itself', text: 'Hire every job', val: s => teamSize(s) - s.tills.filter(t => t.staff).length + (s.tills.some(t => t.staff) ? 1 : 0), n: Object.keys(STAFF).length },
];
