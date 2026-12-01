// What the game exposes on window for tests and the console (see client/main.js).
import type { GameState } from '../shared/types.ts';

declare global {
  interface Window {
    __game: {
      host?: { state: GameState; solo?: boolean; send(cmd: { c: string; [k: string]: unknown }): void };
      world: { pan: { x: number; z: number; length(): number }; zoomMul: number };
    };
  }
}
export {};
