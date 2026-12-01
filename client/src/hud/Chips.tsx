// Small floating notices: the happy-customer combo (while open) and boxes waiting at the door.
import { useGame, actions } from '@/game/bridge';
import { Icon } from '@/components/Icon';
import { cn } from '@/lib/utils';
import { pulseTarget } from './shared';

export function Combo() {
  const combo = useGame(({ state: s, view }) =>
    s && view === 'world' && s.combo > 1 && (s.phase === 'open' || s.phase === 'closing') ? s.combo : 0);
  if (!combo) return null;
  return (
    // keyed on the count, so every new step of the combo pops in again
    <div key={combo} className="sa-ui pointer-events-none fixed left-1/2 top-[124px] z-[4] -translate-x-1/2 animate-in zoom-in-75 duration-300 compact:top-[112px]">
      <span className="rounded-full border-2 border-white bg-peach px-4 py-1 font-display text-lg font-semibold text-[#6b2b1c] shadow-pill compact:text-sm">
        Happy combo ×{combo}
      </span>
    </div>
  );
}

export function DoorChip() {
  const v = useGame(({ state: s, view }) => (s && view === 'world' && s.pallet.length ? { n: s.pallet.length, pulse: pulseTarget(s) } : null));
  if (!v) return null;
  return (
    <button id="door-chip" onClick={() => actions.unloadDoor()}
      className={cn('sa-ui fixed bottom-[136px] left-4 z-[5] flex h-11 items-center gap-2 rounded-full border-2 border-white bg-butter px-4 font-display text-base font-semibold text-[#6b4a10] shadow-pill transition active:translate-y-0.5 compact:bottom-[86px] compact:left-2.5 compact:text-sm',
        v.pulse === '#door-chip' && 'pulse')}>
      <Icon name="truck" className="size-6" />{v.n} {v.n > 1 ? 'boxes' : 'box'} at the door!
    </button>
  );
}
