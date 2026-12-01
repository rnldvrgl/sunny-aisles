# Changelog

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
