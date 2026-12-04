# Plan: Sunny Aisles plays and looks like Fresh Today (2.5D painted, no walking keeper, floors you switch between)

Revised 2026-12-04 with the user. Guide: the user's reference screenshots of *Fresh Today: Cozy Supermarket*
(shop seen from the front, the till close-up with belt and change drawer, the staff panel) and the fan wiki
<https://www.freshtodaycozysupermarket.wiki/> plus its App Store listing. We borrow how it **plays**, never
its name, characters, art or text. Visual rules: `docs/DESIGN_RULES.md`. Art still needed: `docs/ART_REQUESTS.md`.

Revised again 2026-12-04: the flat side-on view looked "plain 2D". The shop is now drawn the way Fresh Today
frames it: **2.5D painted**, a fixed camera raised in front of the shop and tilted down, a deep floor in
perspective with rows going back. The art stays painted 2D sprites (chibi, `#5A3D2E` outline). What changes:

| Was (last plan) | Now |
|---|---|
| Flat side-on strip, no tilt (a thin floor) | **2.5D view:** fixed tilted camera, a deep floor in perspective, far rows smaller |
| You walk a shopkeeper to everything | **No walking keeper.** You tap a thing and use it straight away |
| Shelves only along the back wall and a low front row | **Rows of shelves across the shop's depth** (back wall, island rows, a low front row) |
| One building, floors stacked with stairs you see | **Each floor is its own room.** Floor tabs switch the view |
| Our own day routine | **The Fresh Today day:** shutters up, rush hours, evening tidy-up, no timers that rush you |

Everything else carries over: the sim (`shared/sim.ts`, `shared/data.ts`: still the only rules), co-op, the
React HUD and panels, saves, tests and CI, and the painted sprites. The game stays playable after every step.

## How it plays

**Camera (2.5D, like the reference screenshots).** You look into the shop from where the front wall would be,
from above head height, tilted down about 35°.
- **Perspective:** the floor is a deep area with real depth. Rows further back sit higher on the screen and are drawn smaller; the back wall is furthest away.
- **Painted sprites:** fixtures, characters and props stand upright on the floor, facing the camera. The camera never turns, so you always see their painted front, never a "paper" edge.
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
| **5. The 2.5D shop view** | Swap the flat orthographic view for a fixed perspective camera, tilted ~35° down, low field of view (gentle perspective). The floor becomes a real plane with square tiles (as deep as it is wide per tile), the back and side walls are painted planes, the front is open. Fixtures, characters, products and props are upright painted sprites standing on the floor, sorted by depth. Pan (along the shop, a little in depth) and zoom (dolly in and out) keep the same controls. Tapping uses a raycast against the sprites and the floor. The shelf, till and Build close-ups get framed again for the new camera. First pass reuses today's sprites; new fixture paintings drawn at the camera's angle (tops visible) go on the art list. | the shop, a busy day, the till, a shelf and Build mode look right on phone and PC; browser tests pass |
| **6. Floors as rooms** | Floor tabs in the HUD, one floor in view, and the stairs/lift as a doorway at the end of each floor. Floors are Supermarket → Toy Store → Home & Kitchen → Café & Bakery in `FLOORS`, each with its own categories. Tills become fixtures you buy and place in Build mode, on any floor, up to 4 in total (`MAX_TILLS` in data); old saves keep the tills they had. Customers pay on their floor, or at the nearest floor with a till. | a day with two floors open plays cleanly in the soak test |
| **7. The Fresh Today day** | Shutters in the morning (tap to open) plus the morning jobs. Evening tidy-up: add "fold the boxes"; tidy the baskets onto a rack. The clock pauses outside opening hours, and a day resumes after reload. | a whole day from shutters to summary works by tapping only |
| **8. Stockroom cellar** | Storage bays, reorder settings per product (on/off, box count), and "send this shelf to the stockroom" | buyer and reorder tests pass |
| **9. Growing sideways** | Extensions in the 2.5D view; the street and neighbouring buildings widen with the shop | buying an extension widens every floor |
| **10. Content** | The item list (`art-src/items.csv`) into `data.ts`, spread over the four floors; toy fixtures; stand-in packet art | content tests pass; every item sells |
| **11. Guard and thief** | A security guard role and a sneaky shopper who tries to walk out without paying; the guard (or a quick tap from you) stops them | a soak with thieves on keeps the books straight |
| **12. Clean-up** | Delete the 3D code (`render3d.js`, the billboard shader, view turning) and the walking code; README and CHANGELOG | no 3D or walking code left |

Later, once the above is solid: café tables where customers sit, vending machines, VIP customers and reviews, a calendar.

## Decisions taken

- **2.5D painted:** a fixed perspective camera raised in front of the shop and tilted down (like Fresh Today), a deep floor, painted upright sprites. No 3D models; the camera pans and zooms but never turns.
- **No walking player character.** Taps act directly; the shopkeeper appears at the till and in close-ups.
- Shelves in rows across the depth; everything faces the camera.
- Floors are separate rooms, switched by tabs. Order: Supermarket, Toy Store, Home & Kitchen, Café & Bakery.
- Each floor sells its own categories. The bakery is on the Café & Bakery floor.
- Tills are bought and placed by the player, up to 4 in total, on any floor or floors.
- Painted sprites with a `#5A3D2E` outline. Right-click never opens the browser menu.

## Open questions

None right now.

## Superseded

- **Flat side-on view** (orthographic, no tilt, thin floor strip; steps 2–4): replaced by the 2.5D view in step 5. The rules, the sprites and the renderer's parts carry over.
- **2026-12-03 plan** (walking keeper, back-wall-only shelves, stacked floors with visible stairs): replaced by the above. Its renderer, sprites and floor rules are kept.
- **Older 2.5D billboard work:** replaced by the 2026-12-03 plan.
