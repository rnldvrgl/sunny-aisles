# Art requests: painted sprites for the 2D side-on shop

The game is going 2D (`docs/PLAN.md`, `docs/DESIGN_RULES.md`): the shop is seen side-on, floor above
floor, and everything is painted with warm brown `#5A3D2E` outlines. This lists what the current atlas is
missing for that view, and gives one image prompt per sheet. Updated 2026-12-03 (replaces the clay list).

## What a character needs in side view

| View | Used for |
|---|---|
| `side` (facing right; left is the mirror) | standing, and the passing pose of the walk |
| `walk_a`, `walk_b` (side, left foot / right foot forward) | walking |
| `front` | idle facing us, at the till, talking |
| `back` | browsing or stocking a shelf |

## Gap table

| Character | Have | Missing |
|---|---|---|
| Boy, girl | `front`, `side` (girl's faces left), `back`, ¾ `3q`, ¾ walk ×2, carry, scan, wave, mop | true side `walk_a`, `walk_b`; side carrying a box (idle + 2 walk); `back` reaching up to a shelf |
| Customers: grandma, beanie, mum, kid, office, raincoat | one ¾ front drawing each (grandma's and mum's hold a cart / basket) | `side`, `walk_a`, `walk_b`, `front`, `back`, empty-handed (5 each, 30) |
| Staff: cashier, janitor, porter, stocker, buyer, opener, bagger, courier | one ¾ front drawing each, most holding their tool | `side`, `walk_a`, `walk_b`, `front`, `back`, empty-handed (5 each, 40) |
| Mochi the cat | sit, sit side, nap, walk (1 frame), pounce, leap | side `walk_b` (a second walk frame), `back` (sitting, looking up at a shelf) |
| Held props | box, basket empty / full, scanner, broom, bucket, bag, cart | `x_mop`, `x_clipboard`, `x_bulb_glow`, `x_bag_full` |
| Shop building (new) | none (it was 3D) | floor strip, back-wall tiles (grocery and toys versions), ceiling beam, stairs, shop window and glass door, awning, roof edge, street pavement, kerb, a neighbouring building on each side |
| Toys floor (new) | none | fixtures: toy shelf, plush bin, display table, toy register sign; products: teddy bear, toy car, building blocks, ball, doll, puzzle box, kite, rubber duck (final list from the item spreadsheet) |
| Money, decor, icons | all notes and coins except ₱10; 4 of 8 decor; most icons | `coin_10`; `o_rug`, `o_gumball`, `o_jukebox`, `o_tank`; icons `i_staff`, `i_coin`, `i_star`, `i_clock`, `i_people`, `i_pause`, `i_sun`, `i_moon`, `i_cloud`, `i_stairs`, `i_floor` |

Products for the other floors wait for the item spreadsheet (`docs/PLAN.md`, Open questions).

## Sheet rules

- **Grid:** equal cells, one drawing per cell, centred, feet (or base) on the same baseline near the cell
  bottom, at least 120 px of white between drawings, nothing crossing a cell edge. Same scale on every
  character sheet.
- **Background:** pure flat white `#FFFFFF` (the art tool clears it from the edges; the brown outline
  stops it). No checkerboard, floor, cast shadow, text or labels.
- Save as `art-src/raw/<name>.png` and say the name; the grid order below names every cell.

## The style block (start every prompt with it)

> Sprite sheet for a cozy 2D supermarket game seen side-on, hand-painted picture-book style like the
> attached reference sheets. Warm dark-brown outlines (#5A3D2E), 3–4 px thick at 256 px figure height,
> never black. Soft cel shading with gentle gradients, warm pastel palette (cream #FFF7EE, peach #F6A98C,
> coral #E8775A, apron green #3F7D5A, butter yellow #F5C85B, sky blue #6AAFE6, lavender #9B8EC4). Chibi
> proportions, about 2.5 heads tall. Pure flat white #FFFFFF background everywhere: no checkerboard, no
> floor, no cast shadow, no text or labels. Drawings on an invisible grid of equal cells with wide white
> gaps (120 px or more), none touching a cell edge, every character at the same scale with feet on the
> same baseline. "Side" means a true profile facing right.

Attach the matching current sheet as a reference (`art-src/raw/chars.jpg` for the shopkeepers, `sheet.jpg`
for customers, `staff.jpg` for staff, `cats.jpg` for the cat, `fixtures.jpg` for furniture).

## Prompts, one per sheet

**1. `side_keepers.png` (5 columns × 2 rows)**

> [style block] The two shopkeeper kids from the reference: row 1 the boy (brown curly hair, cream hoodie,
> green apron, brown trousers), row 2 the girl (auburn pigtails, peach top, green apron, dark leggings).
> Each row: (1) side walking, left foot forward, right arm forward; (2) side walking, right foot forward;
> (3) side standing, holding a closed cardboard box in both arms; (4) side walking with the box, left foot
> forward; (5) seen from behind, reaching up to put an item on a high shelf.

**2. `side_cust1.png` (5 columns × 3 rows)**

> [style block] Three shoppers, one per row, hands empty: grandma (grey bun, round glasses, beige cardigan,
> brown skirt), the teen in a beanie (brown beanie, olive jacket over a cream hoodie, jeans), the mum (dark
> shoulder-length hair, pink top, jeans). Each row: (1) side standing; (2) side walking, left foot
> forward; (3) side walking, right foot forward; (4) front, standing; (5) back, standing, looking at a
> shelf.

**3. `side_cust2.png` (5 columns × 3 rows)**

> [style block] Three shoppers, one per row, hands empty: a small kid (dark hair, cream T-shirt, blue
> shorts, navy backpack), an office worker (white shirt, blue tie, grey trousers), a shopper in a yellow
> raincoat with yellow wellies. Same five poses per row as sheet 2.

**4. `side_staff1.png` (5 columns × 4 rows)**

> [style block] Four shop helpers, one per row, hands empty: cashier (brown pigtails, olive long sleeves,
> pink apron), janitor (teal cap, cream long sleeves, teal apron), porter (orange cap, cream long sleeves,
> orange apron), stocker (auburn ponytail, peach sleeves, mint apron). Same five poses per row as sheet 2.

**5. `side_staff2.png` (5 columns × 4 rows)**

> [style block] Four shop helpers, one per row, hands empty: buyer (long brown hair, lavender apron),
> opener (auburn hair, pink sleeves, yellow apron), bagger (long auburn hair, pink sleeves, rose apron),
> courier (orange cap, cream long sleeves, orange vest). Same five poses per row as sheet 2.

**6. `side_extras.png` (5 columns × 2 rows)**

> [style block] Row 1, Mochi the round orange tabby cat with a cream belly: (1) side walking, the other
> paw forward from the reference walk; (2) sitting, seen from behind, looking up. Then single objects at
> hand size, the part you hold at the top: (3) a mop with a wooden handle and a blue-grey mop head; (4) a
> wooden clipboard with a cream tick list; (5) a light bulb glowing with a soft butter-yellow halo. Row 2:
> (1) a brown paper grocery bag full of groceries (baguette, greens and a milk carton poking out); (2) a
> ₱10 coin, silver outer ring, gold centre, embossed "10"; (3) a round terracotta and cream rug seen from
> the front at floor level; (4) a red gumball machine; (5) a retro wooden jukebox with pastel lights.

**7. `building.png` (4 columns × 4 rows)**

> [style block] Pieces of a cozy two-storey corner shop seen exactly side-on (straight from the front, no
> perspective), made to tile horizontally. Row 1: (1) a 1-tile strip of warm wooden shop floor seen edge-on
> with a skirting line; (2) a 1-tile section of cream back wall with a soft wainscot (grocery floor);
> (3) the same wall section in pastel blue with a star border (toys floor); (4) a ceiling beam section.
> Row 2: (1) a wooden staircase rising to the right, side-on, filling two tiles high; (2) a shop window
> section with a mint frame; (3) a glass shop door with a coral frame; (4) a striped coral and cream
> awning section. Row 3: (1) a roof edge section with terracotta tiles; (2) a pavement section with a kerb;
> (3) a small neighbouring bakery front; (4) a small neighbouring flower shop front. Row 4: (1) a street
> lamp; (2) a bench; (3) a hanging "Toys" sign with a teddy bear; (4) a hanging "Grocery" sign with an
> apple.

**8. `toys.png` (4 columns × 3 rows)**

> [style block] A toy department, everything seen side-on. Row 1, fixtures: (1) a low wooden toy shelf
> with three cubby rows, empty; (2) a round plush bin, empty; (3) a display table with a pastel cloth,
> empty; (4) a pegboard wall rack, empty. Rows 2–3, products, each small and on its own: a teddy bear, a
> red toy car, a stack of building blocks, a striped ball, a rag doll in a dress, a puzzle box, a kite, a
> yellow rubber duck.

**9. `icons2.png` (4 columns × 3 rows)**

> [style block] Game UI icons, each one bold object on its own, no tile or frame: row 1 a pair of shop
> helpers, a gold peso coin, a yellow star, a round wall clock; row 2 a person (customers), a pause
> symbol, a smiling sun, a sleepy moon; row 3 a puffy cloud, a little staircase, a two-storey shop
> building, a small fish tank on a stand with two orange fish.
