// The checkout, like standing at a real till. The 3D counter and belt stay in view (tap an item on the
// belt to scan it); this layer adds:
//  - the register display: items, total and, for cash, what was paid and the change due (always shown);
//  - the bag, filling up as you scan;
//  - the payment: tap the card reader, or take the customer's cash;
//  - the cash drawer: pick notes and coins onto the change tray, with a meter that shows counted vs due,
//    then hand it over.
// Ids (#till-ui, #till-panel, #till-back, #till-card, #till-cash, #till-drawer, #till-ui-pay) are what
// Lola's guide and the browser tests point at.
import { useEffect, useState } from 'react';
import { useGame, actions } from '@/game/bridge';
import { Icon } from '@/components/Icon';
import { cn } from '@/lib/utils';
import { peso, DENOMS, PRODUCT_BY_ID } from '../../../shared/data.ts';
import { round2 } from '../../../shared/sim.ts';
import { productURL } from '../../art.js';
import { Money, Note, Coin, NOTE_MIN, breakDown, label } from './Money';

const panel = 'pointer-events-auto rounded-3xl border-2 border-white bg-card/95 text-cocoa shadow-pill';

export function TillView() {
  const v = useGame(({ state: s, view, till }) => {
    if (!s || view !== 'till') return null;
    const t = s.tills[till];
    if (!t) return null;
    return {
      i: till, stage: t.stage, method: t.method, total: t.total, given: t.given, gave: t.gave, cust: t.cust,
      belt: JSON.stringify(t.belt.map((b) => [b.p, b.sc, b.bg])),
      waiting: Math.max(0, t.line.length - (t.cust ? 1 : 0)),
      open: s.phase === 'open' || s.phase === 'closing', pos: !!s.up.pos, scanner: !!s.up.scanner,
    };
  });
  const [draft, setDraft] = useState<number[]>([]);
  useEffect(() => setDraft([]), [v?.cust, v?.stage]);
  if (!v) return null;

  const belt = JSON.parse(v.belt) as [string, number, number][];
  const scanned = belt.filter((b) => b[1]).length;
  const bag = belt.filter((b) => b[2]).sort((a, b) => a[2] - b[2]).map((b) => b[0]);
  const due = round2(v.given - v.total - v.gave);
  const counted = round2(draft.reduce((a, b) => a + b, 0));
  const send = (c: string, extra: Record<string, unknown> = {}) => actions.send({ c, i: v.i, ...extra });

  return (
    <div id="till-ui" className="sa-ui pointer-events-none fixed inset-0 z-[5] select-none">
      {/* register display */}
      <div id="till-panel" className={cn(panel, 'absolute right-4 top-4 w-72 overflow-hidden compact:right-2 compact:top-2 compact:w-[calc(100vw-72px)] compact:max-w-[340px]')}>
        <div className="flex items-center justify-between bg-[#3f5b55] px-4 py-1.5 font-display text-sm font-semibold text-[#d8f5e8]">
          <span className="flex items-center gap-1.5"><Icon name="till" className="size-5" />Till {v.i + 1}</span>
          {v.waiting > 0 && <span>{v.waiting} waiting</span>}
        </div>
        <div className="grid gap-0.5 bg-[#d8f5e8] px-4 py-2 font-mono text-[#24403a]">
          <Row k="Items" val={`${scanned}/${belt.length}`} />
          <div className="flex items-baseline justify-between font-display"><span className="text-sm font-semibold">TOTAL</span><b className="text-3xl compact:text-2xl">{peso(v.total)}</b></div>
          {v.method === 'cash' && (v.stage === 'pay' || v.stage === 'change') && (
            <>
              <Row k="Paid" val={peso(v.given)} />
              <Row k="Change due" val={peso(round2(v.given - v.total))} strong />
            </>
          )}
          {v.method === 'card' && v.stage === 'pay' && <Row k="Paying by" val="card" strong />}
        </div>
      </div>

      {/* the bag */}
      {(v.stage === 'scan' || v.stage === 'pay' || v.stage === 'change') && (
        <div className={cn(panel, 'absolute left-4 top-1/3 grid w-36 justify-items-center gap-1 p-3 compact:left-2 compact:top-[150px] compact:w-24 compact:p-2')}>
          <div className="flex min-h-16 flex-wrap-reverse content-start justify-center gap-0.5 rounded-b-2xl border-x-2 border-b-2 border-dashed border-[#d9c7ae] bg-[#fffaf0] p-1 compact:min-h-12">
            {bag.map((p, k) => (
              <img key={k} src={productURL(p)} alt={PRODUCT_BY_ID[p]?.name} draggable={false}
                className="size-9 animate-in slide-in-from-top-6 fade-in duration-300 compact:size-6" />
            ))}
          </div>
          <span className="flex items-center gap-1 whitespace-nowrap font-display text-sm font-semibold compact:text-xs"><Icon name="bag" className="size-5 compact:hidden" />{bag.length} in the bag</span>
        </div>
      )}

      {/* payment area */}
      <div id="till-ui-pay" className="absolute inset-x-0 bottom-4 flex justify-center px-4 compact:bottom-2 compact:px-2">
        {v.stage === 'idle' && <Hint icon="people">{v.open ? 'Waiting for the next customer…' : 'The shop is closed. Open it to get customers.'}</Hint>}
        {v.stage === 'belt' && <Hint icon="bag">Unpacking the basket onto the belt…</Hint>}
        {v.stage === 'scan' && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Hint icon="scanner">Tap each item on the belt to scan it. It goes straight into the bag.</Hint>
            {v.scanner && <Big id="till-scanall" tone="yellow" icon="scanner" onClick={() => send('scanAll')}>Scan all</Big>}
          </div>
        )}
        {v.stage === 'pay' && v.method === 'card' && (
          <div className={cn(panel, 'flex items-center gap-4 p-3 pr-4')}>
            <div className="grid justify-items-center gap-1">
              <Icon name="card" className="size-16 -rotate-6 animate-in slide-in-from-top-4 duration-500 compact:size-12" />
              <span className="text-xs font-bold text-muted-foreground">The customer's card</span>
            </div>
            <Big id="till-card" tone="blue" icon="card" onClick={() => { actions.sound('cash'); send('card'); }}>Tap the card reader</Big>
          </div>
        )}
        {v.stage === 'pay' && v.method === 'cash' && (
          <div className={cn(panel, 'grid justify-items-center gap-2 p-3')}>
            <span className="font-display text-base font-semibold">The customer hands you {peso(v.given)}</span>
            <button id="till-cash" onClick={() => { actions.sound('cash'); send('cash'); }}
              className="flex min-h-14 flex-wrap items-center justify-center gap-1 rounded-2xl bg-[#fff3df] p-2 transition hover:-translate-y-0.5 active:translate-y-0.5">
              {breakDown(v.given).map((d, k) => <Money key={k} value={d} className="drop-shadow-sm" />)}
              <span className="ml-2 rounded-full bg-primary px-4 py-2 font-display text-base font-semibold text-primary-foreground">Take the cash</span>
            </button>
          </div>
        )}
        {v.stage === 'change' && (
          <Drawer due={due} counted={counted} draft={draft} pos={v.pos}
            pick={(d) => { actions.sound('coin'); setDraft([...draft, d]); }}
            putBack={(k) => setDraft(draft.filter((_, j) => j !== k))}
            undo={() => setDraft(draft.slice(0, -1))}
            clear={() => setDraft([])}
            auto={() => { send('change', { v: due }); setDraft([]); }}
            give={() => { send('change', { v: counted }); setDraft([]); }} />
        )}
      </div>

      {/* Back: bottom-left on big screens; a round button top-left on phones, clear of the drawer */}
      <button id="till-back" onClick={() => actions.closeView()} aria-label="Back"
        className="pointer-events-auto absolute bottom-4 left-4 flex h-12 items-center gap-1 rounded-full border-2 border-white bg-[#5e4a3e] px-5 font-display text-base font-semibold text-white shadow-pill transition active:translate-y-0.5 compact:bottom-auto compact:left-2 compact:top-2 compact:size-11 compact:justify-center compact:px-0">
        <Icon name="back" className="size-5 [&_*]:stroke-white" /><span className="compact:hidden">Back</span>
      </button>
    </div>
  );
}

