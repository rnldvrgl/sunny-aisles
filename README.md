# 🧺 Sunny Aisles

A cozy anime-style corner-shop game for the browser, with prices in Philippine pesos (₱). Play solo, or run the shop with up to 4 friends in online co-op.

## Run it

```bash
npm install
npm start          # builds the client into dist/, then serves it (Node 22.18+)
npm run dev        # while working: hot reload at http://localhost:5173 (co-op works there too)
```

Open http://localhost:3000. The game is bundled with Vite (three.js included), so it no longer needs the jsDelivr CDN; only the web fonts still load from Google Fonts.

- **Solo:** "New shop". Progress saves automatically in your browser. `http://localhost:3000/?solo` skips the title screen.
- **Co-op:** one player clicks "Create co-op room" and shares the 4-letter code. Friends enter it and click "Join".
  - Same Wi-Fi: friends open `http://<your-PC-IP>:3000`.
  - Over the internet: deploy to any Node host that supports WebSockets (run `npm run build`, then `node server.ts`). It listens on `PORT`.
- **Debug:** add `?debug` to the URL for an fps / draw-call overlay.

### Self-hosting with Docker

```bash
docker compose up -d                    # http://<host>:3000
SA_PORT=8080 docker compose up -d       # or pick the host port
```

- The image builds the client in a first stage, so the final container has no `node_modules`. It runs as a non-root user with a read-only filesystem, and reports health at `/healthz`.
- Co-op rooms live in memory, so restarting the container ends any open rooms. Solo saves are in each player's browser and are not affected.
- For play over the internet, put it behind a reverse proxy with HTTPS. On an `https://` page the game connects with `wss://`, and Google sign-in (planned) needs HTTPS too. The proxy must pass WebSocket upgrades on `/ws`. For nginx:

  ```nginx
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 1h;   # co-op sockets stay open for a whole session
  }
  ```

  Caddy and Nginx Proxy Manager pass WebSockets on their own; in Nginx Proxy Manager, turn on "Websockets Support".
- Players' browsers still load the web fonts from Google Fonts; everything else is served by the container.

## Tests

```bash
npm test                                   # headless sim tests (node --test runs the TypeScript directly; no install needed)
npm run typecheck                          # tsc over shared/, server, tests and configs
npm install && npx playwright install chromium
npm run test:e2e                           # browser smoke tests: solo + two-player co-op
```

The sim is seeded (`createGame({ seed })`), so the same seed and commands always replay the same game. GitHub Actions runs both suites on every push and pull request.

## How a day works

A new game starts with the **character creator**: pick your shopkeeper (skin, hairstyle, hair and eye colour, shirt, apron, and a clip, bow, cap or glasses), then name your shop. You start with an **empty shop**, ₱11,000 and only the Pantry license. Lola Pina, a friendly lola, guides you while you play: she says what to do next and a little hand points at the exact button or spot to tap. You can skip her any time.

1. **Morning prep (closed).** Work through the checklist. Finishing all four before opening pays a bonus and grows your 🔥 prep streak.
   - 💡 Flip the light switch by the door.
   - 🧹 Tidy up messes left from yesterday.
   - 🐱 Feed Mochi the shop cat.
   - 🧺 Stock every row.
2. **Order and unpack.** In the 🚚 **Wholesaler**, use the *Missing* tab and "Add what's missing", or browse by category; the stockroom has a box limit. Deliveries land on the pallet by the door: tap it to bring them into the stockroom.
3. **Stock by hand.** Tap a shelf for a close-up and pick a row.
   - **Hold 🧺:** items go on the shelf one by one, faster the longer you hold.
   - **Take back:** empties the row.
   - **Tap the price tag:** sets the price.
4. **Open the shop.** Customers fill their baskets, and sometimes spill or drop things. Regular neighbours wear name tags.
5. **Work the till** (🧾 Till / T):
   - **Scan:** tap each item on the belt.
   - **Pack the bag:** heavy at the bottom, fragile (eggs, bread, chips) on top, or things get squished.
   - **Card:** tap the reader.
   - **Cash:** count exact change from the drawer.
6. **Happy customers tip you.** Happy customers in a row build a 🔥 combo that grows the tips. Regulars earn friendship hearts, and each new heart brings a gift.
7. **End the day.** Collect star bonuses and mail-request payouts. Rent, upkeep and wages come out.

