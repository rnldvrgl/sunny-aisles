// Small display helpers shared by the React panels (same wording as the rest of the game).
import { DAY_LEN, peso, MAX_HEARTS, HEART_XP } from '../../../shared/data.ts';
import type { Product } from '../../../shared/data.ts';
import type { GameState } from '../../../shared/types.ts';
import { buyChance } from '../../../shared/sim.ts';

// In-game clock: the open day runs 8 am to 8 pm, shown in 10-minute steps.
export function clockAt(frac: number): string {
  const hrs = 8 + frac * 12;
  const h = Math.floor(hrs), m = Math.floor((hrs - h) * 6) * 10;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export const clockText = (time: number) => clockAt(time / DAY_LEN);
export const money = (v: number) => peso(v);
// A price tag's word and colour class: Bargain, Fair, Pricey or Too pricey.
export function priceVerdict(s: GameState, prod: Product, price = s.prices[prod.id]): [string, string] {
  const ch = buyChance(s, prod, price), r = price / prod.price;
  if (r < 0.9) return ['cheap', 'Bargain'];
  if (ch >= 0.95) return ['cheap', 'Fair'];
  if (ch >= 0.4) return ['low', 'Pricey'];
  return ['pricey', 'Too pricey'];
}
// Friendship hearts for a regular (0 to MAX_HEARTS).
export const heartsOf = (friends: Record<string, number>, who: string) => Math.min(MAX_HEARTS, Math.floor((friends[who] || 0) / HEART_XP));
