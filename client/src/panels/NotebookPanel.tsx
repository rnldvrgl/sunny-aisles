// The notebook: prices (with how many shoppers will still buy), neighbours (hearts), shop stats, how to play.
// The tab buttons sit in the modal frame (index.html); the game publishes which one is open.
import { PRODUCTS, NEIGHBORS, CATS, MAX_HEARTS, HEART_XP, RENT, FIXTURE_UPKEEP, CAT_NAME } from '../../../shared/data.ts';
import { available, buyChance, dailyWages, round2 } from '../../../shared/sim.ts';
import { cozy, hearts } from '../../../shared/missions.ts';
import { useGame, actions } from '@/game/bridge';
import { money, priceVerdict } from '@/game/format';
import { ProductImg, Text, Hearts } from '@/components/art';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

function Prices() {
  const rows = useGame(({ state: s }) => {
    if (!s) return [];
    const shown = new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)));
    return PRODUCTS.filter(p => available(s, p))
      .sort((a, b) => Number(shown.has(b.id)) - Number(shown.has(a.id)))
      .map(p => ({ id: p.id, name: p.name, c: p.c, usual: p.price, price: s.prices[p.id], shown: shown.has(p.id), chance: buyChance(s, p), verdict: priceVerdict(s, p) }));
  });
  const set = (p: string, v: number) => { actions.send({ c: 'price', p, v: round2(v) }); actions.sound('click'); };
  return (
    <>
      <div className="rows">
        {rows.map(p => (
          <div key={p.id} className="row">
            <div className="icon"><ProductImg id={p.id} /></div>
            <div className="grow"><b>{p.name}</b>{p.shown ? null : <span className="meta"> (not on a shelf)</span>}
              <div className="meta">Cost {money(p.c)} · usual {money(p.usual)} · profit {money(p.price - p.c)} each</div></div>
            <span className={cn('t', p.verdict[0])}>{p.verdict[1]} · {Math.round(p.chance * 100)}%</span>
            <button className="small-btn min-h-11 min-w-11" data-a="price" data-p={p.id} data-d="-1" onClick={() => set(p.id, p.price - 1)}>−</button>
            <span className="min-w-16 text-center text-[length:var(--fs-md)] font-bold">{money(p.price)}</span>
            <button className="small-btn min-h-11 min-w-11" data-a="price" data-p={p.id} data-d="1" onClick={() => set(p.id, p.price + 1)}>+</button>
            <button className="small-btn min-h-11 min-w-11" data-a="reset" data-p={p.id} title="Back to the usual price" onClick={() => set(p.id, p.usual)}>↺</button>
          </div>
        ))}
      </div>
      <p className="hint">The % is roughly how many customers will still buy at that price. A higher rating and a cozier shop let you charge more.</p>
    </>
  );
}

function Friends() {
  const list = useGame(({ state: s }) => !s ? [] : NEIGHBORS.map(n => {
    const met = s.friends[n.name] != null, h = hearts(s, n.name), xp = (s.friends[n.name] || 0) % HEART_XP;
    return { name: n.name, met, h, toNext: HEART_XP - xp, fav: CATS[n.fav] };
  }));
  return (
    <>
      <div className="rows">
        {list.map(n => (
          <div key={n.name} className={cn('row', !n.met && 'future')}>
            <div className="icon"><Text>{n.met ? '🧑' : '❔'}</Text></div>
            <div className="grow"><b>{n.met ? n.name : '???'}</b>
              <div className="meta"><Text>{`Loves ${n.fav.icon} ${n.fav.name.toLowerCase()}`}</Text>
                {n.met && n.h < MAX_HEARTS ? ` · next ♥ in ${n.toNext} happy visit${n.toNext > 1 ? 's' : ''}` : ''}</div></div>
            <Hearts n={n.h} of={MAX_HEARTS} className="text-lg" />
          </div>
        ))}
      </div>
      <p className="hint">Regulars wear name tags. Make them happy at the till to earn hearts. Every new heart comes with a gift!</p>
    </>
  );
}

function Stats() {
  const v = useGame(({ state: s }) => !s ? null : {
    rep: s.rep, cozy: cozy(s), st: { ...s.stats }, life: { ...s.life }, record: s.record,
    costs: RENT + FIXTURE_UPKEEP * s.fixtures.length + dailyWages(s),
  });
  if (!v) return null;
  const line = (k: string, val: ReactNode, cls = '') => [<span key={k + 'k'}>{k}</span>, <span key={k + 'v'} className={cn('text-right font-bold', cls)}>{val}</span>];
  return (
    <div className="mt-2 mb-[18px] grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-left text-[length:var(--fs-md)]">
      {line('Rating', <Text>{`⭐ ${v.rep.toFixed(1)}`}</Text>)}
      {line('Cozy points', <Text>{`🛋️ ${v.cozy}`}</Text>)}
      {line('Today: customers / items', `${v.st.served} / ${v.st.sold}`)}
      {line('Today: sales', money(v.st.revenue), 'pos')}
      {line('Today: perfect change', v.st.exact)}
      {line('Best day (customers)', v.record)}
      {line('All time: customers', v.life.served)}
      {line('All time: sales', money(v.life.revenue), 'pos')}
      {line('Days run', v.life.days)}
      {line('Daily costs', money(v.costs), 'neg')}
    </div>
  );
}

const Li = ({ children }: { children: ReactNode }) => <li className="mb-1.5">{children}</li>;
function Help() {
  return (
    <>
      <p>Your shop starts completely empty. Follow the <b>Next goal</b> card (top left): the glowing button shows where to go.</p>
      <ol className="list-decimal pl-5 leading-[1.55]">
        <Li><b>Build:</b> <Text>🔨</Text> <b>Edit</b> → drag a Wooden shelf onto the floor.</Li>
        <Li><b>Order:</b> <Text>🚚</Text> <b>Wholesaler</b> → pick boxes → Order. They arrive on the pallet by the door: tap it to bring them in.</Li>
        <Li><b>Stock by hand:</b> tap the shelf, pick a row and <b>hold <Text>🧺</Text></b>. Items go up one by one. Tap a price tag to set prices.</Li>
        <Li><b>Morning prep:</b> turn on the <Text>💡</Text> lights, tidy up messes, feed {CAT_NAME} <Text>🐱</Text> and stock every row. Finish the checklist before opening for a bonus and a <Text>🔥</Text> streak.</Li>
        <Li><b>Till:</b> tap items to scan them straight into the bag: heavy first, fragile last. Tap the customer’s card to swipe it, or tap their cash to put it in the register and count the change from the drawer.</Li>
        <Li><b>Happy customers</b> tip you, build a <Text>🔥</Text> combo, and regulars become friends who bring gifts.</Li>
        <Li><b>Grow:</b> level up to unlock licenses (Snacks, Sweets, Drinks, Dairy…), new fixtures, decor, upgrades and shop expansions.</Li>
      </ol>
      <p className="hint">Click or tap anything to use it, drag to look around · Keys: WASD / arrows pan, + / - zoom, C back to the door · T till · B wholesaler · M missions · N notebook · G edit · Esc back.</p>
    </>
  );
}

export function NotebookPanel() {
  const tab = useGame(s => s.tab);
  return tab === 'prices' ? <Prices /> : tab === 'friends' ? <Friends /> : tab === 'stats' ? <Stats /> : <Help />;
}
