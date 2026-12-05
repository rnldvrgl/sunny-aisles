// A phone order's crate: pack each item from the shelves, then send it with the courier.
import { PHONE, PRODUCT_BY_ID, DAY_LEN } from '../../../shared/data.ts';
import { onShelf } from '../../../shared/sim.ts';
import { useGame, actions } from '@/game/bridge';
import { money, heartsOf } from '@/game/format';
import { ProductImg, Text } from '@/components/art';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';

// Time left on an order, in in-game hours and minutes (the open day is 12 hours).
export function timeLeft(until: number, time: number): string {
  const mins = Math.max(0, Math.round((until * DAY_LEN - time) / DAY_LEN * 12 * 60));
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
}

export function PhonePanel() {
  const o = useGame(({ state: s }) => {
    const o = s?.phone?.find(x => x.state === 'open');
    if (!s || !o) return null;
    const items = o.items.map(i => ({ ...i, got: o.packed[i.p] || 0, shelf: onShelf(s, i.p), price: s.prices[i.p] }));
    return { id: o.id, who: o.who, hearts: heartsOf(s.friends, o.who), left: timeLeft(o.until, s.time), items };
  });
  useEffect(() => { if (!o) actions.closeModals(); }, [o]);   // the order lapsed or was sent elsewhere (co-op)
  if (!o) return null;
  const value = o.items.reduce((a, i) => a + i.price * Math.min(i.q, i.got), 0);
  const full = o.items.every(i => i.got >= i.q);
  const pay = value * PHONE.markup * (full ? 1 + PHONE.fullBonus : 1);
  const act = (cmd: Parameters<typeof actions.send>[0]) => { actions.send(cmd); actions.sound('click'); };
  return (
    <>
      <p className="note-line">
        <b>{o.who}</b> {o.hearts ? <Text>{'💛'.repeat(o.hearts)}</Text> : null} would like these sent over. Pack them from your shelves,
        then send the crate with the courier. A full crate pays a bonus. <b>{o.left}</b> left.
      </p>
      <div className="my-2 grid gap-2">
        {o.items.map(i => {
          const done = i.got >= i.q;
          return (
            <div key={i.p} className={cn('grid grid-cols-[44px_1fr_auto_auto] items-center gap-2.5 rounded-[14px] border-2 px-2.5 py-1.5',
              done ? 'border-[#bfe6cb] bg-[#effaf2]' : 'border-[var(--line)] bg-[#fffaf0]')}>
              <ProductImg id={i.p} className="!size-10" />
              <div><b>{PRODUCT_BY_ID[i.p].name}</b><div className="meta">{i.shelf} on the shelves</div></div>
              <span className="font-display text-[length:var(--fs-lg)] font-semibold">{i.got}/{i.q}</span>
              <button className="pill-btn green small min-h-11" data-a="pack" data-p={i.p} disabled={done || !i.shelf}
                onClick={() => act({ c: 'pack', id: o.id, p: i.p })}>{done ? '✓ Packed' : '+ Pack'}</button>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span>{full ? 'Complete crate' : 'Pays for what is packed'}: <b>{money(pay)}</b></span>
        <button className="pill-btn yellow min-h-11" data-a="send" disabled={value <= 0}
          onClick={() => { act({ c: 'sendOrder', id: o.id }); actions.closeModals(); }}><Text>🚚</Text> Send with courier</button>
      </div>
    </>
  );
}
