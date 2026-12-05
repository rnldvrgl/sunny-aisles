// Staff: hire helpers, see what they're doing, and train their three skills (Speed, Focus, Charm).
// Training makes them better at the job but raises their daily wage.
import { STAFF, SKILLS, SKILL_NAME, SKILL_MAX, PRODUCT_BY_ID, skillCost, staffWage, peso } from '../../../shared/data.ts';
import type { Skill, Skills, StaffRole, StaffDef, WorkerRole } from '../../../shared/data.ts';
import { dailyWages } from '../../../shared/sim.ts';
import type { GameState, Worker } from '../../../shared/types.ts';
import { hasSpr, sprURL } from '../../sheet.js';
import { useGame, actions } from '@/game/bridge';
import { money } from '@/game/format';
import { GameIcon, Text } from '@/components/art';
import { cn } from '@/lib/utils';
import type { CSSProperties, ReactNode } from 'react';

const SKILL_ICON: Record<Skill, string> = { speed: 'clock', focus: 'scroll', charm: 'heart' };
const BASE: Skills = { speed: 1, focus: 1, charm: 1 };
type Crew = { name: string; trait: string; skills: Skills } | null;

// What a hired helper is doing right now (one short line under their name).
function status(s: GameState, role: WorkerRole, w: Worker): string {
  const t = w.task;
  if (role === 'janitor') return t ? '🧽 Mopping up' : s.mess.length ? '🚶 On the way' : '☕ All clean';
  if (role === 'porter') return w.carry ? `📦 Carrying ${w.carry.length} box${w.carry.length > 1 ? 'es' : ''}` : t ? '🚶 Fetching boxes' : '☕ Waiting for deliveries';
  if (role === 'stocker') return t && w.carry ? `🧺 Stocking ${PRODUCT_BY_ID[w.carry[0].p].name}` : '☕ Shelves look good';
  if (role === 'opener') return s.phase === 'closed' ? (t ? '☀️ Morning rounds' : '✅ Morning done') : '😴 Back tomorrow morning';
  if (role === 'buyer') return '📋 Keeping an eye on stock';
  if (role === 'bagger') return s.tills.some(t => t.op) ? '🛍️ Bagging at your till' : '☕ Waiting for you at the till';
  return '';
}

function useStaff() {
  return useGame(({ state: s }) => {
    if (!s) return null;
    const roles = (Object.keys(STAFF) as StaffRole[]).filter((r): r is WorkerRole => r !== 'cashier').map(role => {
      const w = s.staff[role];
      return { role, crew: w ? { name: w.name, trait: w.trait, skills: { ...w.skills } } : null, status: w ? status(s, role, w) : '' };
    });
    const working = s.tills.filter(t => t.staff).length;
    return {
      money: s.money, level: s.level, wages: dailyWages(s), roles,
      cashier: {
        crew: working ? { name: s.cashier.name, trait: s.cashier.trait, skills: { ...s.cashier.skills } } : null, working,
        tills: s.tills.map(t => ({ open: t.open, staff: t.staff })),
      },
    };
  });
}

const Dots = ({ n }: { n: number }) => (
  <span className="flex gap-1">
    {Array.from({ length: SKILL_MAX }, (_, i) => (
      <i key={i} className={cn('size-[13px] rounded-full', i < n ? 'bg-[#ffc94d] shadow-[inset_0_-2px_0_#e0a52a]' : 'bg-[#e6dccd] shadow-[inset_0_-2px_0_rgba(0,0,0,.08)]')} />
    ))}
  </span>
);

// One skill: icon, name, level dots, a train button, and what it does in this job.
function SkillRow({ role, st, crew, k, cash }: { role: StaffRole; st: StaffDef; crew: Crew; k: Skill; cash: number }) {
  const lvl = crew ? crew.skills[k] : 1, cost = skillCost(st, lvl);
  return (
    <div className="grid grid-cols-[24px_58px_1fr_auto] items-center gap-x-2 gap-y-px">
      <GameIcon name={SKILL_ICON[k]} className="!size-[22px] [&_img]:size-full [&_svg]:size-full" />
      <b className="font-display">{SKILL_NAME[k]}</b>
      <Dots n={lvl} />
      {!crew ? <span /> : lvl >= SKILL_MAX ? <span className="font-display text-[13px] font-semibold text-[#b07a10]">Max</span> : (
        <button data-a="skill" data-role={role} data-k={k} disabled={cash < cost} title={`Train ${SKILL_NAME[k]} to ${lvl + 1}`}
          onClick={() => { actions.send({ c: 'skill', role, k }); actions.sound('click'); }}
          className="min-h-8 rounded-full border-2 border-white bg-[#86d9ad] px-2.5 py-0.5 font-display text-[13px] font-semibold whitespace-nowrap text-[#14513a] shadow-[0_2px_0_rgba(74,53,41,.18)] disabled:cursor-default disabled:opacity-50 compact:min-h-11">
          + {peso(cost, false)}
        </button>
      )}
      <span className="col-[2/-1] text-[12.5px] leading-tight text-[var(--ink-soft)]">{st.skills[k]}</span>
    </div>
  );
}

