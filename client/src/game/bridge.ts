// The bridge between the game loop (client/main.js: hosts, three.js view) and the React UI.
// The game publishes a snapshot every frame. The rules mutate the state in place, so components pick
// the values they show with a selector (useGame), and React re-renders only when that value changes.
// Components act through `actions`, which the game binds once at start-up.
import { useRef, useSyncExternalStore } from 'react';
import type { GameState, Command } from '../../../shared/types.ts';

export interface GameSnapshot {
  state: GameState | null;
  view: string;      // world | shelf | till | edit | title | creator
  modal: string;     // the open panel ('' when none)
  tab: string;       // the open tab in a tabbed panel (notebook, missions)
}
export interface GameActions {
  send(cmd: Command): void;
  openModal(name: string): void;
  closeModals(): void;
  sound(name: 'click' | 'coin' | 'cash'): void;
  orderItem(p: string): void;   // put one in the wholesaler cart and open it
  unloadDoor(): void;           // walk to the pallet by the door and bring the boxes in
}

let snap: GameSnapshot = { state: null, view: 'title', modal: '', tab: '' };
const listeners = new Set<() => void>();

export function publishGame(next: Partial<GameSnapshot>): void {
  snap = { ...snap, ...next };
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const noop = () => {};
export const actions: GameActions = { send: noop, openModal: noop, closeModals: noop, sound: noop, orderItem: noop, unloadDoor: noop };
export function bindActions(a: Partial<GameActions>): void { Object.assign(actions, a); }

// Selected values are plain data (numbers, strings, small arrays/objects), so comparing their JSON is
// simple and cheap enough at one comparison per component per frame.
const sameJSON = (a: unknown, b: unknown) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);

// Subscribe to a value derived from the game. Re-renders only when that value changes.
export function useGame<T>(select: (s: GameSnapshot) => T, eq: (a: T, b: T) => boolean = sameJSON): T {
  const last = useRef<{ v: T } | null>(null);
  const get = () => {
    const v = select(snap);
    if (last.current && eq(last.current.v, v)) return last.current.v;
    last.current = { v };
    return v;
  };
  return useSyncExternalStore(subscribe, get, get);
}
