// Goals: the story (a few around the current one), today's stars and daily goals, and badges.
// The tab buttons sit in the modal frame (index.html); the game publishes which one is open.
import { starGoals, starBonus, peso, PESO } from '../../../shared/data.ts';
import { STORY, ACHIEVEMENTS, dailyProgress } from '../../../shared/missions.ts';
import { useGame } from '@/game/bridge';
import { money } from '@/game/format';
import { Text, GameIcon } from '@/components/art';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

const Bar = ({ v, n }: { v: number; n: number }) => <div className="bar"><div style={{ width: `${Math.round(v / n * 100)}%` }} /></div>;
const Row = ({ cls, icon, children }: { cls?: string; icon: string | ReactNode; children: ReactNode }) => (
  <div className={cn('row', cls)}><div className="icon">{typeof icon === 'string' ? <Text>{icon}</Text> : icon}</div><div className="grow">{children}</div></div>
);
// 1–3 stars side by side, smaller when there are more, so they fit the icon box.
const Stars = ({ n }: { n: number }) => (
  <span className="flex items-center justify-center">
    {Array.from({ length: n }, (_, i) => <GameIcon key={i} name="star" className={cn(n === 1 ? '!size-11' : n === 2 ? '!size-7' : '!size-[22px]', '[&_img]:size-full [&_svg]:size-full')} />)}
  </span>
);

function Story() {
  const v = useGame(({ state: s }) => !s ? null : {
    at: s.story,
    goals: STORY.map((m, i) => ({ i, text: m.text, icon: m.icon, n: m.n, fmt: m.fmt, money: m.money, xp: m.xp, v: i === s.story ? Math.min(m.n, m.val(s)) : 0 }))
      .filter(g => g.i >= s.story - 3 && g.i <= s.story + 2),
  });
  if (!v) return null;
  const fmt = (g: { fmt?: string; n: number }, val: number) => g.fmt === 'money' ? `${money(val)} / ${money(g.n)}` : `${val}/${g.n}`;
  return (
    <>
      <div className="rows">
        {v.goals.map(g => {
          const st = g.i < v.at ? 'done' : g.i === v.at ? 'active' : 'future';
          return (
            <Row key={g.i} cls={st} icon={st === 'done' ? '✅' : g.icon}>
              <b>{st === 'future' ? '???' : g.text}</b>
              <div className="meta">Reward {money(g.money)}{g.xp ? ` · ${g.xp} XP` : ''}{st === 'active' ? ` · ${fmt(g, g.v)}` : ''}</div>
              {st === 'active' && <Bar v={g.v} n={g.n} />}
            </Row>
          );
        })}
      </div>
      <p className="hint"><Text>{`${Math.min(v.at, STORY.length)}/${STORY.length} goals complete${v.at >= STORY.length ? ' · 🎉 Your shop is the pride of the town!' : ''}`}</Text></p>
    </>
  );
}

function Daily() {
  const v = useGame(({ state: s }) => !s ? null : {
    served: s.stats.served, stars: starGoals(s.level), bonus: starBonus(s.level),
    goals: s.daily.map(g => ({ text: g.text, n: g.n, money: g.money, done: g.done, v: Math.min(g.n, dailyProgress(s, g)) })),
  });
  if (!v) return null;
  return (
    <>
      <div className="section-title">Today’s stars · serve customers</div>
      <div className="rows">
        {v.stars.map((g, i) => (
          <Row key={i} cls={v.served >= g ? 'done' : ''} icon={<Stars n={i + 1} />}>
            <b>Serve {g} customers</b>
            <div className="meta">{Math.min(g, v.served)}/{g} · +{money(v.bonus)} at the end of the day</div>
          </Row>
        ))}
      </div>
      <div className="section-title">Daily goals</div>
      <div className="rows">
        {v.goals.map((g, i) => (
          <Row key={i} cls={g.done ? 'done' : ''} icon={g.done ? '✅' : '📌'}>
            <b>{g.text}</b>
            <div className="meta">{g.done ? 'Done!' : `${g.v}/${g.n}`} · +{money(g.money)}</div>
            <Bar v={g.v} n={g.n} />
          </Row>
        ))}
      </div>
      <p className="hint">New daily goals every morning.</p>
    </>
  );
}

function Badges() {
  const list = useGame(({ state: s }) => !s ? [] : ACHIEVEMENTS.map(a => ({ id: a.id, icon: a.icon, name: a.name, text: a.text, n: a.n, got: !!s.ach[a.id], v: Math.min(a.n, a.val(s)) })));
  const got = list.filter(a => a.got).length;
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
        {list.map(a => (
          <div key={a.id} className={cn('grid gap-1 rounded-3xl border-l-[9px] py-3 pr-4 pl-3 text-center shadow-[0_5px_0_rgba(120,84,56,.16),0_10px_18px_rgba(120,84,56,.08)]',
            a.got ? 'border-l-[#f4d77a] bg-[#fff6d6]' : 'border-l-[#7ec4e8] bg-[#fffdf8]')}>
            <div className={cn('text-[30px]', !a.got && 'opacity-45 grayscale')}><Text>{a.icon}</Text></div>
            <b className="font-display text-[length:var(--fs-md)] font-bold text-[#4a3b42]">{a.name}</b>
            <div className="text-[length:var(--fs-sm)] text-[var(--ink-soft)]">{a.text}</div>
            {a.got ? <div className="meta pos">Unlocked</div>
              : <div className="h-[7px] overflow-hidden rounded-full bg-[var(--line)]"><div className="h-full bg-[var(--mint)]" style={{ width: `${Math.round(a.v / a.n * 100)}%` }} /></div>}
          </div>
        ))}
      </div>
      <p className="hint">{got}/{ACHIEVEMENTS.length} · each pays {peso(25 * PESO, false)}</p>
    </>
  );
}

export function MissionsPanel() {
  const tab = useGame(s => s.tab);
  return tab === 'daily' ? <Daily /> : tab === 'story' ? <Story /> : <Badges />;
}
