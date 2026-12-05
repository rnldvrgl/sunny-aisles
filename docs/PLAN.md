# Plan: Sunny Aisles plays and looks like Fresh Today (matte toon 3D, fixed tilted camera, no walking keeper, floors as rooms)

Revised 2026-12-04 with the user. Guide: the user's reference screenshots of *Fresh Today: Cozy Supermarket*
(shop seen from the front, the till close-up with belt and change drawer, the staff panel) and the fan wiki
<https://www.freshtodaycozysupermarket.wiki/> plus its App Store listing. We borrow how it **plays**, never
its name, characters, art or text. Visual rules: `docs/DESIGN_RULES.md`. Art still needed: `docs/ART_REQUESTS.md`.

**Revised 2026-12-04 (latest):** painted sprites in the tilted view still looked like paper cutouts, so the shop
becomes **real 3D, matte toon** (like Fresh Today itself): chibi 3D characters and 3D fixtures with soft cel
shading and a warm brown outline, never shiny. The fixed tilted camera stays. And the codebase moves to
**TanStack Start** (Vite-based React framework), with performance and scalability first.

Earlier the same day: the flat side-on view looked "plain 2D". The shop is now drawn the way Fresh Today
frames it: **2.5D painted**, a fixed camera raised in front of the shop and tilted down, a deep floor in
perspective with rows going back. The art stays painted 2D sprites (chibi, `#5A3D2E` outline). What changes:

| Was (last plan) | Now |
|---|---|
| Flat side-on strip, no tilt (a thin floor) | **Fixed tilted camera** over a deep floor in perspective, far rows smaller |
| Painted 2D sprites (look like paper in a tilted view) | **Matte toon 3D:** chibi 3D characters, 3D fixtures, soft cel shading, brown outline, no shine |
| Vite + React panels + a big plain-JS `main.js` | **TanStack Start** app: routes, React UI throughout, the game canvas client-only |
| You walk a shopkeeper to everything | **No walking keeper.** You tap a thing and use it straight away |
| Shelves only along the back wall and a low front row | **Rows of shelves across the shop's depth** (back wall, island rows, a low front row) |
| One building, floors stacked with stairs you see | **Each floor is its own room.** Floor tabs switch the view |
| Our own day routine | **The Fresh Today day:** shutters up, rush hours, evening tidy-up, no timers that rush you |

Everything else carries over: the sim (`shared/sim.ts`, `shared/data.ts`: still the only rules), co-op, the
React HUD and panels, saves, tests and CI, and the painted sprites. The game stays playable after every step.

## Where we are (2026-12-05)

- **Done:** steps 0 to 4, and step 5a/5b (`db23d3c`): toon 3D fixtures, till counter, props, product packs,
  chibi people and Mochi in `client/toon3d.js`, drawn by `client/render2d.js` (now the perspective 3D
  renderer). Draw calls in a crowded test shop: ~2,000 → ~460. 64 rules tests and 14 browser tests pass.
- **Next:** finish 5c (finer chibi faces and hair, staff props, rugs and lighting, a frame-rate check on a
  real phone, fewer draw calls for labels and shadows), then step 6 (TanStack Start).
- **To check on a real device:** a pale-blue box seen in Build mode screenshots (headless browser only?).
- **Run it:** `npm install`, `npm run dev`; tests `npm test`, `npm run typecheck`, `npm run test:e2e`;
  a production check is `npm run build` then `PORT=5199 node server.ts`.

## How it plays

**Camera (2.5D, like the reference screenshots).** You look into the shop from where the front wall would be,
from above head height, tilted down about 35°.
- **Perspective:** the floor is a deep area with real depth. Rows further back sit higher on the screen and are drawn smaller; the back wall is furthest away.
- **Matte toon 3D:** fixtures, characters, products and props are 3D models with soft two- or three-step cel shading, a warm brown (`#5A3D2E`) outline, pastel colours and no specular shine. The painted art lives on as textures (product packs, signs, faces, money, UI).
- **One floor in view at a time** (see Floors); the walls on either side and the back wall frame it like a room.
- Drag pans along the shop (and a little in depth), pinch or the mouse wheel zooms in and out, and tapping an empty bit of floor slides the camera there.
- On a PC, WASD or the arrow keys pan, `+` and `-` zoom, and the other shortcuts stay (T till, B wholesaler, G build, …).
- The camera never turns.

**You (no walking).**
- Tap a shelf: its close-up opens. Hold a row to stock it pack by pack, as now.
- Tap the till: the till close-up opens (belt, scan, bag, card or cash, count the change). Your shopkeeper is drawn there, behind the counter.
- Tap the boxes at the door: they go into the stockroom.
- Tap the stockroom door, the light switch, the cat, a mess or the shutters to use them.
- **Co-op:** you see your friends as a name tag on whatever they are using (a till, a shelf). The tag means "busy here", so two people can't take the same till.
- Staff and customers still walk about on their own.

