// The bridge between the game loop (client/main.js: hosts, three.js view) and the React UI.
// The game publishes a snapshot every frame; components subscribe to just the values they show
// (useGame with a selector), so React only re-renders when one of those values changes.
// Components act through `actions`, which the game binds once at start-up.
import { useRef, useSyncExternalStore } from 'react';
import type { GameState, Command } from '../../../shared/types.ts';

export type View = 'title' | 'creator' | 'world' | 'shelf' | 'till' | 'edit';
export interface GameSnapshot {
  state: GameState | null;
  view: View;
  room: string | null;      // co-op room code, or null in solo
  hints: boolean;           // show "how to" hints on the goal card (guide skipped or finished)
  missing: number;          // products customers asked for today that you don't stock
  till: number;             // which till the till view shows
}
export type ModalName = 'whole' | 'missions' | 'mail' | 'notebook' | 'stockroom' | 'pause' | 'staff';
export type ChecklistKey = 'lights' | 'clean' | 'cat' | 'stock';
export interface GameActions {
  send(cmd: Command): void;
  openModal(name: ModalName): void;
  openTill(): void;            // the till that needs you most
  openEdit(): void;            // Build mode
  unloadDoor(): void;          // walk to the pallet and bring the boxes in
  checklist(k: ChecklistKey): void;   // walk to the job and do it
  closeView(): void;           // back to the shop floor
  sound(name: 'coin' | 'click' | 'cash'): void;
}

let snap: GameSnapshot = { state: null, view: 'title', room: null, hints: false, missing: 0, till: 0 };
const listeners = new Set<() => void>();

export function publishGame(next: Partial<GameSnapshot>): void {
  snap = { ...snap, ...next };
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const noop = () => {};
export const actions: GameActions = { send: noop, openModal: noop, openTill: noop, openEdit: noop, unloadDoor: noop, checklist: noop, closeView: noop, sound: noop };
export function bindActions(a: Partial<GameActions>): void { Object.assign(actions, a); }

// Shallow equality for flat objects and arrays of primitives.
export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

// Subscribe to a derived value. Re-renders only when the selected value changes (shallowly).
export function useGame<T>(select: (s: GameSnapshot) => T, eq: (a: T, b: T) => boolean = shallowEqual): T {
  const last = useRef<{ v: T } | null>(null);
  const get = () => {
    const v = select(snap);
    if (last.current && eq(last.current.v, v)) return last.current.v;
    last.current = { v };
    return v;
  };
  return useSyncExternalStore(subscribe, get, get);
}
