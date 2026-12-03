# Art requests: clay characters and the last painted pieces

Decided 2026-12-03: characters (players, customers, staff, the shop cat) become **pre-rendered 3D sprites**:
soft clay / vinyl-toy figures with no outlines, rendered to frames and shown as upright billboards with the
60 fps rig in `client/render3d.js` (`buildSpriteChar`). Products, money and UI icons stay in the painted,
`#5A3D2E`-outlined atlas. See `docs/DESIGN_RULES.md` §2.

The rig shows four screen diagonals. It needs, per character, a **¾ front** (`fr`) and a **¾ back** (`br`)
view facing right, each standing (idle, which is also the passing pose of the walk) and in two walk
contacts (`walk_a`: left foot forward, `walk_b`: right foot forward). The left-hand diagonals are the same
frames mirrored. Today's painted drawings stand in until the clay frames arrive.

## What's missing

Every character needs a full clay set (none exists yet; the old style test `art-src/raw/ref-clay-girl.png`
and `ref-clay-staff.png` are the look to match, but they're front views only, at eye level, in a T-pose).

| Character | Frames (sprite keys) | Count |
|---|---|---|
| Boy, girl (players) | `<boy/girl>_fr`, `_fr_walk_a`, `_fr_walk_b`, `_br`, `_br_walk_a`, `_br_walk_b`; carrying a box: `_fr_carry`, `_fr_carry_walk_a`, `_fr_carry_walk_b`, `_br_carry`, `_br_carry_walk_a`, `_br_carry_walk_b`; `_mop_a`, `_mop_b` (push, pull), `_scan` (at the till), `_wave` | 16 each |
| Customers: grandma, beanie, mum, kid, office, raincoat | `cust_<name>_fr`, `_fr_walk_a`, `_fr_walk_b`, `_br`, `_br_walk_a`, `_br_walk_b`. Hands free: the basket is a prop. | 6 each |
| Staff: cashier, janitor, porter, stocker, buyer, opener, bagger, courier | `staff_<role>_fr`, `_fr_walk_a`, `_fr_walk_b`, `_br`, `_br_walk_a`, `_br_walk_b`, hands free | 6 each |
| Staff actions | porter and courier carrying a box: `_fr_carry`, `_fr_carry_walk_a/b`, `_br_carry`, `_br_carry_walk_a/b` (6 each); janitor `_mop_a`, `_mop_b`; cashier `_scan`; stocker `_reach` (placing an item on a high shelf); bagger `_bag` (packing a paper bag) | 17 |
| Shop cat (Mochi) | `cat_fr`, `cat_fr_walk_a`, `cat_fr_walk_b`, `cat_br`, `cat_br_walk_a`, `cat_br_walk_b`, `cat_sit`, `cat_nap`, `cat_pounce` | 9 |
| Held props (clay, they sit in clay hands) | `x_box`, `x_basket`, `x_basket_full`, `x_scanner`, `x_mop`, `x_broom`, `x_clipboard`, `x_bulb_glow`, `x_bag_full` | 9 |

Still painted (outlined), unchanged from the first audit:

| Area | Missing |
|---|---|
| Money | painted `coin_10` (₱10, silver ring and gold centre; drawn in code today). Everything else is painted. |
| Products | none (all 35 painted) |
| Build catalogue, decor | `o_rug`, `o_gumball`, `o_jukebox`, `o_tank` (they show emoji) |
| UI icons drawn in code | `i_staff`, `i_coin`, `i_star`, `i_clock`, `i_people`, `i_pause`, `i_sun`, `i_moon`, `i_cloud` |

## Sheet rules (these make slicing exact)

- **Fixed grid.** Every cell the same size: **512 px wide × 640 px tall**, the sheet exactly columns × 512
  by rows × 640. One figure per cell, centred, **feet on the same baseline 40 px above the cell bottom**,
  never crossing the cell edge. Same scale on every sheet: an adult or teen is about 520 px tall in its
  cell, the kid and grandma shorter as they really are, the cat about 220 px long.
- **Background.** Transparent PNG if the generator can. Otherwise one flat colour, **pure magenta
  #FF00FF**, edge to edge (not white: without outlines, cream and white clothes would melt into a white
  background). No checkerboard, no gradient, no floor, no shadow on the ground.
