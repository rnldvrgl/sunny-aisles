# 🧺 Sunny Aisles

A cozy anime-style corner-shop game for the browser, with prices in Philippine pesos (₱). Play solo, or run the shop with up to 4 friends in online co-op.

## Run it

```bash
npm start          # or: node server.js   (Node 20+, no npm dependencies)
```

Open http://localhost:3000. three.js loads from the jsDelivr CDN, so the browser needs internet access.

- **Solo:** "New shop". Progress saves automatically in your browser. `http://localhost:3000/?solo` skips the title screen.
- **Co-op:** one player clicks "Create co-op room" and shares the 4-letter code. Friends enter it and click "Join".
  - Same Wi-Fi: friends open `http://<your-PC-IP>:3000`.
  - Over the internet: deploy to any Node host that supports WebSockets. It listens on `PORT`.

## How a day works

A new game starts with the **character creator**: pick your shopkeeper (skin, hairstyle, hair and eye colour, shirt, apron, and a clip, bow, cap or glasses), then name your shop. You start with an **empty shop**, ₱11,000 and only the Pantry license. Lola Pina, a friendly lola, guides you while you play: she says what to do next and a little hand points at the exact button or spot to tap. You can skip her any time.

1. **Morning prep (closed).** Work through the checklist. Finishing all four before opening pays a bonus and grows your 🔥 prep streak.
   - 💡 Flip the light switch by the door.
   - 🧹 Tidy up messes left from yesterday.
   - 🐱 Feed Mochi the shop cat.
   - 🧺 Stock every row.
2. **Order and unpack.** In the 🚚 **Wholesaler**, use the *Missing* tab and "Add what's missing", or browse by category; the stockroom has a box limit. A delivery truck pulls up outside and drops the boxes on the pallet by the door: tap it to bring them into the stockroom.
3. **Stock by hand.** Tap a shelf for a close-up and pick a row.
   - **Tap the row:** one item hops onto the shelf per tap. Hold the row (or 🧺) to keep stocking.
   - **Take back:** empties the row.
   - **Tap the price tag:** sets the price.
4. **Open the shop.** Customers fill their baskets, and sometimes spill or drop things. Regular neighbours wear name tags.
5. **Work the till** (🧾 Till / T):
   - **Scan:** tap each item on the belt and it hops straight into the bag. Scan heavy things first and fragile ones (eggs, bread, chips) last, or they get squished.
   - **Card:** tap the reader.
   - **Cash:** shoppers pay the exact amount, a round amount or the next note up; count the change from the drawer.
6. **Happy customers tip you.** Happy customers in a row build a 🔥 combo that grows the tips. Regulars earn friendship hearts, and each new heart brings a gift.
7. **Weather** changes each day: sunny days bring more shoppers, rainy days a few less.
8. **End the day.** Collect star bonuses and mail-request payouts. Rent, upkeep and wages come out.

## Growing the shop

- **🔨 Edit mode** (only while closed): drag shelves and decorations onto the grid, or move and sell them. Placement keeps paths to the tills, door and shelves clear.
  - Fixtures: wooden shelf, candy stand, wide shelf, drinks cooler, dairy fridge, produce stand, bread rack, chest freezer.
  - Decor adds *cozy* points: happier shoppers who pay a little more.
- **Build mode:** tap a shelf or decoration in the catalog (tap it again to put it back), then click the floor. On a phone, the first tap previews the spot and ✓ places it. A tag on the ghost shows the price, or why a spot is blocked. Tap anything you own to **Move** or **Sell** it, with a confirmation first. Anything placed since the shop last opened can be **Undone** for a full refund; older items sell for half. Shortcuts: Esc cancels, M moves, Delete sells.
- **Quality of life:** a stockroom counter under your money (tap to open), and double-tap the 🧺 to fill a whole row.
- **Expansions** (in Build): the shop starts small and grows sideways. Each expansion (East wing, Snack hall, Grand aisle) pushes the right wall out and adds new floor and shop windows. In Build mode, drag the floor to look along a wide shop.
- **Licenses** (Wholesaler → Licenses): Snacks, Sweets, Drinks, Dairy, Produce, Bakery and Frozen unlock new products and fixtures as you level up.
- **Level-ups** show a popup with everything you just unlocked.
- **👥 Staff & jobs:** hire helpers who walk around and automate the shop. Train each one up to ★★★ to make them faster; wages are paid daily.
  - 🧹 Janitor: cleans messes
  - 📦 Porter: carries deliveries into the stockroom
  - 🛍️ Till helper: scans with you at the till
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
  - A "Next goal" story chain of about 30 goals.
  - Three daily goals.
  - Daily star targets.
  - 💌 mail requests from neighbours: set items aside, get paid at day end.
  - 15 achievements.
- **The shop cat:** you can pet it.
- **Look and money:** chibi anime characters with cel shading, and Philippine pesos throughout. Customers pay with ₱20–₱1,000 notes, and you count change from ₱1,000 notes down to 25-sentimo coins. The balance numbers in `shared/data.js` are in units scaled by `PESO` (×50).

## Controls

| Action | Keyboard / mouse | Phone |
| --- | --- | --- |
| Move | WASD or arrow keys, or click the floor | tap the floor |
| Look around | hold the left button and drag; mouse wheel zooms | drag with one finger; pinch to zoom |
| Interact | click the object, or the green 👆 pill when you're next to something | tap the object |
| Till / Wholesaler / Missions / Notebook / Edit | T / B / M / N / G | bottom & side buttons |
| Back / pause | Esc / P | Back, ⏸ |

## Code layout

```
server.js            static file server + tiny WebSocket + co-op rooms (runs the sim at 20 Hz)
shared/data.js       layout, products, fixtures, decor, upgrades & costs: tweak balance here
shared/missions.js   next-goal chain, daily goals, achievements
shared/sim.js        all game rules (customers, tills, stockroom, placement, days, missions)
public/main.js       hosts (solo/online), views (world, shelf, till, edit), HUD & screens
public/render3d.js   three.js scene: shop, storefront, fixtures, till close-up; characters shown as sprites
public/char3d.js     procedural 3D chibi characters (sculpted head, painted anime face, hair, swinging limbs)
public/sprites.js    hand-drawn 2D art: the cat, props, truck, clouds, bag
public/art.js        drawn product packages and UI icons
docs/ONLINE_PLAN.md  plan for Google sign-in, cloud saves (Firebase) and the Play Store
BACKLOG.md           what is next
```