function Card({ role, title, crew, status, cash, level, acts }: { role: StaffRole; title?: string; crew: Crew; status?: string; cash: number; level: number; acts: ReactNode }) {
  const st = STAFF[role], locked = level < st.lvl;
  const wage = staffWage(st, crew ? crew.skills : BASE);
  return (
    <div style={{ '--job': st.color } as CSSProperties} data-role={role}
      className={cn('flex flex-col gap-2 rounded-3xl border-l-[9px] border-l-[var(--job)] py-3 pr-4 pl-3 shadow-[0_5px_0_rgba(120,84,56,.16),0_10px_18px_rgba(120,84,56,.08)]',
        crew ? 'bg-[color-mix(in_srgb,var(--job)_8%,white)]' : 'bg-[#fffdf8]', locked && 'opacity-60')}>
      <div className="flex items-center gap-2.5">
        <div className="grid size-16 flex-none place-items-center overflow-hidden rounded-2xl border-2 border-[color-mix(in_srgb,var(--job)_45%,white)] bg-[color-mix(in_srgb,var(--job)_22%,white)] text-[34px]">
          {hasSpr('staff_' + role) ? <img src={sprURL('staff_' + role)} alt="" draggable={false} className="size-full object-cover object-top" /> : <Text>{st.icon}</Text>}
        </div>
        <div className="min-w-0">
          <b className="font-display text-[length:var(--fs-lg)] text-[color-mix(in_srgb,var(--job)_70%,#4a3529)]">{title || st.name}</b>
          {crew ? <>
            <div className="text-[length:var(--fs-md)] font-extrabold">{crew.name}</div>
            <div className="text-[length:var(--fs-sm)] text-[var(--ink-soft)] italic">{crew.trait}</div>
          </> : <div className="text-[length:var(--fs-sm)] text-[var(--ink-soft)] italic">{st.desc}</div>}
          {crew && status ? <div className="font-bold text-[#2f9e6a]"><Text>{status}</Text></div> : null}
        </div>
      </div>
      <div className="grid gap-1.5 rounded-[14px] bg-[color-mix(in_srgb,var(--job)_7%,#fffaf0)] px-2.5 py-2">
        {SKILLS.map(k => <SkillRow key={k} role={role} st={st} crew={crew} k={k} cash={cash} />)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 [&_button]:min-h-11">
        <span className="text-[length:var(--fs-sm)]">Wage <b>{money(wage)}</b>/day{crew ? '' : ' to start'}</span>
        {locked ? <span className="t want">Level {st.lvl}</span> : acts}
      </div>
    </div>
  );
}

export function StaffPanel() {
  const v = useStaff();
  if (!v) return null;
  const hire = (role: StaffRole, i?: number) => { actions.send({ c: 'hire', role, i }); actions.sound('click'); };
  const fire = (role: StaffRole, i?: number) => { actions.send({ c: 'fire', role, i }); actions.sound('click'); };
  const C = STAFF.cashier;
  return (
    <>
      <p className="note-line">
        Helpers do their job on their own. Each has <b>Speed</b>, <b>Focus</b> and <b>Charm</b>: tap <b>+</b> to train a skill.
        Training makes them better at the job but raises their daily wage. Wages are paid at the end of each day (today: <b>{money(v.wages)}</b>).
      </p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] gap-2.5">
        {v.roles.map(({ role, crew, status }) => (
          <Card key={role} role={role} crew={crew} status={status} cash={v.money} level={v.level}
            acts={crew
              ? <button className="small-btn" data-a="fire" data-role={role} onClick={() => fire(role)}>Let go</button>
              : <button className="pill-btn green small" data-a="hire" data-role={role} disabled={v.money < STAFF[role].cost} onClick={() => hire(role)}>Hire {money(STAFF[role].cost)}</button>} />
        ))}
        <Card role="cashier" title="Cashiers" crew={v.cashier.crew} cash={v.money} level={v.level}
          status={v.cashier.working ? `Working ${v.cashier.working} till${v.cashier.working > 1 ? 's' : ''}` : ''}
          acts={<>{v.cashier.tills.map((t, i) => !t.open ? null : t.staff
            ? <button key={i} className="small-btn" data-a="fire" data-role="cashier" data-i={i} onClick={() => fire('cashier', i)}>Till {i + 1}: let go</button>
            : <button key={i} className="pill-btn green small" data-a="hire" data-role="cashier" data-i={i} disabled={v.money < C.cost} onClick={() => hire('cashier', i)}>Till {i + 1}: hire {money(C.cost)}</button>)}</>} />
      </div>
    </>
  );
}
