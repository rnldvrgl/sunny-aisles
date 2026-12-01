// Small display helpers shared by React components.
import { DAY_LEN } from '../../../shared/data.ts';
import type { GameState } from '../../../shared/types.ts';

// In-game clock: the shop is open 8 am – 8 pm, shown in 10-minute steps.
export function clockText(s: Pick<GameState, 'time'>): string {
  const hrs = 8 + (s.time / DAY_LEN) * 12;
  const h = Math.floor(hrs), m = Math.floor((hrs - h) * 6) * 10;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
