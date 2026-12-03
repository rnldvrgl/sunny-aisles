# Adding content

How to add products, fixtures, decor, helpers, neighbours and goals without breaking anything. Balance
and content live in **`shared/data.ts`** (one rules source); the browser only draws what the data says.
`npm test` checks that the tables agree with each other (`test/content.test.ts`), so run it after every
addition. It will name what's missing.

## A product

1. **Data.** Add a line to `PRODUCTS` in `shared/data.ts`:

   ```ts
   P('mango', 'Mangoes', '🥭', 'produce', 1.1, 2.4, 10, 4, 1),
   //  id      name       icon  category  cost  price  pieces/box  unlock level  weight (3 heavy, 2 normal, 1 fragile)
   ```

   - `id` is lower-case and never changes once released: saves, prices and sprite names use it.
   - Cost and price are in units; the game turns them into pesos (`× PESO`).
   - The price must be above the cost. The category must exist in `CATS`, and some fixture must accept it.
   - If it's small or large on a shelf, add it to `SIZE_OF` (`s`/`l`, default `m`).
2. **Picture.** Either:
   - **Painted:** add the drawing to a sheet in `art-src/raw/`, run `node scripts/art/clean-sheets.ts`,
     add its box to `SPR` in `client/sheet.js` as `p_<name>`, and map it in `PROD_SPR` in `client/art.js`.
   - **Drawn in code:** add a function to `PRODUCTS_ART` in `client/art.js`.

   Until one exists, the product shows as a plain packet with its emoji, and the content test lists it.
3. **Optional hooks:** a rush crowd that buys it (`RUSHES[].items`), weather that makes it popular
   (`WEATHER_WANTS`), a neighbour who loves its category (`NEIGHBORS[].fav`).

Old saves need nothing: a new product gets its usual price when an older save loads. If a product is
**renamed or removed**, old saves still load: its shelf rows empty, and its boxes, letters and orders are
dropped (`pruneUnknown` in `shared/sim.ts`).

## A category (aisle)

Add it to `CAT_DEFS` (`name`, `icon`, `license: { lvl, cost }` or `null` for free). Give at least one fixture
the category in its `cats`, and add products for it.

## A floor

Add it to `FLOORS` in `shared/data.ts` (`name`, `icon`, the `cats` it sells, `lvl`, `cost`), with its
categories in `CAT_DEFS` (usually `license: null`: buying the floor is the licence), products, and a fixture
whose `cats` are on that floor. Floors are bought in order; fixtures can only go on the floor that sells
what they hold, and the stairs (`STAIRS`) join every floor.

## A product still being painted

Put its id in `ART_PENDING` in `client/art.js`: it shows a plain packet with its emoji, and the content
test stops asking for it. Take it off when its sprite is in `PROD_SPR`.

## A fixture or decor piece

- **Fixture:** `FIXTURE_DEFS` (`w` tiles wide, `rows`, `cap` per row, `cats` it holds, `cost`, `lvl`,
  optional `license`). Its 3D model is in `buildFixtureModel` in `client/render3d.js`; a build-catalogue
  picture can come from `fixtures.webp` (`f_<name>` in `SPR`).
- **Decor:** `DECOR_DEFS` (`w`, `cozy` points, `cost`, `lvl`, `walk: true` if people can walk over it).

## A helper (staff role)

1. `STAFF_DEFS` in `shared/data.ts`: name, icon, colour, description, cost, wage, unlock level, home tile,
   and a short note for each skill (`speed`, `focus`, `charm`). The content test checks all three are there.
2. What they do: add the role's behaviour to the worker update in `shared/sim.ts`, with a test in
   `test/staff.test.ts`.
3. How they look: a painted drawing on `staff.webp` named `staff_<role>` and an entry in `SPR_SETS`
   (`client/render3d.js`). The Staff panel picks the role up automatically.

## A neighbour, a goal, an achievement

- **Neighbour:** `NEIGHBORS` (unique `name`, favourite category `fav`, `hue` for their colours).
- **Story goal or achievement:** `STORY` / `ACHIEVEMENTS` in `shared/missions.ts`. `val(s)` reads progress
  from the game state, and `n` is the target.

## A new character view or pose

Add the drawing to `chars`, `actions` or `staff` in `art-src/raw/`, then run the art tool and add the box
to `SPR`. List it in the character's set in `SPR_SETS` (`front`, `q34`, `side`, `back`, `walk`, `carry`,
`mop`). `base` says which way the drawing faces; the other side is mirrored.

## When the save shape changes

Adding content doesn't change the save shape. Changing what a saved field **means** or how it's **stored**
(renaming a field, moving data) does. In that case bump `SAVE_V` in `shared/sim.ts` and add a step to
`MIGRATIONS[oldVersion]` that upgrades old saves, with a test in `test/save.test.ts`.
