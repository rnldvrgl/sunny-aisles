// The Today note: the rush hours (and what each crowd buys), and the regulars who said they'd drop by.
// Each item shows ✓ when it's on the shelves right now.
import { RUSHES, PRODUCT_BY_ID, isMarketDay, MAX_HEARTS } from '../../../shared/data.ts';
import { onShelf, available } from '../../../shared/sim.ts';
import { useGame } from '@/game/bridge';
import { clockAt, heartsOf } from '@/game/format';
import { ProductImg, Text, Hearts } from '@/components/art';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface Item { p: string; q?: number; have: number }

function useToday() {
  return useGame(({ state: s }) => {
    if (!s) return null;
    const item = (p: string, q?: number): Item => ({ p, q, have: onShelf(s, p) });
    return {
      market: isMarketDay(s.day),
      rushes: RUSHES.map(r => ({ name: r.name, icon: r.icon, who: r.who, at: r.from, items: r.items.filter(p => available(s, PRODUCT_BY_ID[p])).map(p => item(p)) })),
      visits: (s.today?.visits || []).map(v => ({ who: v.who, at: v.at, done: !!v.done, hearts: heartsOf(s.friends, v.who), wants: v.wants.map(w => item(w.p, w.q)) })),
    };
  });
}

function Chip({ p, q, have }: Item) {
  const ok = have >= (q || 1);
  return (
    <span title={`${PRODUCT_BY_ID[p].name}: ${have} on the shelves`}
      className={cn('inline-flex items-center gap-0.5 rounded-[10px] border-2 bg-white py-0.5 pr-1.5 pl-0.5', ok ? 'border-[#e6d8c4]' : 'border-[#f2c4b4]')}>
      <ProductImg id={p} className="!size-[30px]" />
      {q ? <b className="text-[13px]">×{q}</b> : null}
      <i className={cn('text-xs font-extrabold not-italic', ok ? 'text-[#2f9e6a]' : 'text-[#d0603f]')}>{ok ? '✓' : '✗'}</i>
    </span>
  );
}

function Row({ time, done, children }: { time: string; done?: boolean; children: ReactNode }) {
  return (
    <div className={cn('grid grid-cols-[92px_1fr] items-start gap-2 rounded-[14px] border-2 border-[var(--line)] bg-[#fffaf0] px-2.5 py-2', done && 'opacity-55')}>
      <span className="pt-0.5 font-display font-semibold whitespace-nowrap text-[#e8775a]">{time}</span>
      <div>{children}</div>
    </div>
  );
}
const Heading = ({ children }: { children: string }) => <h4 className="mt-2.5 mb-1 font-display font-semibold text-[#b07a10]">{children}</h4>;

export function TodayPanel() {
  const t = useToday();
  if (!t) return null;
  return (
    <>
      <p className="note-line">
        {t.market && <><Text>🎪</Text> <b>Market day!</b> A busy day with lots of regulars. </>}
        Here’s who’s coming today. A ✓ means it’s on your shelves right now.
      </p>
      <Heading>Rush hours</Heading>
      <div className="grid gap-2">
        {t.rushes.map(r => (
          <Row key={r.name} time={clockAt(r.at)}>
            <b><Text>{`${r.icon} ${r.name}`}</Text></b>
            <div className="meta">{r.who}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {r.items.length ? r.items.map(i => <Chip key={i.p} {...i} />) : <span className="meta">Nothing they like is licensed yet</span>}
            </div>
          </Row>
        ))}
      </div>
      <Heading>Regulars dropping by</Heading>
      {t.visits.length ? (
        <div className="grid gap-2">
          {t.visits.map(v => (
            <Row key={v.who} time={`~${clockAt(v.at)}`} done={v.done}>
              <b>{v.who}</b> <Hearts n={v.hearts} of={MAX_HEARTS} className="ml-1 text-sm" />
              <div className="mt-1 flex flex-wrap gap-1.5">{v.wants.map(i => <Chip key={i.p} {...i} />)}</div>
              {v.done && <div className="meta">Already came by</div>}
            </Row>
          ))}
        </div>
      ) : <p className="meta">No regulars have said they’re coming today.</p>}
    </>
  );
}
