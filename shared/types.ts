// The game state and everything in it. State is plain JSON: it is saved as-is, sent to co-op clients
// every tick, and restored by restoreGame(). Keys starting with "_" are internal (paths, caches) and are
// never serialized.
import type { CatId, DecorType, FixtureType, MessType, StaffRole, UpgradeId, WorkerRole, XY, Skills } from './data.ts';

export type Phase = 'closed' | 'open' | 'closing' | 'after' | 'summary';
export type Weather = 'sunny' | 'cloudy' | 'rain';

export interface Box { p: string; n: number }
export interface Delivery extends Box { t: number }   // t: seconds until it reaches the pallet
export interface Row { p: string | null; n: number }

// f is the floor (0 = ground, left out when 0); x, y are tiles on that floor.
export interface Fixture { id: number; type: FixtureType; x: number; y: number; f?: number; rows: Row[]; fresh?: boolean; rot?: number; name?: string }
export interface Decor { id: number; type: DecorType; x: number; y: number; f?: number; fresh?: boolean; rot?: number }
export interface Mess { id: number; type: MessType; x: number; y: number; f?: number; hp: number }

// Anything that walks tile to tile with bfs() paths. A trip to another floor walks to the stairs first
// (_via holds the rest of the way), climbs for CLIMB_TIME, then carries on.
export interface Walker {
  x: number; y: number; fx: number; fy: number; f?: number; _path?: XY[];
  _via?: { f: number; path: XY[] }; _climb?: number;
}

export type Accessory = 'none' | 'clip' | 'bow' | 'cap' | 'glasses';
export interface Look { body?: 'girl' | 'boy'; skin?: number; hair?: number; hairColor?: string; eye?: string; apron?: string; shirt?: string; acc?: Accessory }

export interface Player {
  id: string; name: string; color: string; look: Look | null;
  x: number; y: number; fx: number; fy: number; ax: number; ay: number; f?: number;
  emote: string | null; emoteT: number;
  using?: number;      // the shelf this player has open (others see them there, and can't open it too)
}

export type CustomerState = 'toBaskets' | 'grab' | 'decide' | 'toShelf' | 'pick' | 'toEmpty' | 'waitStock' | 'queue' | 'atTill' | 'returnBasket' | 'drop' | 'leave' | 'gone';
export interface Customer extends Walker {
  id: number; look: number; hat: number; reg: string | null;
  list: { p: string; q: number }[]; idx: number; basket: { p: string; price: number }[];
  mood: number; state: CustomerState; timer: number; wait: number; till: number; thrift: number;
  emote: string | null; emoteT: number; rated?: boolean; hasBasket?: boolean;
  rain?: boolean;      // came in from the rain (wears a raincoat)
  _fix: number; _seen: number[]; _qpos?: number; _cat?: boolean;
}

// 'bag' only appears in saves from before scanning bagged each item; it is moved on to paying.
export type TillStage = 'idle' | 'belt' | 'scan' | 'bag' | 'pay' | 'change';
export interface BeltItem { p: string; price: number; sc: number; bg: number }   // sc: scanned; bg: bag order (0 = not yet)
export interface Till {
  open: boolean; staff: boolean; op: string | null; line: number[]; cust: number | null;
  stage: TillStage; belt: BeltItem[]; total: number; method: 'card' | 'cash' | null; given: number; gave: number; bad: number; t: number;
  _treat?: boolean;   // a hired cashier already offered this customer a treat
}

export type WorkerTask =
  | { k: 'mess'; id: number } | { k: 'clean'; id: number } | { k: 'pick' } | { k: 'drop' } | { k: 'stock'; f: number; r: number } | { k: 'lights' } | { k: 'feed' } | { k: 'cat' };
// A hired helper: who they are and how skilled they are.
export interface Crew { name: string; trait: string; skills: Skills }
export interface Worker extends Walker, Crew {
  role: WorkerRole; task: WorkerTask | null; t: number; carry: Box[] | null;
  _wait?: number; _home?: boolean; _chat?: number; _tidyDay?: number; _tidied?: number;
}

