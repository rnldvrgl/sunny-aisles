# Changelog

## M1 · Look and feel (in progress)

### Added
- **Camera pan and zoom** in the shop and in Edit mode: drag to pan, pinch or scroll to zoom. A drag never counts as a tap, and walking re-centres the camera. Limits are in `data.js` (`CAMERA`).
- **Style test page** (`/style-test.html`): the proposed soft, matte 3D chibi look in one corner of the shop. It isn't part of the game yet.

### Changed
- **The client is built with Vite.** `public/` is now `client/`, and three.js is bundled from npm instead of the jsDelivr CDN. Use `npm start` to build and serve, or `npm run dev` for hot reload with co-op proxied. The Docker image builds the client in its first stage.
- **Node 22.18+ is required.** It runs TypeScript directly, so the server and tests need no build step. CI tests on Node 22 and 24.
- **TypeScript:** `shared/` (rules, data, missions, rng), the server, the tests and the configs are now `.ts`, type-checked with `npm run typecheck` (strict mode; CI runs it too). The game state, saves and commands have one set of types in `shared/types.ts`. Data tables give their keys as types (`CatId`, `FixtureType`, …), and ids that arrive from players are checked with `isKey()` before use. The client UI is converted as it moves to React.
- A stocker carrying goods now records `{ p, n: 1 }` like every other carried box (it was `{ p }`), so all carried boxes share one type. Saves are unaffected.

- **React UI shell:** React 19 with Tailwind CSS 4 and shadcn components, mounted over the game canvas. `client/src/game/bridge.ts` publishes a snapshot of the game each frame; components select only what they show, so they re-render only when it changes, and act through `actions` (send a command, open a panel). The **top bar** (level, rating, day and clock, open / end day, customers and stars, money, stockroom, room code) is the first React component, in the pastel look with drawn icons instead of emoji. The rest of the UI moves over screen by screen.

### Fixed
- **Lola's guide:** while she highlights something, taps outside the spotlight and keyboard shortcuts are blocked, so players can't wander off mid-step. Skip guide always works.

### Notes and decisions
- The user picked Vite + React + shadcn with TypeScript everywhere over Next.js. A canvas game with its own WebSocket server doesn't need server rendering or routing, and the Docker image stays small.
- The first style test (outlined 2D sprites) was rejected; the soft 3D chibi direction replaced it. The art follows the cozy genre feel; the reference game's names, characters, art, UI and text aren't copied.

## M0 · Foundations

The game plays exactly as before. These changes are under the hood, and existing saves load.

### Added
- **Seeded random numbers** (`shared/rng.js`). The rules no longer call `Math.random()`. The generator's state is saved with the game (`s.rng`), so the same seed and commands replay the same day. Use `createGame({ seed })` for a reproducible game.
- **Sim tests** (`npm test`, plain `node --test`, no install): 20 tests covering:
  - a full day with a money ledger check
  - checkout totals, card and cash payments, and change in ₱
  - bagging mistakes
  - placement and pathing, including a randomized build check
  - saving and loading, and the migration from v5 saves
  - determinism
  - co-op conflicts: a shared till, the same shelf row, the same pallet, and a double payment
- **Browser smoke tests** (`npm run test:e2e`, Playwright, a dev dependency only): solo boot plus opening the till, and a two-player co-op join, each on a desktop and a phone profile.
- **CI** on GitHub Actions: sim tests on Node 20 and 22, then the browser tests.
- **`?debug` overlay**: fps, frame times, draw calls, triangles, textures and entity counts.
- **Docker**: a `Dockerfile` and a `docker-compose.yml` for self-hosting, plus a `/healthz` endpoint and a clean shutdown on SIGTERM.

### Changed
- **Save format v6.** `migrate()` in `shared/sim.js` upgrades old saves one version at a time; v5 → v6 adds `rng`. A save from a newer version is refused with a message instead of half-loading.
- Solo saves now use the key `sunnyAisles.save`. The old `sunnyAisles.save.v5` key is still read when there is no new save, and is kept untouched as a backup.
- The checkout belt shuffle is now unbiased (Fisher–Yates instead of `sort(() => Math.random() - 0.5)`).
- **Node 20+ is required** (it was 18). Node 18 is end-of-life, and seeding uses the global `crypto`.
- `window.__game`, a read-only handle for tests and the console, now exists on every page, not only with `?solo`.

### Notes and decisions
- A save is not a bit-exact snapshot: numbers are rounded to 3 decimals, and internal `_` fields, such as the cat's current path, are dropped. Loading the same save always replays the same way, which is what the tests check.
- The tests run with the current co-op rule: the first command wins. Any player can still send a payment command for any till; M4 adds per-till leases and ownership checks.
- Headless Chromium renders WebGL in software, so the browser tests run one at a time and the co-op guest gets its own browser.