**Shop shape** (one floor, from above; on screen the back wall is far and small, the front row near and big):
```
 back wall  │ [tall shelf][fridge][tall shelf]   stockroom ▯  light ●      │  row 1: tall fixtures, face you
 lane       │   customers walk and shop here                               │
 island row │      [gondola]  [gondola]  [freezer]   [gondola]             │  row 4: shorter shelves, face you
 lane       │   customers walk and shop here                               │
 front row  │ [till][till]  [produce][candy]  baskets  🐱                   │  row 7: low displays and the tills
            └──────── door ──────────────────────────────── stairs/lift ──┘
```
- **Every fixture faces you.** Customers shop from the lane in front of it.
- **Island rows hold shorter fixtures** (gondolas, freezers, tables), so the back wall stays visible over them from the tilted camera.
- **The shop grows sideways** with extensions, as now.
- In the rules a floor is a grid about 9 rows deep (was 6). An old save moves to the new layout and gets refunds, as v8 did.

**Floors.** Floors are bought upgrades, in Fresh Today's order:
1. Supermarket
2. Toy Store
3. Home & Kitchen
4. Café & Bakery

How floors work:
- Tabs on the HUD switch which floor you see, one floor at a time.
- Customers go between floors by the stairs or lift at the end of the floor. They vanish there and come out on the next floor.
- **Each floor sells its own categories,** and no category is sold on two floors:
  - Supermarket: pantry, snacks, drinks, cold drinks, sweets, breakfast, dairy, ready meals, sauces, canned goods, fruit, vegetables, frozen, deli, sushi.
  - Toy Store: toys.
  - Home & Kitchen: cleaning, personal care.
  - Café & Bakery: bakery, with café items to come.
  The list is in `art-src/items.csv`.
- **Tills:**
  - You buy and place tills yourself in Build mode, like any fixture: up to **4 in the whole shop**.
  - Put them all on one floor or spread them over floors as you like.
  - Customers pay at a till on the floor they're on, or go to the nearest floor that has one.
- A badge on a tab shows a queue or an empty shelf on that floor.

**The day.**
- **Morning:** the shutters are down. Tap them to open the shop, after the small morning jobs (lights on, feed the cat, set out the baskets). The morning helper can do these.
- **Open:** customers come in, there are rush hours, phone orders, thieves and messes.
- **No timers that rush you:** the clock only runs while the shop is open, and a day resumes where you left it.
- **Evening tidy-up:** fold the used boxes, sort the cash drawer, put the baskets on the rack, sweep up. Each is a little tap game with a tip; three of these exist already.
- **End of day:** the summary.

**Stockroom.**
- The stockroom becomes a cellar with storage bays.
- You can set reorder rules: which products to reorder, and how many boxes.
- You can send a whole shelf to the stockroom in one tap.

**Staff.**
- Speed, focus and charm, as now.
- The roles: cashier per till, stockers (up to 9), janitor, security guard, morning helper, buyer.

## Steps

Each step is its own small commits on `dev`, with tests, and leaves the game playable.

