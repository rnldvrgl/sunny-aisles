# Changelog

## M1 · Look and feel (in progress)

### Added
- **Game feel, step 1:**
  - **Glow on tappable things.** On desktop, whatever is under your pointer gets a warm outline on the floor and swells a little; on phones, the thing you tap flashes.
  - **Rewards you can see.** Coins fly into your money for goals and the prep bonus; achievements and level-ups burst into confetti; when a regular becomes a closer friend, hearts and confetti pop over them, and a little 💛 floats up on every happy visit.
  - **Vibration** on phones for taps, perfect change and rewards (switch it off in the pause menu). Confetti is skipped for players who ask their system for reduced motion.
- **Phone performance (#17).**
  - **Graphics setting** in the pause menu: Auto, High or Low. High is 2× pixels with soft 2048 shadows; medium is 1.5× with 1024 shadows; Low is 1× pixels. Auto starts on High and steps down a level after about 4 seconds of frames slower than 30 fps. It ignores the first 5 seconds and returning from a hidden tab.
  - Antialiasing is now off on high-density screens (dpr ≥ 2), where it costs a lot and shows little.
  - **Fixed a slow GPU memory leak:** every distinct floating text, box count and heart tag kept a texture forever. Labels now live in a 160-entry cache that frees the oldest.
  - Measured on an emulated Pixel 7 with 4× CPU slowdown and software WebGL: Low draws about 2.2× faster than High (13.6 vs 6.1 fps). Real phone GPUs are much faster than this test setup.
- **Phone orders (#29).** From level 2, while the shop is open, a neighbour sometimes calls with a short list (2–3 items from your shelves). A green chip rings on screen with their name and the time left (about 3 in-game hours). Tap it to open the crate: **+ Pack** takes each item off the shelves, then **Send with courier**. You're paid 1.4× shelf price for what's packed, with +15% and a friendship point for a complete crate. A part-filled crate still pays for what's in it. An order nobody packs lapses with a gentle note and no penalty. Balance is in `PHONE` in shared/data.ts.
- **Today note (#28).** Each morning a note opens (and a **Today** button sits by Goals and Mail):
  - **The rush hours**, with the crowd that comes and what they buy: commuters for coffee and bread, office workers for rice and soup at lunch, the school bus for snacks, sweets and drinks. Each item has a ✓ if it's on your shelves. Shoppers in a rush now favour those items.
  - **Regulars dropping by:** two (three on market day), each with a time and a short list. They really come at that time wanting exactly that, so stocking up for them pays off. Saves from before this get a plan when loaded.
- **Shop layout, step 4: plan view.** In Build mode, **Plan view** turns the camera straight down over the whole shop, and a warm overlay shows where shoppers walked today (it starts fresh each morning). Busy paths and the corners nobody visits are easy to spot when you rearrange. The reason a spot is blocked was already shown on the item you're placing.
- **The shape of a day, step 3:**
  - **Rush hours:** a morning rush (about 8:45), a lunch rush (12:00) and an after-school rush (about 3:30), each announced when it starts. Between them the shop is calm. Over a whole day it's about as busy as before; the crowds just come in waves now. The clock pill shows the rush by name, and a timeline under it marks the rushes and where the day is.
  - **Market day** every 7th day: about 30% more shoppers, more regulars, and bigger baskets. It's announced in the morning and shown in the clock pill.
  - **Weather changes what people want:** rain puts soup, coffee, crackers, bread and dumplings on more shopping lists; sunny days bring cold drinks and ice cream; cloudy days bring cookies and popcorn (only things your shop has on its shelves).
- **Customers and characters, step 2:**
  - **Mood meter:** a small bar with a face over each shopper (cross to delighted), so you can see who needs help before they leave unhappy.
  - **Regulars say hello** by your name when they come in.
  - **Rainy days:** most shoppers come in wearing raincoats.
  - **Mochi visits shoppers.** When the shop is open and she's been fed, she sometimes wanders over to someone browsing or queueing; they brighten up (once each).
  - **Staff chatter:** every so often a helper says a line that fits their trait ("♪ strum strum ♪", "Adobo for lunch, anyone?").
- **Staff skills.** Every helper now has a name, a little trait and three skills from 1 to 5: **Speed**, **Focus** and **Charm**. Tap **+** in the Staff panel to train a skill. Training costs 40% of the hire price × the current level, and each level above 1 adds 15% to that helper's daily wage. The panel shows what each skill does in each job:
  - Speed: every job works faster.
  - Janitor: Focus scrubs harder (fewer swipes per mess); Charm cheers up shoppers they pass.
  - Porter: Focus carries one more box per trip per level; Charm cheers up shoppers.
  - Till helper: Focus scans heavy things first more often (more perfect bags); Charm leaves shoppers at your till happier.
  - Morning helper: Focus wipes up one mess each morning per level above 1; Charm makes the shop cozier (Mochi adores them).
  - Stocker: Focus tops rows up before they run low; Charm cheers up shoppers.
  - Buyer: Focus keeps more boxes in reserve; Charm haggles 3% off per level above 1.
  - Cashiers: Focus sometimes sells one more item (a treat from the counter); Charm leaves customers happier, so they tip more. Hired cashiers share one name and one set of skills.
- **Save v7:** a helper's old training level (★1–3) becomes their Speed; everyone gets a name. The story goal "Train a worker to ★3" is now "Train a helper skill to level 3".

### Changed
- **Walking reads as 2.5D.** Seen from our camera above the shop, the flat side-profile drawings looked like cut-outs, so the shopkeeper now shows her ¾ drawings (face toward the camera) when walking left or right. She also takes real steps: the drawing is split at the hips and each leg lifts and swings in turn while the body bobs, instead of the whole drawing gliding. (Staff and customers have only one painted drawing each, so they still hop; they'll get the same walk once they have more drawings.)
- **No character creator.** Starting a shop asks only: girl or boy, your name, and the shop's name. The girl is the 3D-rendered shopkeeper; the boy uses the painted art until 3D renders of him exist. Skin, hair, outfit and the pause menu's painted/3D character switch are gone; older saved looks keep just girl or boy.
- **The client is built with Vite.** `public/` is now `client/` (the painted sheets live in `client/public/art/`), and three.js is bundled from npm instead of the jsDelivr CDN. Use `npm start` to build and serve, or `npm run dev` for hot reload with co-op proxied. The Docker image builds the client in its first stage.
- **Node 22.18+ is required.** It runs TypeScript directly, so the server and tests need no build step. CI tests on Node 22 and 24.
- **TypeScript:** `shared/` (rules, data, missions, rng), the server, the tests and the configs are now `.ts`, type-checked with `npm run typecheck` (strict mode; CI runs it too). The game state, saves and commands have one set of types in `shared/types.ts`, including the weather, closing-time jobs, baskets and turnable shelves from #27. Data tables give their keys as types (`CatId`, `FixtureType`, …), and ids that arrive from players are checked with `isKey()` before use. The client is converted as it moves to React.

### Fixed
- **Lola's guide:** while she highlights something, taps outside the spotlight and keyboard shortcuts are blocked, so players can't wander off mid-step. Skip guide always works. The change-giving step highlights the drawer without blocking, since it spans the till panel and the drawer.
- **Long lines at the till:** customers past the marked queue spots used to pile onto the last spot. The line now continues over the nearest free floor (never onto the other till's spots), and people in line face the customer ahead.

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