export interface Cat extends Walker { state: 'nap' | 'sit' | 'walk'; t: number; fed: boolean; petted: boolean }
// A phone order: what was asked for, what's packed so far, and until when (fractions of the open day).
export interface PhoneOrder {
  id: number; who: string; items: { p: string; q: number }[]; packed: Record<string, number>;
  at: number; until: number; state: 'open' | 'sent' | 'missed'; paid?: number;
}
// A regular's planned visit: at `at` (fraction of the open day) they come in wanting `wants`.
export interface PlannedVisit { who: string; at: number; wants: { p: string; q: number }[]; done?: boolean }
export interface Mail { id: number; who: string; p: string; n: number; reward: number; state: 'new' | 'ready' | 'done' | 'expired'; until: number }

export interface Stats {
  sold: number; revenue: number; spent: number; served: number; happy: number; sad: number; exact: number; stocked: number; lost: number; tips: number;
  perfectBags: number; bestCombo: number; cleaned: number; expenses: number; rewards: number; bonus: number; mailPay: number; prepBonus: number;
  gifts: number; stars: number; byProd: Record<string, number>; newRecord?: boolean; wages?: number;
}
export interface Life {
  served: number; sold: number; revenue: number; days: number; orders: number; unloaded: number; stocked: number; exact: number; opened: number;
  mail: number; pets: number; fed: number; lights: number; cleaned: number; perfectBags: number; bestCombo: number; bestStreak: number;
  bestStars: number; threeStars: number; goals: number;
}

export type DailyKind = 'serve' | 'sell' | 'revenue' | 'exact' | 'bags' | 'stock' | 'happy' | 'combo' | 'tips';
export interface DailyGoal { kind: DailyKind; p?: string; n: number; text: string; money: number; xp: number; done: boolean }

// Events are one-tick messages for the UI (toasts, sounds, effects). Each type carries its own fields.
export interface GameEvent { type: string; player?: string; text?: string; [field: string]: unknown }

export interface GameState {
  v: number; shopName: string;
  money: number; rep: number; day: number; time: number; phase: Phase; level: number; xp: number; record: number;
  prices: Record<string, number>; licenses: Record<CatId, boolean>; zone: number; lights: boolean;
  floors?: number;   // how many floors the shop has (1 = just the ground floor)
  weather: Weather; eve: Record<string, 'done' | 'skip'>; basketsOut?: number;
  rush?: string;   // the rush hour going on right now ('' when calm)
  today?: { visits: PlannedVisit[] };   // the regulars who said they'd drop by today
  phone?: PhoneOrder[];                 // today's phone orders
  phoneTimer?: number;                  // seconds until the phone may ring again
  up: Record<UpgradeId, number>;
  fixtures: Fixture[]; decor: Decor[]; stock: Box[]; pallet: Box[]; deliveries: Delivery[]; mess: Mess[];
  tills: Till[];
  staff: Partial<Record<WorkerRole, Worker>>;
  cashier: Crew;   // the hired cashiers share one name tag and one set of skills
  customers: Customer[]; players: Record<string, Player>; missing: Record<string, number>; friends: Record<string, number>;
  cat: Cat;
  mail: Mail[]; combo: number; streak: number;
  nextId: number; spawnTimer: number; messTimer: number;
  rng: number;
  story: number; daily: DailyGoal[]; ach: Record<string, boolean>;
  stats: Stats; life: Life;
  events: GameEvent[];
  _grids?: Record<number, { sig: string; g: Uint8Array }>; _missionT?: number;
}

// A saved game as found in storage: possibly an older version, so every field is optional.
export type SaveData = Partial<GameState> & { v?: number; stocker?: unknown; [legacy: string]: unknown };

// A command from a player. It arrives over the network, so every field is unchecked: the sim validates.
export interface Command { c: string; [field: string]: unknown }

export type { StaffRole };