| Step | What | Done when |
|---|---|---|
| **0. Docs** | This plan; the design rules and art list updated | ✔ 2026-12-04 |
| **1. Floors in the rules** | Floor index on everything, stairs, `buyFloor` (from the last plan) | ✔ 2026-12-03 |
| **2. 2D renderer** | `client/render2d.js` (step 5 turns it 2.5D): orthographic camera, painted building, sprite fixtures and characters, shelf, till and Build close-ups (from the last plan) | ✔ 2026-12-04 (steady facing: `65dad01`) |
| **3. No walking keeper** | Tapping a thing uses it straight away (no `walkThen`, no action hint). Your shopkeeper is hidden in the shop and drawn behind the till and in the shelf close-up. Tapping empty floor slides the camera there. In co-op, a friend's name tag sits on what they're using, and a busy till or shelf can't be taken. The rules drop "where you stand"; the player keeps only the floor they're looking at. | ✔ 2026-12-04 (`test/coop.test.ts`: one player per shelf, tapping from anywhere) |
| **4. Shelf rows across the depth** | A floor about 9 rows deep: back wall (tall), lane, island row (shorter), lane, front row (low displays and tills). A `zone` per fixture says which rows it fits. Save v9 lays out old shops again. The renderer draws the rows back to front, and customers shop from the lane in front. | ✔ 2026-12-04 (9 rows deep; `fits` per fixture; the display table is the first island display; save v9; `test/placement.test.ts`) |
| **5. Matte toon 3D shop** | On the fixed tilted camera (first pass done: `ac3c3ee`): **5a** fixtures, tills, decor, walls and floor as toon 3D models (reusing the toon materials, ink outline and fixture models from `render3d.js`), products as little 3D packs with their painted art on the front; **5b** chibi 3D characters built in code (big head, small body, painted face, the creator's skin, hair, clothes and apron), with walk, idle, carry, browse and pay animations, for you, customers and staff, plus Mochi; **5c** close-ups (shelf, till), Build ghost and lights in 3D; a performance pass (shared geometry and materials, instancing for products). | the shop, a busy day, the till, a shelf and Build mode look like matte toon 3D on phone and PC at 60 fps on a mid phone; browser tests pass. **In progress:** 5a and 5b in (`client/toon3d.js`: toon fixtures, counter, props, packs, chibi people, Mochi); models baked per material with vertex colours and packs instanced (a crowded test shop went from ~2,000 to ~460 draw calls); next: finer chibi faces and hair, staff props, rugs and lighting polish, a phone frame-rate check on a real device |
| **6. TanStack Start** | Move the app to TanStack Start (Vite-based): routes for the title / new-shop flow and `/play` (the game canvas, client-only); the sim and its tests unchanged in `shared/`; the HUD, views and panels as React components in steps, replacing `main.js`'s DOM code; the co-op WebSocket server kept on Node next to it; Docker build updated. | every screen works as before; `main.js` gone; typecheck, rules and browser tests pass; the Docker image runs |
| **7. Floors as rooms** | Floor tabs in the HUD, one floor in view, and the stairs/lift as a doorway at the end of each floor. Floors are Supermarket → Toy Store → Home & Kitchen → Café & Bakery in `FLOORS`, each with its own categories. Tills become fixtures you buy and place in Build mode, on any floor, up to 4 in total (`MAX_TILLS` in data); old saves keep the tills they had. Customers pay on their floor, or at the nearest floor with a till. | a day with two floors open plays cleanly in the soak test |
| **8. The Fresh Today day** | Shutters in the morning (tap to open) plus the morning jobs. Evening tidy-up: add "fold the boxes"; tidy the baskets onto a rack. The clock pauses outside opening hours, and a day resumes after reload. | a whole day from shutters to summary works by tapping only |
| **9. Stockroom cellar** | Storage bays, reorder settings per product (on/off, box count), and "send this shelf to the stockroom" | buyer and reorder tests pass |
| **10. Growing sideways** | Extensions in the 2.5D view; the street and neighbouring buildings widen with the shop | buying an extension widens every floor |
| **11. Content** | The item list (`art-src/items.csv`) into `data.ts`, spread over the four floors; toy fixtures; stand-in packet art | content tests pass; every item sells |
| **12. Guard and thief** | A security guard role and a sneaky shopper who tries to walk out without paying; the guard (or a quick tap from you) stops them | a soak with thieves on keeps the books straight |
| **13. Clean-up** | Delete what the new renderer replaced (the old `render3d.js` once its models have moved, the billboard shader, view turning, the painted-board code) and the walking code; README and CHANGELOG | no dead renderer or walking code left |

Later, once the above is solid: café tables where customers sit, vending machines, VIP customers and reviews, a calendar.

## Decisions taken

- **Matte toon 3D** under a fixed perspective camera raised in front of the shop and tilted down (like Fresh Today), a deep floor. Soft cel shading, brown outline, no shine. The camera pans and zooms but never turns.
- **TanStack Start** for the app (Vite-based React framework); the game canvas is client-only; the co-op WebSocket server stays on Node.
- **No walking player character.** Taps act directly; the shopkeeper appears at the till and in close-ups.
- Shelves in rows across the depth; everything faces the camera.
- Floors are separate rooms, switched by tabs. Order: Supermarket, Toy Store, Home & Kitchen, Café & Bakery.
- Each floor sells its own categories. The bakery is on the Café & Bakery floor.
- Tills are bought and placed by the player, up to 4 in total, on any floor or floors.
- Painted art (packs, faces, signs, UI) keeps the `#5A3D2E` outline. Right-click never opens the browser menu.

## Open questions

- Is the pale-blue box in Build mode real, or only in headless screenshots? (check on a real device)
- Frame rate on a mid phone after step 5 (not measurable in the headless browser).

## Superseded

- **Painted boards in the tilted view** (step 5 first pass): they read as paper cutouts; replaced by matte toon 3D.
- **Flat side-on view** (orthographic, no tilt, thin floor strip; steps 2–4): replaced by the 2.5D view in step 5. The rules, the sprites and the renderer's parts carry over.
- **2026-12-03 plan** (walking keeper, back-wall-only shelves, stacked floors with visible stairs): replaced by the above. Its renderer, sprites and floor rules are kept.
- **Older 2.5D billboard work:** replaced by the 2026-12-03 plan.
