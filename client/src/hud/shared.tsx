// Bits shared by the HUD pieces.
import { STORY } from '../../../shared/missions.ts';
import type { GameState } from '../../../shared/types.ts';
import { cn } from '@/lib/utils';

// The button the current story goal needs ('#btn-whole', …), so it can pulse. A "buy X" goal only
// pulses once you can afford it.
export function pulseTarget(s: GameState): string | null {
  const m = STORY[s.story];
  return m && m.ui && !(m.fmt === 'money' && s.money < m.n) ? m.ui : null;
}

export function Badge({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <em className={cn('absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-destructive px-1 font-display text-sm font-semibold not-italic leading-none text-white shadow-pill', className)}>
      {n > 99 ? '99+' : n}
    </em>
  );
}

// Card surface used by the goal card, checklist and chips.
export const card = 'pointer-events-auto rounded-2xl border-2 border-white bg-card/95 shadow-pill text-cocoa';
