# Art requests: every sprite the 2D shop needs (Gemini prompts)

**2026-12-04:** the shop is now a 2.5D painted view (a fixed camera tilted ~35° down into the shop, like Fresh Today; `docs/PLAN.md` step 5, `docs/DESIGN_RULES.md` §2). Characters and products work as they are. Fixtures, floor and walls look best repainted **at the camera's angle**: seen from the front and a little above, so table tops, freezer lids and shelf tops show. Until then the straight-on paintings below are used. Add to any fixture or building prompt: *"seen from the front and slightly above (about 35 degrees down), top surface visible, no perspective distortion"*.

The game was going 2D side-on with floors (`docs/PLAN.md`, `docs/DESIGN_RULES.md`). This is the full list
of sprite sheets still to make, in the order worth generating them, each with a ready-to-paste prompt.
The item list behind the products is `art-src/items.csv`: the user's 167 checklist items plus 16 toys for
the 2nd floor. 31 of them already have painted art; the other 152 are below. Updated 2026-12-03.

| # | Sheet | What | Cells |
|---|---|---|---|
| 1 | `building.png` | floors, walls, stairs, windows, door, awning, roof, street, signs | 16 |
| 2 | `fixtures_1.png` | grocery fixtures seen straight on, checkout, stockroom | 16 |
| 3 | `fixtures_2.png` | deli and sushi counters, toy and home-floor fixtures | 8 |
| 4 | `side_keepers.png` | boy and girl: side walk, carry, reach | 10 |
| 5–10 | `side_grandma.png` … `side_raincoat.png` | 6 customers, one sheet each: side, walk ×2, front, back | 30 |
| 11–18 | `side_staff_cashier.png` … `side_staff_courier.png` | 8 staff, one sheet each, the same 5 views | 40 |
| 19 | `side_extras.png` | cat frames, hand props, ₱10 coin, decor | 10 |
| 20 | `icons2.png` | UI icons still drawn in code, floor icons | 12 |
| P1–P10 | `products_01.png` … `products_10.png` | 152 products, 16 a sheet | 152 |

## Using Gemini

Claude can run these for you in the Gemini app with your own account: `scripts/art/gemini-jobs.ts` turns this file
into jobs, `scripts/art/gemini-browser-jobs.cjs` into browser scripts (one fresh chat per sheet, in image mode,
references attached, image downloaded to `art-src/raw/`), and `scripts/art/slice-sheets.ts` cuts them into
sprites (names in `art-src/slices.json`) packed on `client/public/art/atlas2d_*.webp`. By hand:


- **One sheet per chat**, and attach the reference image named in each prompt (from `art-src/raw/`) so the
  style and the characters match what's in the game.
- Ask for the **largest square image** it will make. If it writes labels or numbers, draws a
  checkerboard, a floor or shadows, or changes the order, ask it to redo the sheet without them.
- If a sheet comes back with fewer or extra drawings, ask again rather than fixing it by hand: the cells
  are read in order (left to right, row by row) to name the sprites.
- Save each result as `art-src/raw/<sheet name>` and tell Claude. The art tool clears the white
  background from the edges (the brown outline stops it), cuts the grid, and adds the sprites.

## Style block (start prompts 1–20 with it)