- **Camera.** Every frame from the same camera: slightly above, looking down about 25°, the same height
  and lens (the shop camera looks down at people, so eye-level renders look like they're tipping back).
- **Light.** Soft studio light from the upper left, gentle ambient occlusion, matte clay; the same on
  every frame.
- Save each sheet as `art-src/raw/<name>.png` and tell Claude: the grid order below gives every frame its
  key, and the art tool cuts fixed cells so the pivot never jumps between frames.

## The style block (start every character prompt with it)

> Sprite sheet of pre-rendered 3D characters for a cozy supermarket game. Soft clay / vinyl-toy figures,
> matte smooth surfaces, rounded simplified shapes, chibi proportions (about 2.5 heads tall, big head,
> small hands, stubby legs), friendly simple faces with dark bead eyes and a small smile, like the
> attached reference renders. No outlines, no text, no labels, no numbers. Soft studio lighting from the
> upper left, gentle ambient occlusion, warm pastel palette (cream #FFF7EE, peach #F6A98C, coral #E8775A,
> apron green #3F7D5A, butter yellow #F5C85B, sky blue #6AAFE6, lavender #9B8EC4). Camera slightly above
> the figures looking down about 25°, identical for every figure. Background flat pure magenta #FF00FF
> (or transparent), no floor and no ground shadow. Strict grid: every cell 512 × 640 px, one figure per
> cell, centred, feet on a shared baseline 40 px above the cell bottom, wide empty space around each
> figure, nothing crossing a cell edge, every figure at the same scale. "¾ front" means turned 45° to the
> figure's left so it faces down and to the right of the picture; "¾ back" means turned away from us and
> to the right of the picture, showing the back of the head and a hint of the right cheek.

Attach `art-src/raw/ref-clay-girl.png` and `ref-clay-staff.png` (the look), plus the matching painted sheet
(`chars.jpg`, `sheet.jpg`, `staff.jpg`, `cats.jpg`) so outfits and colours match.

## Prompts, one per sheet

**1. `clay_boy.png` (6 columns × 3 rows)**

> [style block] The boy shopkeeper: brown curly hair, cream hoodie, green apron with a name badge, brown
> trousers, cream sneakers. Row 1: (1) ¾ front standing; (2) ¾ front walking, left foot forward, right
> arm forward; (3) ¾ front walking, right foot forward, left arm forward; (4) ¾ back standing; (5) ¾ back
> walking, left foot forward; (6) ¾ back walking, right foot forward. Row 2: the same six, holding a
> closed brown cardboard box in both arms in front of the chest. Row 3: (1) ¾ front mopping, pushing the
> mop head forward to the right; (2) the same, pulling it back; (3) ¾ front holding a barcode scanner
> out, scanning; (4) front, waving with the right hand; (5) and (6) empty.

**2. `clay_girl.png` (6 columns × 3 rows)**

> [style block] The girl shopkeeper: auburn pigtails, peach top, green apron with a name badge, dark
> leggings, cream sneakers. Same 18 poses as the boy, in the same cells.

**3. `clay_cust1.png` (6 columns × 3 rows)**

> [style block] Three shoppers, one per row: grandma (grey bun, round glasses, beige cardigan, brown
> skirt), the teen in a beanie (brown beanie, olive jacket over a cream hoodie, jeans), the mum (dark
> shoulder-length hair, pink top, jeans). Hands empty. Each row: (1) ¾ front standing; (2) ¾ front walking, left foot forward; (3) ¾ front walking,
> right foot forward; (4) ¾ back standing; (5) ¾ back walking, left foot forward; (6) ¾ back walking,
> right foot forward.

**4. `clay_cust2.png` (6 columns × 3 rows)**

> [style block] Three shoppers, one per row: a small kid (dark hair, cream T-shirt, blue shorts, navy
> backpack), an office worker (white shirt, blue tie, grey trousers), a shopper in a yellow raincoat with
> the hood down and yellow wellies. Hands empty. Same six poses per row as sheet 3.

**5. `clay_staff1.png` (6 columns × 4 rows)**

> [style block] Four shop helpers in uniform, one per row: cashier (brown pigtails, olive long sleeves,
> pink apron), janitor (teal cap, cream long sleeves, teal apron), porter (orange cap, cream long sleeves,
> orange apron), stocker (auburn ponytail, peach sleeves, mint apron). Hands empty. Same six poses per row as
> sheet 3.

**6. `clay_staff2.png` (6 columns × 4 rows)**

> [style block] Four shop helpers, one per row: buyer (long brown hair, lavender apron), opener (auburn
> hair, pink sleeves, yellow apron), bagger (long auburn hair, pink sleeves, rose apron), courier (orange
> cap, cream long sleeves, orange vest). Hands empty.
> Same six poses per row as sheet 3.

**7. `clay_staff_actions.png` (6 columns × 3 rows)**

> [style block] Row 1, the porter (orange cap and vest) holding a closed cardboard box in both arms: ¾
> front standing, ¾ front walking left foot forward, ¾ front walking right foot forward, ¾ back standing,
> ¾ back walking left foot, ¾ back walking right foot. Row 2: the courier, the same six with a box. Row 3:
> (1) janitor mopping, mop head pushed forward to the right; (2) janitor pulling the mop back; (3)
> cashier holding a barcode scanner out; (4) stocker reaching up to place a product on a high shelf, ¾
> back; (5) bagger putting groceries into a paper bag, ¾ front; (6) empty.

**8. `clay_cat.png` (3 columns × 3 rows)**

> [style block] Mochi, a round orange tabby shop cat with a cream belly and muzzle, clay style, about 220 px long in each cell. Row 1, ¾
> front: standing; walking, front-left paw forward; walking, front-right paw forward. Row 2, ¾ back with
> the tail up: standing; walking, front-left paw forward; walking, front-right paw forward. Row 3: sitting
> upright ¾ front; curled up asleep; crouched to pounce, ¾ front.

**9. `clay_props.png` (5 columns × 2 rows, cells 512 × 512)**

> [style block, but single objects instead of figures, each centred in its cell at the size it would be
> in a chibi character's hands, the part you hold at the top] Row 1: a closed brown cardboard box with
> tape; an empty red shopping basket; the same basket full of groceries; a yellow barcode scanner gun; a
> mop with a wooden handle and a blue-grey mop head. Row 2: a straw broom; a wooden clipboard with a cream
> tick list; a light bulb glowing with a soft butter-yellow halo; a brown paper grocery bag full (a
> baguette, leafy greens and a milk carton poking out); empty.

**10. `ui_extra.png` (painted, outlined; 5 columns × 4 rows)**

> Sprite sheet for a cozy supermarket game, hand-painted picture-book style like the attached painted
> sheets: warm dark-brown outlines #5A3D2E, 3–4 px thick, never black; soft cel shading; warm pastel
> palette. Pure white #FFFFFF background, no text, labels or frames, wide gaps (120 px or more) between
> items on an even grid. Row 1: (1) a ₱10 coin, front view, silver outer ring and gold centre, embossed
> "10"; (2) a round cozy rug, terracotta and cream, at a ¾ top-down angle; (3) a red gumball machine; (4) a
> retro wooden jukebox with pastel lights; (5) a small fish tank on a stand with two orange fish. Rows 2–4,
> UI icons, each one bold object on its own: row 2 a pair of shop helpers, a gold peso coin, a yellow
> star, a round wall clock, a person (customers); row 3 a pause symbol, a smiling sun, a sleepy moon, a
> puffy cloud, a delivery truck with a speed swoosh; row 4 a stack of boxes, rubber gloves, a barcode
> scanner gun, a calculator till, empty.

## When a sheet arrives

1. Cut it on the fixed grid (one box per cell, so every frame of a character has the same pivot), key out
   the magenta or keep the alpha, write `client/public/art/<sheet>.webp`, add the boxes to `SPR`.
2. Give the character set the new names in `SPR_SETS` (`fr`, `frWalk`, `br`, `brWalk`, `frCarry`, ...);
   the rig picks them up. A sheet can arrive on its own: characters without clay frames keep their painted
   ones.