## Growing the shop

- **🔨 Edit mode** (only while closed): drag shelves and decorations onto the grid, or move and sell them. Placement keeps paths to the tills, door and shelves clear.
  - Fixtures: wooden shelf, candy stand, wide shelf, drinks cooler, dairy fridge, produce stand, bread rack, chest freezer.
  - Decor adds *cozy* points: happier shoppers who pay a little more.
- **Build mode:** tap a shelf or decoration in the catalog (tap it again to put it back), then click the floor. On a phone, the first tap previews the spot and ✓ places it. A tag on the ghost shows the price, or why a spot is blocked. Tap anything you own to **Move** or **Sell** it, with a confirmation first. Anything placed since the shop last opened can be **Undone** for a full refund; older items sell for half. Shortcuts: Esc cancels, M moves, Delete sells.
- **Quality of life:** a stockroom counter under your money (tap to open), and double-tap the 🧺 to fill a whole row.
- **Expansions** (in Build): the right side of the shop starts taped off. Buy the East corner and then the Back wall for more floor space.
- **Licenses** (Wholesaler → Licenses): Snacks, Sweets, Drinks, Dairy, Produce, Bakery and Frozen unlock new products and fixtures as you level up.
- **Level-ups** show a popup with everything you just unlocked.
- **👥 Staff & jobs:** hire helpers who walk around and automate the shop. Train each one up to ★★★ to make them faster; wages are paid daily.
  - 🧹 Janitor: cleans messes
  - 📦 Porter: carries deliveries into the stockroom
  - 🛍️ Bagger: bags at your till
  - ☀️ Morning helper: lights and cat food
  - 🧺 Stocker: refills shelves
  - 📋 Buyer: re-orders stock
  - 🧑‍💼 Cashier: runs a till alone
- **Upgrades:**
  - Express delivery
  - Bigger stockroom
  - Scanner gun (scan the whole belt at once)
  - Smart POS (shows and counts change)
  - Second till
  - Hired cashier
  - Stocker
- **Missions:**
  - A "Next goal" story chain of 50 goals.
  - Three daily goals.
  - Daily star targets.
  - 💌 mail requests from neighbours: set items aside, get paid at day end.
  - 22 achievements.
- **The shop cat:** you can pet it.
- **Look and money:** chibi anime characters with cel shading, and Philippine pesos throughout. Customers pay with ₱20–₱1,000 notes, and you count change from ₱1,000 notes down to 25-sentimo coins. The balance numbers in `shared/data.ts` are in units scaled by `PESO` (×50).

## Controls

| Action | Keyboard / mouse | Phone |
| --- | --- | --- |
| Move | click the floor (no keyboard movement) | tap the floor |
| Interact | click the object, or the green 👆 pill when you're next to something | tap the object |
| Till / Wholesaler / Missions / Notebook / Edit | T / B / M / N / G | bottom & side buttons |
| Back / pause | Esc / P | Back, ⏸ |

## Code layout

```
server.ts            serves the built client (dist/) + tiny WebSocket + co-op rooms (runs the sim at 20 Hz)
vite.config.ts       builds client/ into dist/; dev server with hot reload and a /ws proxy
shared/data.ts       layout, products, fixtures, decor, upgrades & costs: tweak balance here
shared/missions.ts   next-goal chain, daily goals, achievements
shared/sim.ts        all game rules (customers, tills, stockroom, placement, days, missions)
shared/types.ts      the game state, saves and commands, typed
client/src/          the React UI (Tailwind + shadcn): game/bridge.ts connects it to the game loop
client/src/hud/      the shop HUD, moving over from main.js one piece at a time (TopBar so far)
client/main.js       hosts (solo/online), views (world, shelf, till, edit), the rest of the HUD & screens
client/render3d.js   three.js scene: shop, storefront, fixtures, till close-up; characters shown as sprites
client/sprites.js    hand-drawn 2D anime sprites (characters, cat, plants, trees) drawn on canvas
client/art.js        drawn product packages and UI icons
docs/ONLINE_PLAN.md  plan for Google sign-in, cloud saves (Firebase) and the Play Store
BACKLOG.md           what is next
```