> Sprite sheet for a cozy 2D supermarket game seen side-on, hand-painted picture-book style like the
> attached reference. Warm dark-brown outlines (#5A3D2E), 3–4 px thick, never black. Soft cel shading with
> gentle gradients, warm pastel palette (cream #FFF7EE, peach #F6A98C, coral #E8775A, apron green #3F7D5A,
> butter yellow #F5C85B, sky blue #6AAFE6, lavender #9B8EC4). Characters are chibi, about 2.5 heads tall.
> Pure flat white #FFFFFF background everywhere: no checkerboard, no floor, no cast shadows, no text,
> labels or numbers, and no grid lines, borders or boxes around or between the drawings. Drawings on an invisible grid of equal cells with wide white gaps (at least 120 px)
> between them, none touching a cell edge, centred in their cells, characters all at the same scale with
> their feet on the same baseline. "Side" means a true profile facing right.

## Product style block (start prompts P1–P10 with it)

> Sprite sheet of grocery shop products for a cozy 2D game, hand-painted picture-book style like the
> attached reference products. Warm dark-brown outlines (#5A3D2E), 3–4 px thick, never black. Soft cel
> shading, warm pastel packaging. Each product drawn straight on, upright, as it would stand on a shop
> shelf, filling about 70% of its cell, all products at a consistent scale (a jar smaller than a cereal
> box). Packaging has no words or brand names: use a simple picture or colour band on the label instead.
> Pure flat white #FFFFFF background: no checkerboard, no shelf, no cast shadows, no text, labels or
> numbers, and no grid lines, borders or boxes around or between the products. Draw exactly the number of
> products listed, each once. Equal cells with wide white gaps (at least 100 px) between products, none touching a cell edge.

Attach `art-src/raw/sheet.jpg` or `extras.jpg` (current painted products) as the reference.

## Prompts 1–20

**1. `building.png`** (4 columns × 4 rows). Attach `fixtures.jpg`.

> [style block] Pieces of a cozy three-storey corner shop, drawn exactly straight on (no perspective) and
> made to tile side by side. Row 1: (1) a one-tile strip of warm wooden shop floor seen edge-on with a
> skirting line; (2) a one-tile section of cream back wall with a soft wainscot (grocery floor); (3) the
> same wall section in pastel blue with a little star border (toys floor); (4) the same wall section in
> pale mint with a tile border (home floor). Row 2: (1) a wooden staircase rising to the right, two tiles
> high; (2) a shop window section with a mint frame; (3) a glass shop door with a coral frame; (4) a coral
> and cream striped awning section. Row 3: (1) a roof edge section with terracotta tiles; (2) a pavement
> section with a kerb; (3) a small neighbouring bakery front; (4) a small neighbouring flower shop front.
> Row 4: hanging floor signs, each a small wooden board on two chains with a picture and no words: (1)
> grocery, with an apple and a loaf; (2) toys, with a teddy bear; (3) home and care, with a soap bottle
> and a sponge; (4) a street lamp.

**2. `fixtures_1.png`** (4 columns × 4 rows). Attach `fixtures.jpg`.

> [style block] Shop furniture seen exactly straight on from the front, all empty (no products on them).
> Row 1: (1) a tall wooden shelf unit with three shelves; (2) a wide low wooden shelf with two shelves;
> (3) a candy rack with clear scoop bins; (4) a drinks cooler with a glass door. Row 2: (1) an open dairy
> chiller with three tiers; (2) a produce stand of tilted wooden crates; (3) a bakery bread rack with
> wicker baskets; (4) a chest freezer with a glass lid. Row 3: (1) a checkout counter with a conveyor belt;
> (2) a cash register; (3) a card terminal on a stand; (4) a stack of red shopping baskets. Row 4: (1) a
> stockroom door with a round window; (2) a wooden delivery pallet with three cardboard boxes; (3) a
> weighing scale for fruit; (4) a pastel vending machine.

**3. `fixtures_2.png`** (4 columns × 2 rows). Attach `fixtures.jpg`.

> [style block] Shop furniture seen exactly straight on, all empty. Row 1: (1) a deli counter with a
> curved glass front and a white tray inside; (2) a chilled sushi counter with a glass front and a little
> fabric curtain on top; (3) a low wooden toy shelf with three cubby rows; (4) a round plush bin. Row 2:
> (1) a display table with a pastel cloth; (2) a pegboard wall rack; (3) a sturdy white metal shelf for
> cleaning products; (4) a white bathroom-style shelf with a small mirror on top for personal care.

**4. `side_keepers.png`** (5 columns × 2 rows). Attach `chars.jpg` and `actions.jpg`.

> [style block] The two shopkeeper kids from the reference: row 1 the boy (brown curly hair, cream
> hoodie, green apron, brown trousers), row 2 the girl (auburn pigtails, peach top, green apron, dark
> leggings). Each row: (1) side walking, left foot forward, right arm forward; (2) side walking, right foot
> forward; (3) side standing, holding a closed cardboard box in both arms; (4) side walking with the box,
> left foot forward; (5) seen from behind, reaching up to put an item on a high shelf.

Characters come one per sheet, with a reference cropped to just that character: with several characters, or a whole old sheet, as the reference, Gemini mixes them up and copies faces between them.

**5. `side_grandma.png`** (5 columns × 1 row). Attach `refs/cust_grandma.png`.

> [style block] Grandma (grey hair in a bun, round glasses, beige cardigan, brown skirt), with no shopping cart, the same character as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**6. `side_beanie.png`** (5 columns × 1 row). Attach `refs/cust_beanie.png`.

> [style block] The teen in a beanie (brown beanie, olive jacket over a cream hoodie, jeans), the same character as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**7. `side_mum.png`** (5 columns × 1 row). Attach `refs/cust_mum.png`.

> [style block] The mum (dark shoulder-length hair, pink top, jeans), with no basket, the same character as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**8. `side_kid.png`** (5 columns × 1 row). Attach `refs/cust_kid.png`.

> [style block] The small kid (dark hair, cream T-shirt, blue shorts, navy backpack), the same character as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**9. `side_office.png`** (5 columns × 1 row). Attach `refs/cust_office.png`.

> [style block] The office worker (dark hair, white shirt, blue tie, grey trousers), with no phone, the same character as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**10. `side_raincoat.png`** (5 columns × 1 row). Attach `refs/cust_raincoat.png`.

> [style block] The shopper in a yellow raincoat and yellow wellies (keep the raincoat on in every pose), with no umbrella, the same character as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**11. `side_staff_cashier.png`** (5 columns × 1 row). Attach `refs/staff_cashier.png`.

> [style block] The cashier (brown pigtails, olive long sleeves, pink apron), the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**12. `side_staff_janitor.png`** (5 columns × 1 row). Attach `refs/staff_janitor.png`.

> [style block] The janitor (teal cap, cream long sleeves, teal apron), with no mop, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**13. `side_staff_porter.png`** (5 columns × 1 row). Attach `refs/staff_porter.png`.

> [style block] The porter (orange cap, cream long sleeves, orange apron), with no box, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**14. `side_staff_stocker.png`** (5 columns × 1 row). Attach `refs/staff_stocker.png`.

> [style block] The stocker (auburn ponytail, peach sleeves, mint apron), with nothing in hand, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**15. `side_staff_buyer.png`** (5 columns × 1 row). Attach `refs/staff_buyer.png`.

> [style block] The buyer (long brown hair, lavender apron), with no clipboard, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**16. `side_staff_opener.png`** (5 columns × 1 row). Attach `refs/staff_opener.png`.

> [style block] The opener (auburn hair, pink sleeves, yellow apron), with no light bulb, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**17. `side_staff_bagger.png`** (5 columns × 1 row). Attach `refs/staff_bagger.png`.

> [style block] The bagger (long auburn hair, pink sleeves, rose apron), with no bag, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**18. `side_staff_courier.png`** (5 columns × 1 row). Attach `refs/staff_courier.png`.

> [style block] The courier (orange cap, cream long sleeves, orange vest), with no boxes, the same shop helper as in the reference. Five poses in one row, left to right: (1) side view standing, a true profile facing right; (2) side view walking, left foot forward, right arm forward; (3) side view walking, right foot forward, left arm forward; (4) front view standing; (5) back view standing. Hands empty. Exactly the same clothes and colours in all five poses. Only this one character, five times; nothing else in the picture: no lines, borders, grid or ground line.

**19. `side_extras.png`** (5 columns × 2 rows). Attach `cats.jpg` and `props.jpg`.

> [style block] Row 1: (1) Mochi, the round orange tabby cat with a cream belly from the reference, side
> walking, the other paw forward from the reference walk; (2) Mochi sitting, seen from behind, looking up;
> then single objects at hand size, the part you hold at the top: (3) a mop with a wooden handle and a
> blue-grey mop head; (4) a wooden clipboard with a cream tick list; (5) a light bulb glowing with a soft
> butter-yellow halo. Row 2: (1) a brown paper grocery bag full of groceries (a baguette, greens and a milk
> carton poking out); (2) a Philippine ₱10 coin, silver outer ring and gold centre, a plain "10" embossed;
> (3) a round terracotta and cream rug seen from the front at floor level; (4) a red gumball machine; (5) a
> retro wooden jukebox with pastel lights.

**20. `icons2.png`** (4 columns × 3 rows). Attach `icons.jpg`.

> [style block] Game UI icons, each one bold object on its own, no tile or frame: row 1 a pair of shop
> helpers, a gold peso coin, a yellow star, a round wall clock; row 2 a person (customers), a pause
> symbol, a smiling sun, a sleepy moon; row 3 a puffy cloud, a little staircase, a three-storey shop
> building, a small fish tank on a stand with two orange fish.

## Prompts P1–P10: products

Each sheet's sprite keys are listed under it in the same order (the cut-up uses them).

**P1. `products_01.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a paper bag of sugar with a sugar-cube icon; (2) a round blue salt canister; (3) a clear bag of dried beans; (4) a clear bag of orange lentils; (5) a tall dark-green olive oil bottle; (6) a round cardboard tub of oats; (7) a cereal box with a bowl icon; (8) a puffy bag of potato chips; (9) a clear pouch of mixed nuts; (10) a clear water bottle with a blue cap; (11) a glass bottle of cloudy lemonade with a lemon label; (12) a glass bottle of cola; (13) a six-pack of soda cans in a cardboard holder; (14) a juice carton with cherries on it; (15) a juice carton with grapes on it; (16) a bottle of iced tea with a lemon slice icon.

Sprite keys, same order: `p_sugar`, `p_salt`, `p_beans`, `p_lentils`, `p_olive_oil`, `p_oats`, `p_cereal`, `p_chips`, `p_mixed_nuts`, `p_water`, `p_lemonade`, `p_bottled_cola`, `p_soda_6pack`, `p_cherry_juice`, `p_grape_juice`, `p_iced_tea`

**P2. `products_02.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a small pack of chewing gum; (2) pink cotton candy in a clear bag; (3) a bag of gummy bears; (4) a bag of pink and white marshmallows; (5) a heart-shaped box of chocolates; (6) a net bag of gold chocolate coins; (7) a wrapped wafer bar; (8) a jar of strawberry jam with a gingham lid; (9) a jar of peanut butter; (10) a jar of caramel spread; (11) a jar of chocolate-hazelnut spread; (12) a box of black tea bags; (13) a tin of cocoa powder; (14) a jar of pickles; (15) a small shaker of chili flakes; (16) a jar of green olives.

Sprite keys, same order: `p_gum`, `p_cotton_candy`, `p_gummy_bears`, `p_marshmallows`, `p_chocolates`, `p_choc_coins`, `p_wafer`, `p_jam`, `p_peanut_butter`, `p_caramel_spread`, `p_hazelnut_spread`, `p_black_tea`, `p_cocoa`, `p_pickles`, `p_chili_flakes`, `p_olives`

**P3. `products_03.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a wooden pepper mill; (2) a small jar of cinnamon sticks; (3) a yogurt pot; (4) a can of whipped cream; (5) a small carton of cream; (6) a pudding cup with caramel on top; (7) a carton of chocolate milk; (8) a small yogurt drink bottle; (9) a tub of cream cheese; (10) a block of orange cheddar; (11) a bottle of blueberry smoothie; (12) an instant noodle cup; (13) a box of mac and cheese; (14) a can of ravioli; (15) a ready-meal tray of curry and rice; (16) a red ketchup squeeze bottle.

Sprite keys, same order: `p_pepper_mill`, `p_cinnamon`, `p_yogurt`, `p_whipped_cream`, `p_cream`, `p_pudding`, `p_choc_milk`, `p_yogurt_drink`, `p_cream_cheese`, `p_cheddar`, `p_smoothie`, `p_noodles`, `p_mac_cheese`, `p_ravioli`, `p_curry`, `p_ketchup`

**P4. `products_04.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a yellow mustard squeeze bottle; (2) a jar of mayonnaise; (3) a small soy sauce bottle; (4) a jar of tomato pasta sauce; (5) a maple syrup bottle with a leaf label; (6) a chocolate syrup squeeze bottle; (7) a small bottle of dark pomegranate molasses; (8) a flat tin of tuna; (9) a rectangular tin of luncheon meat; (10) a can of chickpeas; (11) a can of sweetcorn; (12) a punnet of strawberries; (13) a lemon; (14) an orange; (15) a pear; (16) a bunch of purple grapes.

Sprite keys, same order: `p_mustard`, `p_mayo`, `p_soy_sauce`, `p_pasta_sauce`, `p_maple_syrup`, `p_choc_syrup`, `p_pom_molasses`, `p_tuna`, `p_canned_meat`, `p_chickpeas`, `p_sweetcorn`, `p_strawberry`, `p_lemon`, `p_orange`, `p_pear`, `p_grapes`

**P5. `products_05.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a whole watermelon; (2) a peach; (3) a pair of cherries; (4) a kiwi with a cut half; (5) a pineapple; (6) a cucumber; (7) a head of broccoli; (8) a net bag of potatoes; (9) a red bell pepper; (10) a net bag of onions; (11) a punnet of mushrooms; (12) an eggplant; (13) a bagged sliced sandwich loaf; (14) a whole wheat loaf; (15) a dark rye loaf; (16) a foil-wrapped garlic bread.

Sprite keys, same order: `p_watermelon`, `p_peach`, `p_cherry`, `p_kiwi`, `p_pineapple`, `p_cucumber`, `p_broccoli`, `p_potato`, `p_bell_pepper`, `p_onions`, `p_mushrooms`, `p_eggplant`, `p_sandwich_bread`, `p_wholewheat`, `p_rye`, `p_garlic_bread`

**P6. `products_06.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a bag of burger buns; (2) a bag of glossy brioche buns; (3) a stack of pita breads; (4) a ciabatta loaf; (5) a bundle of breadsticks; (6) a raisin bun; (7) a stack of pancakes in a pack; (8) a box of ice lollies; (9) a bag of frozen fries; (10) a box of chicken nuggets; (11) a box of fishcakes; (12) a salami with a few slices; (13) a tray of ground beef under clear film; (14) a tray of lamb chops; (15) a whole chicken in a tray; (16) a tray of meatballs.

Sprite keys, same order: `p_burger_buns`, `p_brioche`, `p_pita`, `p_ciabatta`, `p_breadsticks`, `p_raisin_bun`, `p_pancakes`, `p_ice_lolly`, `p_fries`, `p_nuggets`, `p_fishcakes`, `p_salami`, `p_ground_beef`, `p_lamb_chops`, `p_chicken`, `p_meatballs`

**P7. `products_07.png`** (4 columns × 4 rows, the last 2 cells left empty)

> [product style block] Exactly 14 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a tray of chicken drumsticks; (2) a tray of pink shrimps; (3) a salmon fillet on a tray; (4) a curved smoked sausage; (5) a pack of sausages; (6) two salmon nigiri on a small plate; (7) two shrimp nigiri on a small plate; (8) two tamagoyaki egg sushi on a small plate; (9) a round sushi platter; (10) a bento box; (11) two pink tuna nigiri on a small plate; (12) a row of maki rolls; (13) a small sushi set in a tray; (14) a large sushi boat.

Sprite keys, same order: `p_drumsticks`, `p_shrimps`, `p_salmon`, `p_smoked_sausage`, `p_sausage`, `p_nigiri`, `p_shrimp_sushi`, `p_tamagoyaki`, `p_sushi_platter`, `p_bento`, `p_chutoro`, `p_maki`, `p_sushi_set`, `p_sushi_feast`

**P8. `products_08.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a teddy bear with a bow; (2) a red toy car; (3) a stack of wooden building blocks; (4) a striped beach ball; (5) a rag doll in a dress; (6) a jigsaw puzzle box; (7) a diamond kite with a ribbon tail; (8) a yellow rubber duck; (9) a wooden toy train engine; (10) a yo-yo; (11) a spinning top; (12) a plush bunny; (13) a tin toy robot; (14) a box of crayons; (15) a board game box; (16) a bottle of bubbles with a wand.

Sprite keys, same order: `p_teddy`, `p_toy_car`, `p_blocks`, `p_beach_ball`, `p_rag_doll`, `p_puzzle`, `p_kite`, `p_rubber_duck`, `p_toy_train`, `p_yoyo`, `p_spinning_top`, `p_plush_bunny`, `p_toy_robot`, `p_crayons`, `p_board_game`, `p_bubble_wand`

**P9. `products_09.png`** (4 columns × 4 rows)

> [product style block] Exactly 16 products on a 4 × 4 grid, in this order, left to right and row by row: (1) a green dish soap bottle; (2) a pack of yellow-green sponges; (3) a twin pack of paper towel rolls; (4) a white bleach bottle; (5) a big laundry liquid bottle; (6) a blue glass cleaner spray bottle; (7) a pair of yellow rubber gloves on a card; (8) a roll of bin bags; (9) a wooden scrub brush; (10) a wrapped bar of soap; (11) a shampoo bottle; (12) a toothpaste tube with its box; (13) a toothbrush in a pack; (14) a lip balm tube; (15) a pack of toilet rolls; (16) a tissue box.

Sprite keys, same order: `p_dish_soap`, `p_sponges`, `p_paper_towels`, `p_bleach`, `p_laundry`, `p_glass_cleaner`, `p_rubber_gloves`, `p_bin_bags`, `p_scrub_brush`, `p_soap_bar`, `p_shampoo`, `p_toothpaste`, `p_toothbrush`, `p_lip_balm`, `p_toilet_paper`, `p_tissues`

**P10. `products_10.png`** (4 columns × 3 rows, the last 2 cells left empty)

> [product style block] Exactly 10 products on a 4 × 3 grid, in this order, left to right and row by row: (1) a hand soap pump bottle; (2) a shower gel bottle; (3) a deodorant stick; (4) a hairbrush; (5) a hand cream tube; (6) a bag of cotton pads; (7) a pack of wet wipes; (8) a razor on a card; (9) a sunscreen bottle; (10) a comb.

Sprite keys, same order: `p_handsoap`, `p_shower_gel`, `p_deodorant`, `p_hairbrush`, `p_hand_cream`, `p_cotton_pads`, `p_wet_wipes`, `p_razor`, `p_sunscreen`, `p_comb`
