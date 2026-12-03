# Plan: Sunny Aisles goes 2D (side-on shop, floors, growing sideways)

Decided 2026-12-03 by the user: drop the 3D layout. The shop becomes a **2D side-on cross-section**, like a
dollhouse seen from the street: the camera only pans and zooms, the store **extends sideways**, and
**floors stack upwards** as upgrades, each with its own range (the **2nd floor is Toys**). Characters,
furniture and products are painted 2D sprites. Visual rules: `docs/DESIGN_RULES.md`. Art still needed:
`docs/ART_REQUESTS.md`.

Everything else carries over: the sim and its rules (`shared/sim.ts`, `shared/data.ts`), co-op, the React
HUD and panels, saves, tests and CI. The game stays playable after every step.

## The shape of the new shop

```
            ┌──────────────────────────────────────────────┐
  floor 2   │ 🧸 Toys     [plush bin] [toy shelf] [blocks] │◄ bought upgrade
            │  ↑ stairs                                     │
            ├──────────────────────────────────────────────┤
  floor 1   │ 🛒 Grocery  [till][till]  [shelf] [fridge]…  │──► extensions push this wall out
  (ground)  │ door ▯ baskets  stockroom ▯  Mochi           │    (every floor gets wider together)
            └──────────────────────────────────────────────┘
  street      truck · pavement · passers-by
```

- **A floor** is today's tile grid made shallow: the same `x` (left to right) and a few rows of depth
  (back wall, shelf front, walking lane, front row) instead of 13. Pathfinding, placing fixtures, queues
  and messes keep working on that grid; everything gets a floor index `f`.
- **Stairs** at a fixed spot join the floors (a lift can come later). Customers who want something
  upstairs walk up; the tills stay on the ground floor, so everyone pays downstairs.
- **Growing sideways** keeps today's extensions (`EXPANSIONS`): each pushes the right wall out on every floor.
- **Floors as upgrades:** a `FLOORS` table in `shared/data.ts` (name, icon, categories, level, cost). The
  2nd floor is Toys; the rest come from the item list (see Open questions).

## Steps

Each step is its own small commits on `dev`, with tests, and leaves the game playable.

| Step | What | Done when |
|---|---|---|
| **0. Docs** | This plan, the 2D design rules, the art list | ✔ 2026-12-03 |
| **1. Floors in the rules** | `FLOORS`, `STAIRS` and a Toys category with six stand-in toys and a toy shelf in `data.ts`; a floor index `f` on fixtures, decor, messes and everyone who walks; per-floor grids and placement; walking between floors via the stairs (customers, the stocker, the janitor); `buyFloor` and `stairs` commands. Old saves load as a one-floor shop (no version bump: `f` is left out on the ground floor). The 3D view shows the floor you're on until step 2. | ✔ 2026-12-03 (`test/floors.test.ts`, soak with a Toys floor) |
| **2. Side-on floors and the 2D renderer** | Each floor reshaped into a shallow side-on strip (door at the street end, tills and queue along the lane), and `client/render2d.js` replacing `render3d.js`: an orthographic camera (pan, pinch / wheel zoom, follow, edge limits), the painted building in layers, fixtures and products as sprites, characters with the 2D rig (side / front / back views, walk cycle, squash and stretch, turn flip, props, dust, shadow). Shelf close-up, till and Build mode redrawn flat. Right-click does nothing. | every view works on phone and desktop; browser tests pass. **In progress:** rules reshaped (44 × 6 tiles, back row / two lanes / low front row, save v8 relayout) and `client/render2d.js` in use for every view; next: polish (rain, the courier carrying boxes in, the heat map in plan view, double-tap a floor to frame it) |
| **3. Growing sideways** | Extensions in side view, the street and neighbouring roofs widening with the shop | buying an extension widens every floor |
| **4. The Toys floor** | Buying the 2nd floor, stairs, toy fixtures (toy shelf, plush bin, display table), a Toys category and products, customers who come for toys, the floor switcher in the HUD | a day with both floors open plays cleanly in the soak test |
| **5. The item list** | Products, categories and floors from the user's spreadsheet into `data.ts` (data only, per `docs/ADDING_CONTENT.md`), with stand-in packet art until the paintings come | content tests pass; every item sells |
| **6. Clean-up** | Delete the 3D code (`render3d.js`, upright billboard shader, view turning, 3D till/shelf scenes), dead CSS, old docs; README and CHANGELOG | no 3D left; bundle smaller |

Nothing from step 2 on deletes the 3D view until the 2D one covers the same thing.

## Decisions taken

- 2D side-on, pan and zoom only; no 3D anywhere in the world.
- Painted, `#5A3D2E`-outlined sprites for characters too (the clay-render idea is dropped).
- Floors are upgrades; the 2nd floor is Toys. The shop also grows sideways.
- Right-click never opens the browser menu in the game.

## Open questions

1. **The item list** is in: `art-src/items.csv`, from the user's spreadsheet (167 items in 18 categories),
   plus 16 toys for the 2nd floor. Proposed floors: **1 Grocery** (pantry, snacks, drinks, cold drinks,
   sweets, breakfast, dairy, ready meals, sauces, canned goods, fruits, vegetables, bakery, frozen, deli,
   sushi), **2 Toys**, **3 Home & Care** (cleaning, personal care). Categories unlock with level and
   licences on their floor, as aisles do today. The `floor` column in the CSV can be changed freely.
2. **Renderer.** Recommended: keep **three.js** (already a dependency) with an orthographic camera and flat
   sprite layers: no new dependency, GPU drawing that stays fast on phones, and the sprite and texture code
   carries over. The alternative is plain Canvas 2D (simpler, but slower on phones with many sprites).
3. **Floors:** is the proposed split (Grocery, Toys, Home & Care) right?

## Superseded

The 2.5D billboard work (four screen diagonals, view turning, the isometric camera, the clay frame list)
is replaced by this plan. The motion rig itself (walk cycle, squash and stretch, turn, props, dust) carries
over to the side view.
