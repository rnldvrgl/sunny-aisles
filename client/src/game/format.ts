// Small display helpers shared by the React panels (same wording as the rest of the game).
import { DAY_LEN, peso, MAX_HEARTS, HEART_XP } from '../../../shared/data.ts';

// In-game clock: the open day runs 8 am to 8 pm, shown in 10-minute steps.
export function clockAt(frac: number): string {
  const hrs = 8 + frac * 12;
  const h = Math.floor(hrs), m = Math.floor((hrs - h) * 6) * 10;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export const clockText = (time: number) => clockAt(time / DAY_LEN);
export const money = (v: number) => peso(v);
// Friendship hearts for a regular (0 to MAX_HEARTS).
export const heartsOf = (friends: Record<string, number>, who: string) => Math.min(MAX_HEARTS, Math.floor((friends[who] || 0) / HEART_XP));
