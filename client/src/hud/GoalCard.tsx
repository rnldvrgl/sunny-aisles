// "Next goal": the current story step with its progress and, once the guide is done, a how-to hint.
import { useGame, actions } from '@/game/bridge';
import { cn } from '@/lib/utils';
import { STORY } from '../../../shared/missions.ts';
import { peso } from '../../../shared/data.ts';
import { card } from './shared';

export function GoalCard() {
  const v = useGame(({ state: s, view, hints }) => {
    if (!s || view !== 'world') return null;
    const m = STORY[s.story];
    if (!m) return { done: true, icon: '', text: '', pct: 100, prog: '', hint: '' };
    const n = Math.min(m.n, m.val(s));
    return {
      done: false, icon: m.icon, text: m.text, pct: Math.round((n / m.n) * 100),
      prog: m.fmt === 'money' ? `${peso(n)} / ${peso(m.n)}` : `${n}/${m.n}`,
      hint: m.hint && (hints || s.story >= 10) ? m.hint : '',
    };
  });
  if (!v) return null;
  return (
    <button id="goal-card" title="Missions (M)" onClick={() => actions.openModal('missions')}
      className={cn(card, 'sa-ui fixed left-3 top-[74px] z-[4] flex w-80 -rotate-[0.6deg] items-start gap-2.5 rounded-bl-md p-2.5 text-left transition active:translate-y-0.5',
        'compact:left-1.5 compact:top-[150px] compact:w-[min(220px,calc(100vw-170px))] compact:gap-1.5 compact:p-1.5')}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-lavender/40 text-2xl compact:size-8 compact:text-lg">{v.done ? '★' : v.icon}</span>
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="flex items-baseline justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
          <span>Next goal</span>{!v.done && <span className="truncate normal-case tracking-normal">{v.prog}</span>}
        </span>
        <b className="font-display text-base font-semibold leading-tight compact:text-sm">{v.done ? 'All goals complete!' : v.text}</b>
        <span className="h-2 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${v.pct}%` }} />
        </span>
        {v.hint && <span className="text-[13px] font-bold leading-snug text-primary compact:hidden">{v.hint}</span>}
      </span>
    </button>
  );
}
