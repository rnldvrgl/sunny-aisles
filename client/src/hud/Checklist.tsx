// Morning jobs (while the shop is closed). Tap a job to walk over and do it. Finishing all four
// before opening pays a bonus and grows the prep streak.
import { useGame, actions, type ChecklistKey } from '@/game/bridge';
import { cn } from '@/lib/utils';
import { prepList } from '../../../shared/sim.ts';
import { card } from './shared';

type Job = ReturnType<typeof prepList>[number];

export function Checklist() {
  const v = useGame(({ state: s, view }) => {
    if (!s || view !== 'world' || s.phase !== 'closed') return null;
    // serialised so the shallow compare sees changes inside the list
    return { jobs: JSON.stringify(prepList(s)), streak: s.streak };
  });
  if (!v) return null;
  const list = JSON.parse(v.jobs) as Job[];
  const all = list.every((i) => i.done);
  return (
    <div id="checklist" className={cn(card, 'sa-ui fixed right-3 top-[118px] z-[4] w-64 rotate-[0.8deg] bg-[#fff7cf]/95 p-3',
      'compact:right-1.5 compact:top-[246px] compact:w-auto compact:p-1.5')}>
      <h4 className="mb-1 flex items-center justify-center gap-2 font-display text-[15px] font-semibold compact:text-[11px]">
        Morning jobs {v.streak > 0 && <span className="text-[#e8775a]">streak {v.streak}</span>}
      </h4>
      <div className="grid gap-0.5 compact:grid-cols-4">
        {list.map((i) => (
          <button key={i.k} data-k={i.k} title={i.text} onClick={() => actions.checklist(i.k as ChecklistKey)}
            className={cn('flex min-h-9 items-center gap-2 rounded-xl px-1.5 text-left text-sm font-bold transition hover:bg-white/70 compact:min-h-10 compact:justify-center compact:px-1',
              i.done && 'text-muted-foreground line-through compact:no-underline compact:opacity-60')}>
            <span className={cn('grid size-5 shrink-0 place-items-center rounded-md border-2 text-xs text-white compact:hidden',
              i.done ? 'border-primary bg-primary' : 'border-[#e3cf8a] bg-[#fffdf2]')}>{i.done ? '✓' : ''}</span>
            <span className="text-base">{i.icon}</span>
            <span className="compact:hidden">{i.text}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-center text-xs font-bold text-primary compact:hidden">
        {all ? 'All set! Open the shop for your prep bonus' : 'Finish all four before opening for a bonus and streak'}
      </p>
    </div>
  );
}