function Row({ k, val, strong }: { k: string; val: string; strong?: boolean }) {
  return <div className={cn('flex justify-between text-sm', strong && 'font-bold text-[#1f6b4f]')}><span>{k}</span><span>{val}</span></div>;
}

function Hint({ icon, children }: { icon: 'people' | 'bag' | 'scanner'; children: React.ReactNode }) {
  return (
    <div className={cn(panel, 'flex items-center gap-2 px-4 py-2.5 font-display text-base font-semibold compact:text-sm')}>
      <Icon name={icon} className="size-7" />{children}
    </div>
  );
}

const TONES = { blue: 'bg-[#86c9f2] text-[#173f5c]', yellow: 'bg-[#ffd76e] text-[#6b4a10]', green: 'bg-primary text-primary-foreground', plain: 'bg-[#fff3df] text-cocoa' };
function Big({ id, tone, icon, onClick, children, disabled }:
  { id?: string; tone: keyof typeof TONES; icon?: 'card' | 'scanner' | 'check' | 'wand' | 'undo'; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button id={id} onClick={onClick} disabled={disabled}
      className={cn('pointer-events-auto flex min-h-12 items-center gap-2 rounded-2xl border-2 border-white px-4 font-display text-base font-semibold shadow-[inset_0_-4px_0_rgb(0_0_0/0.12),0_3px_8px_rgb(74_53_41/0.18)] transition active:translate-y-0.5 disabled:opacity-50', TONES[tone])}>
      {icon && <Icon name={icon} className="size-6" />}{children}
    </button>
  );
}

