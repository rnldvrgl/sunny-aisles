// The back room: wooden racks with one space per box you can store, boxes sorted by aisle, the boxes
// waiting at the door, and a summary of what's in stock.
import { CATS, PRODUCT_BY_ID } from '../../../shared/data.ts';
import { storageCap } from '../../../shared/sim.ts';
import { hasSpr, sprURL } from '../../sheet.js';
import { useGame, actions } from '@/game/bridge';
import { ProductImg, Text } from '@/components/art';
import { cn } from '@/lib/utils';

const PER_RACK = 5;
const order = Object.keys(CATS);
const P = (id: string) => PRODUCT_BY_ID[id];

export function StockroomPanel() {
  const v = useGame(({ state: s }) => !s ? null : {
    cap: storageCap(s),
    boxes: [...s.stock].sort((a, b) => order.indexOf(P(a.p).cat) - order.indexOf(P(b.p).cat) || P(a.p).name.localeCompare(P(b.p).name)).map(b => ({ p: b.p, n: b.n })),
    door: s.pallet.slice(0, 4).map(b => b.p), atDoor: s.pallet.length, coming: s.deliveries.length,
  });
  if (!v) return null;
  const crate = hasSpr('x_box') ? sprURL('x_box') : '';
  const used = v.boxes.length, full = used >= v.cap;
  const by = new Map<string, number>();
  for (const b of v.boxes) by.set(b.p, (by.get(b.p) || 0) + b.n);
  const racks = Array.from({ length: Math.ceil(v.cap / PER_RACK) }, (_, r) => Array.from({ length: Math.min(PER_RACK, v.cap - r * PER_RACK) }, (_, i) => v.boxes[r * PER_RACK + i]));
  return (
    <>
      <div className="mb-2.5 flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1 font-display text-[length:var(--fs-md)] text-[#4a3b42]">
          <div><b className="text-[28px]">{used}</b> / {v.cap} boxes{full ? ' · full!' : ''}</div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-[#f0e2cc] shadow-[inset_0_2px_0_rgba(0,0,0,.08)]">
            <i className={cn('block h-full rounded-full transition-[width] duration-400', full ? 'bg-gradient-to-b from-[#ffb199] to-[#e8625a]' : 'bg-gradient-to-b from-[#8fd6a9] to-[#4caf7d]')}
              style={{ width: `${Math.round(used / v.cap * 100)}%` }} />
          </div>
        </div>
        {v.coming ? <div className="rounded-full bg-[#e3f2fd] px-3 py-1.5 font-display font-semibold text-[#2f5d7c]"><Text>{`🚚 ${v.coming} on the way`}</Text></div> : null}
      </div>
      {v.atDoor ? (
        <div className="mb-3 flex items-center gap-3 rounded-[18px] border-[3px] border-dashed border-[#f5c26b] bg-[#fff4d6] px-3.5 py-2.5 max-[600px]:flex-wrap">
          <div className="flex max-[600px]:hidden">
            {v.door.map((p, i) => (
              <span key={i} className="relative -mr-3.5 size-12">
                {crate && <img src={crate} alt="" className="size-full object-contain" />}
                <ProductImg id={p} className="!absolute top-[40%] left-[30%] !h-auto !w-[46%]" />
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1 max-[600px]:basis-full">
            <b>{v.atDoor} box{v.atDoor > 1 ? 'es' : ''} waiting at the door</b>
            <div className="meta">Carry them in to put them on the racks</div>
          </div>
          <button className="pill-btn yellow small min-h-11 max-[600px]:ml-auto" data-a="unload" onClick={() => { actions.closeModals(); actions.unloadDoor(); }}>Bring them in</button>
        </div>
      ) : null}
      <div className="grid max-h-[46vh] gap-3.5 overflow-y-auto rounded-[20px] bg-gradient-to-b from-[#8b6a52] to-[#74563f] px-3 pt-3.5 pb-1.5 shadow-[inset_0_6px_0_rgba(0,0,0,.18)] max-[600px]:max-h-[40vh]">
        {racks.map((rack, r) => (
          <div key={r} className="relative">
            <div className="relative z-[1] grid grid-cols-5 gap-2 px-1.5 max-[600px]:gap-1">
              {rack.map((b, i) => b ? (
                <div key={i} title={`${P(b.p).name} · ${b.n} pcs`} className="relative grid aspect-[1.1] animate-[card-in_.25s] [place-items:end_center]">
                  {crate ? <img src={crate} alt="" className="absolute inset-0 size-full object-contain object-bottom drop-shadow-[0_3px_0_rgba(0,0,0,.2)]" />
                    : <span className="absolute inset-[14%_6%_0] rounded-md border-[3px] border-[#5a3d2e] bg-[#d9a46c]" />}
                  <span className="absolute bottom-[12%] left-[24%] grid aspect-square w-[40%] place-items-center rounded-full border-[2.5px] border-[#5a3d2e] bg-[#fffaf0] shadow-[0_2px_0_rgba(0,0,0,.15)]">
                    <ProductImg id={b.p} className="!h-auto !w-[86%]" />
                  </span>
                  <b className="absolute top-[4%] right-[2%] rounded-full bg-[#fffaf0] px-[7px] py-px font-display text-[length:var(--fs-sm)] text-[#4a3b42] shadow-[0_2px_0_rgba(0,0,0,.2)] max-[600px]:px-[5px] max-[600px]:text-[11px]">×{b.n}</b>
                </div>
              ) : (
                // an empty space keeps a box's shape, so a whole empty rack still shows its slots
                <div key={i} className="relative aspect-[1.1]"><span className="absolute inset-[10%_8%_6%] rounded-lg border-[3px] border-dashed border-white/30" /></div>
              ))}
            </div>
            <div className="-mt-1.5 h-3.5 rounded-md bg-gradient-to-b from-[#d9a46c] to-[#b98557] shadow-[0_4px_0_rgba(0,0,0,.25)]" />
          </div>
        ))}
      </div>
      {used ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[...by].map(([p, n]) => (
            <span key={p} className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#f0d9b5] bg-[#fff7ea] py-1 pr-2.5 pl-1 text-[length:var(--fs-sm)]">
              <ProductImg id={p} className="!size-7" /><b>{P(p).name}</b> {n} pcs
            </span>
          ))}
        </div>
      ) : <p className="hint center">Empty racks! Order boxes from the wholesaler.</p>}
      <div className="mt-3 text-center">
        <button className="pill-btn yellow min-h-11" data-a="whole" onClick={() => actions.openModal('whole')}><Text>🚚</Text> Open the wholesaler</button>
      </div>
    </>
  );
}
