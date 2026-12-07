// Letters from neighbours: set aside a few items from the stockroom for an evening pick-up.
import { PRODUCT_BY_ID } from '../../../shared/data.ts';
import { stockCount } from '../../../shared/sim.ts';
import { useGame, actions } from '@/game/bridge';
import { money } from '@/game/format';
import { ProductImg, Text } from '@/components/art';

export function MailPanel() {
  const letters = useGame(({ state: s }) => !s ? [] : s.mail.filter(m => m.state === 'new' || m.state === 'ready')
    .map(m => ({ id: m.id, who: m.who, p: m.p, n: m.n, reward: m.reward, ready: m.state === 'ready', tomorrow: m.until > s.day, have: stockCount(s, m.p) })));
  return (
    <>
      {!letters.length && <p className="hint"><Text>No letters right now. Neighbours write in the morning, so check back tomorrow! 💌</Text></p>}
      <div className="grid gap-3">
        {letters.map(m => (
          <div key={m.id} className="rounded-3xl border-l-[9px] border-l-[#7ec4e8] bg-[#fffdf8] py-3 pr-4 pl-3 shadow-[0_5px_0_rgba(120,84,56,.16),0_10px_18px_rgba(120,84,56,.08)]">
            <div className="font-bold text-[#8b6ad8]"><Text>{`✉️ ${m.who}`}</Text></div>
            <p className="my-1.5 font-display text-[length:var(--fs-sm)] font-semibold text-[#8a7466]">
              Could you set aside <b className="font-display text-[length:var(--fs-lg)] font-bold text-[#4a3b42]">{m.n} × {PRODUCT_BY_ID[m.p].name}</b>{' '}
              <ProductImg id={m.p} className="!inline-block !size-[22px] align-middle" /> for me? I’ll pick them up this evening.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="meta">Reward <b className="pos">{money(m.reward)}</b> · {m.tomorrow ? 'due tomorrow' : 'due tonight'}</span>
              {m.ready ? <b className="pos"><Text>✅ Set aside · pick-up tonight</Text></b> : (
                <span className="flex gap-2">
                  <button className="small-btn min-h-11" data-a="order" data-p={m.p} onClick={() => { actions.orderItem(m.p); actions.sound('click'); }}>Order</button>
                  <button className="pill-btn green small min-h-11" data-a="aside" data-id={m.id} disabled={m.have < m.n}
                    onClick={() => { actions.send({ c: 'setAside', id: m.id }); actions.sound('click'); }}>Set aside ({m.have}/{m.n})</button>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="hint mt-2">Set-aside items come from the stockroom. Requests are paid when you end the day.</p>
    </>
  );
}