// The open cash drawer and the change tray above it.
function Drawer({ due, counted, draft, pos, pick, putBack, undo, clear, auto, give }: {
  due: number; counted: number; draft: number[]; pos: boolean;
  pick: (d: number) => void; putBack: (k: number) => void; undo: () => void; clear: () => void; auto: () => void; give: () => void;
}) {
  const diff = round2(due - counted);
  const state = Math.abs(diff) < 0.005 ? 'exact' : diff > 0 ? 'short' : 'over';
  const pct = due > 0 ? Math.min(100, (counted / due) * 100) : 100;
  return (
    <div className={cn(panel, 'grid w-[min(100%,760px)] gap-2 p-3 compact:gap-1.5 compact:p-2')}>
      {/* change tray + meter */}
      <div className="grid gap-1.5 rounded-2xl bg-[#fff3df] p-2">
        <div className="flex items-baseline justify-between gap-2 font-display font-semibold">
          <span className="text-base compact:text-sm">Change due <b className="text-xl text-primary compact:text-lg">{peso(due)}</b></span>
          <span className={cn('text-base compact:text-sm', state === 'exact' ? 'text-primary' : state === 'over' ? 'text-destructive' : 'text-[#b07a10]')}>
            {state === 'exact' ? 'Exactly right!' : state === 'short' ? `${peso(diff)} still to count` : `${peso(-diff)} too much`}
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white">
          <div className={cn('h-full rounded-full transition-[width] duration-200', state === 'over' ? 'bg-destructive' : state === 'exact' ? 'bg-primary' : 'bg-butter')} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex min-h-12 flex-wrap items-center gap-1 compact:min-h-9">
          {draft.length === 0 && <span className="text-sm font-bold text-muted-foreground">Tap notes and coins below to count the change here.</span>}
          {draft.map((d, k) => (
            <button key={k} onClick={() => putBack(k)} title="Put it back" className="animate-in zoom-in-75 duration-150">
              {d >= NOTE_MIN ? <Note value={d} className="w-16 compact:w-12" /> : <Coin value={d} className="scale-90" />}
            </button>
          ))}
        </div>
      </div>
      {/* the drawer */}
      <div id="till-drawer" className="grid grid-cols-10 gap-1.5 rounded-2xl bg-[#c98f5c] p-2 shadow-[inset_0_4px_8px_rgb(0_0_0/0.2)] compact:grid-cols-5 compact:gap-1 compact:p-1.5">
        {DENOMS.map((d) => (
          <button key={d} onClick={() => pick(d)} aria-label={label(d)}
            className="grid min-h-16 place-items-center rounded-xl bg-[#f3dcc0] p-1 transition hover:-translate-y-0.5 active:scale-95 compact:min-h-12">
            {d >= NOTE_MIN ? <Note value={d} className="w-full max-w-20" /> : <Coin value={d} />}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Big tone="plain" icon="undo" onClick={undo} disabled={!draft.length}>Undo</Big>
        <Big tone="plain" onClick={clear} disabled={!draft.length}>Clear</Big>
        {pos && <Big tone="yellow" icon="wand" onClick={auto}>Count for me</Big>}
        <Big id="till-give" tone="green" icon="check" onClick={give} disabled={!draft.length}>Give {peso(counted)}</Big>
      </div>
    </div>
  );
}
