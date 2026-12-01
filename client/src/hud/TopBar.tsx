// The top of the shop screen: level and rating (left), day, clock and today's customers (centre),
// money, stockroom and the co-op room code (right). Element ids match what Lola's guide and the
// browser tests look for (#btn-day, #hud-stock, #hud-room).
import { useGame, actions } from '@/game/bridge';
import { clockText } from '@/game/format';
import { Icon } from '@/components/Icon';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { peso, xpFor, starGoals } from '../../../shared/data.ts';
import { boxesUsed, storageCap } from '../../../shared/sim.ts';

const pill = 'pointer-events-auto flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-white bg-card/95 shadow-pill font-display font-semibold text-cocoa';

export function TopBar() {
  const v = useGame(({ state: s, view, room }) => {
    if (!s || view !== 'world') return null;
    const lo = xpFor(s.level), hi = xpFor(s.level + 1), goals = starGoals(s.level);
    return {
      level: s.level, xp: Math.round(((s.xp - lo) / (hi - lo)) * 100), rep: s.rep.toFixed(1),
      money: peso(s.money), boxes: boxesUsed(s), cap: storageCap(s),
      day: s.day, phase: s.phase, clock: s.phase === 'open' ? clockText(s) : '',
      served: s.stats.served, record: s.record, g1: goals[0], g2: goals[1], g3: goals[2], room,
    };
  });
  if (!v) return null;
  const when = v.phase === 'open' ? v.clock : v.phase === 'closing' ? 'Closing…' : 'Closed';
  const dayAction = v.phase === 'closed' ? 'open' : v.phase === 'after' ? 'end' : null;
  const stars = [v.g1, v.g2, v.g3];

  return (
    <div className="sa-ui pointer-events-none fixed inset-x-0 top-0 z-[4] select-none">
      {/* left: pause, level, rating */}
      <div className="absolute left-3 top-3 flex items-center gap-2 compact:left-1.5 compact:top-1.5 compact:gap-1">
        <button id="btn-pause" title="Pause (P)" onClick={() => actions.openModal('pause')}
          className="pointer-events-auto grid size-11 place-items-center rounded-full border-2 border-white bg-peach shadow-pill transition active:translate-y-0.5">
          <Icon name="pause" className="size-6" />
        </button>
        <div className={cn(pill, 'h-11 pl-1 pr-3 compact:pr-2')} title="Level and rating">
          <div className="grid size-9 place-items-center rounded-full bg-butter text-lg leading-none text-[#7a5410]">{v.level}</div>
          <Progress value={v.xp} className="h-2.5 w-16 bg-muted compact:w-10 [&>[data-slot=progress-indicator]]:bg-mint" />
          <span className="flex items-center gap-1 text-base"><Icon name="star" className="size-5" />{v.rep}</span>
        </div>
      </div>

      {/* centre: day + clock, open / end button, customers and stars */}
      {/* phones: a second row under the level pill, left-aligned, so the right column keeps its space */}
      <div className="absolute left-1/2 top-3 grid -translate-x-1/2 justify-items-center gap-2 compact:left-1.5 compact:top-[52px] compact:translate-x-0 compact:justify-items-start compact:gap-1.5">
        <div className="flex items-center gap-1.5">
          <div className={cn(pill, 'h-11 px-4 text-lg compact:h-9 compact:gap-1 compact:px-2.5 compact:text-sm')}>
            <Icon name="clock" className="size-5" />Day {v.day} · {when}
          </div>
          {dayAction && (
            <button id="btn-day" onClick={() => actions.send({ c: dayAction === 'open' ? 'open' : 'endDay' })}
              className={cn('pointer-events-auto flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-white px-4 font-display text-lg font-semibold shadow-pill transition active:translate-y-0.5 compact:h-9 compact:px-3 compact:text-sm',
                dayAction === 'open' ? 'bg-primary text-primary-foreground' : 'bg-lavender text-[#3e2c66]')}>
              <Icon name={dayAction === 'open' ? 'sun' : 'moon'} className="size-5" />
              {dayAction === 'open' ? 'Open shop' : 'End the day'}
            </button>
          )}
        </div>
        <div className={cn(pill, 'h-10 pl-2 pr-3 compact:h-9')} title="Customers served today">
          <Icon name="people" className="size-7" />
          <b className="text-xl">{v.served}</b>
          <div className="grid gap-0.5">
            <span className="font-sans text-[11px] font-bold text-muted-foreground">Record {v.record}</span>
            <div className="relative h-2 w-24 rounded-full bg-muted">
              <div className="h-full rounded-full bg-butter" style={{ width: `${Math.min(100, (v.served / v.g3) * 100)}%` }} />
              {stars.map((g, i) => (
                <span key={i} className={cn('absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm leading-none', v.served >= g ? 'text-[#f5b301]' : 'text-[#d9cbb8]')}
                  style={{ left: `${(g / v.g3) * 100}%` }}>★</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* right: money, stockroom, room code */}
      <div className="absolute right-3 top-3 grid justify-items-end gap-2 compact:right-1.5 compact:top-1.5">
        <div className={cn(pill, 'h-12 min-w-36 pl-1.5 pr-4 text-2xl compact:h-10 compact:min-w-0 compact:text-lg')}>
          <Icon name="coin" className="size-9 compact:size-7" /><span id="hud-money">{v.money}</span>
        </div>
        <button id="hud-stock" title="Stockroom" onClick={() => actions.openModal('stockroom')}
          className={cn(pill, 'h-9 px-3 text-base transition active:translate-y-0.5', v.boxes >= v.cap && 'bg-accent text-destructive')}>
          <Icon name="box" className="size-5" />{v.boxes}/{v.cap}
        </button>
        {v.room && (
          <div id="hud-room" className={cn(pill, 'h-9 px-3 text-sm')} title="Share this code with friends">
            Room <b className="tracking-[2px] text-primary">{v.room}</b>
          </div>
        )}
      </div>
    </div>
  );
}
