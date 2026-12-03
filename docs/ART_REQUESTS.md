# Art requests: the missing sprites for 4-diagonal 2.5D movement

An audit of every sprite in the atlas (`SPR` in `client/sheet.js`, `SPR_SETS` in `client/render3d.js`,
art maps in `client/art.js` and `client/main.js`) against `docs/DESIGN_RULES.md` §2. Made 2026-12-03.

The rules ask for each character to have a ¾-front view (`front_right`, mirrored for bottom-left) and a
¾-back view (`back_right`, mirrored for top-left), each idle and with two walk frames (`walk_a`, `walk_b`;
the idle pose doubles as the passing pose). Only the two shopkeepers have more than one drawing today.

## Gap table

### Characters

| Character | Drawings we have | Missing (sprite keys to add) |
|---|---|---|
| Boy shopkeeper | `boy_front`, `boy_3q` (= front_right), `boy_side`, `boy_back` (straight back), `boy_walk1/2` (¾ front), `boy_carry1/2`, `boy_scan`, `boy_wave`, `boy_mop` | `boy_back_r`, `boy_back_walk_a`, `boy_back_walk_b` |
| Girl shopkeeper | as the boy, plus `girl_mop`, `girl_mop2` | `girl_back_r`, `girl_back_walk_a`, `girl_back_walk_b` |
| Customers: grandma, beanie, mum, kid, office, raincoat | one ¾-front idle each (`cust_<name>`); grandma's and mum's are drawn holding a cart / basket | per customer: `cust_<name>_walk_a`, `cust_<name>_walk_b`, `cust_<name>_back_r`, `cust_<name>_back_walk_a`, `cust_<name>_back_walk_b` (30 drawings). Grandma and mum also need an empty-handed idle (`cust_grandma`, `cust_mum` redrawn) so the basket can be a separate prop. |
| Staff: cashier, janitor, porter, stocker, buyer, opener, bagger, courier | one ¾-front idle each (`staff_<role>`) | per role: `staff_<role>_walk_a`, `staff_<role>_walk_b`, `staff_<role>_back_r`, `staff_<role>_back_walk_a`, `staff_<role>_back_walk_b` (40 drawings). Idle and walk poses with empty hands, so tools attach as props. |
| Shop cat (Mochi) | `cat_sit`, `cat_sit_side`, `cat_nap`, `cat_walk` (one side frame), `cat_pounce`, `cat_leap` | `cat_front_r` (¾ front, standing), `cat_walk_a`, `cat_walk_b` (¾ front), `cat_back_r`, `cat_back_walk_a`, `cat_back_walk_b` |

### Held props (hand-socket overlays)

| Prop | Status |
|---|---|
| Cardboard box | ✔ `x_box`, already a separate overlay |
| Basket, empty / full | ✔ `x_basket`, `x_basket_full`, already separate |
| Barcode scanner | ✔ `x_scanner` |
| Paper bag | ✔ `x_bag` (empty). Missing: **`x_bag_full`** (groceries poking out) |
| Mop | **missing `x_mop`** (only `x_broom` exists; the boy and the janitor borrow the broom) |
| Clipboard | **missing `x_clipboard`** (buyer, opener, morning checklist) |
| Glowing bulb | **missing `x_bulb_glow`** (`i_bulb` is a UI icon on a tile, not a prop) |
| Also useful | `x_card` (bank card in hand; drawn in code today), `x_spray` (cleaning spray), `x_tray` (tray of goods) |

The secondary bobbing lag (rules §2.B.5) is a code change, not art: the box, basket and broom are separate
sprites already.

### Products, money and UI

| Area | Status |
|---|---|
| Products (35) | ✔ every product has a painted sprite |
| Money | ✔ ₱1000–₱20 notes and coins, ₱5, ₱1, 25¢ painted. **₱10 coin is drawn in code** (silver ring, gold centre): wants a painted `coin_10` |
| Build catalogue, fixtures (8) | ✔ all painted (`f_*`) |
| Build catalogue, decor (8) | ✔ plant, flower pot, lamp, bench. **Missing:** `o_rug`, `o_gumball`, `o_jukebox`, `o_tank` (they show emoji) |
| UI icons still drawn in code | `i_staff`, `i_coin`, `i_star`, `i_clock`, `i_people`, `i_pause`, `i_sun`, `i_moon`, `i_cloud` |
| Upgrades (5) and aisle categories (8) | shown with emoji or code-drawn icons. Optional: `i_up_express`, `i_up_storage`, `i_up_gloves`, `i_up_scanner`, `i_up_pos`, and one icon per aisle `i_cat_<pantry/snacks/sweets/drinks/dairy/produce/bakery/frozen>` |

## How the sheets get in the game

1. Generate a sheet with a prompt below. Save it as `art-src/raw/<sheet>.png`. A pure white background
   works as well as the old checkerboard: the art tool floods light, colourless pixels from the edges.
2. Tell Claude the sheet's name. The cells are on a fixed grid in a known order, so the boxes are cut from
   the grid and named from the list in the prompt.

## The style block (start every prompt with it)

> Sprite sheet for a cozy 2.5D supermarket game, hand-painted picture-book style like the attached
> reference sprites. Warm dark-brown outlines (#5A3D2E), 3–4 px thick at 256 px figure height, never
> black. Soft cel shading with gentle gradients, warm pastel palette (cream #FFF7EE, peach #F6A98C, coral
> #E8775A, apron green #3F7D5A, butter yellow #F5C85B, sky blue #6AAFE6, lavender #9B8EC4). Chibi
> proportions: big head, about 2.5 heads tall. Background pure flat white #FFFFFF everywhere: no
> checkerboard, no paper texture, no floor, no cast shadows, no text, labels, numbers or frames. Lay the
> drawings out on an invisible grid of equal cells with wide empty gaps (at least 120 px of white between
> any two drawings, none touching the cell edges). Every character drawn at exactly the same scale, feet
> on the same baseline at the bottom of each cell, centred horizontally. 2048 px wide or more.

Attach the current sheets (`art-src/raw/chars.jpg` for the shopkeepers, `staff.jpg` for staff,
`sheet.jpg` for customers, `cats.jpg` for the cat) as references so faces and outfits match.

## Prompts, one per sheet

**1. `backs.png`: shopkeepers from behind (3 columns × 2 rows)**

> [style block] Two shopkeeper kids from the reference: row 1 the boy (brown hair, green apron), row 2 the
> girl (auburn pigtails, green apron, peach top). Each row, left to right: (1) ¾ back view standing, turned
> away from us and to the right, so we see the back of the head, the apron bow and a hint of the right
> cheek; (2) the same ¾ back view mid-walk, left foot forward, right arm swinging forward; (3) the same ¾
> back view mid-walk, right foot forward, left arm forward. Hands empty.

**2. `cust_walk1.png`: grandma, beanie, mum (5 columns × 3 rows)**

> [style block] Three customers from the reference, one per row: grandma (grey bun, cardigan), the beanie
> teen, the mum. Hands empty: no basket, no cart. Each row, left to right: (1) ¾ front walk, facing us and
> to the right, left foot forward; (2) the same, right foot forward; (3) ¾ back standing, turned away and to
> the right; (4) ¾ back walk, left foot forward; (5) ¾ back walk, right foot forward. Add one more cell at
> the far right of rows 1 and 3: grandma and mum standing ¾ front with empty hands (their idle pose).

**3. `cust_walk2.png`: kid, office worker, raincoat (5 columns × 3 rows)**

> [style block] Three customers from the reference, one per row: the kid, the office worker, the shopper in
> the yellow raincoat. Hands empty. Each row, left to right: (1) ¾ front walk, facing us and to the right,
> left foot forward; (2) the same, right foot forward; (3) ¾ back standing, turned away and to the right;
> (4) ¾ back walk, left foot forward; (5) ¾ back walk, right foot forward.

**4. `staff_walk1.png`: cashier, janitor, porter, stocker (5 columns × 4 rows)**

> [style block] Four shop helpers from the reference, one per row, in their uniforms: cashier, janitor,
> porter, stocker. Hands empty (no mop, no boxes: tools are separate drawings). Each row, left to right:
> (1) ¾ front walk, facing us and to the right, left foot forward; (2) the same, right foot forward; (3) ¾
> back standing, turned away and to the right; (4) ¾ back walk, left foot forward; (5) ¾ back walk, right
> foot forward.

**5. `staff_walk2.png`: buyer, opener, bagger, courier (5 columns × 4 rows)**

> [style block] Four shop helpers from the reference, one per row: buyer, opener, bagger, courier. Hands
> empty. Same five poses per row as above: ¾ front walk left foot, ¾ front walk right foot, ¾ back standing,
> ¾ back walk left foot, ¾ back walk right foot (all facing to the right).

**6. `cat_moves.png`: Mochi the shop cat (3 columns × 2 rows)**

> [style block] The orange shop cat from the reference, same size as in the reference. Row 1, ¾ front
> facing us and to the right: (1) standing; (2) walking, front-left paw forward; (3) walking, front-right
> paw forward. Row 2, ¾ back turned away and to the right, tail up: (1) standing; (2) walking, front-left
> paw forward; (3) walking, front-right paw forward.

**7. `hand_props.png`: things held in the hand (4 columns × 2 rows)**

> [style block] Single objects, each drawn upright, centred in its cell, at the size it would be in a
> chibi character's hand, with the part you hold at the top of the drawing. Row 1: (1) a wet mop with a
> wooden handle and a soft blue-grey mop head; (2) a wooden clipboard with a cream sheet and a tick list;
> (3) a glowing light bulb with a soft butter-yellow halo; (4) a brown paper grocery bag full of groceries
> (a baguette, leafy greens and a milk carton poking out). Row 2: (1) a coral bank card held at a slight
> angle; (2) a cleaning spray bottle, sky blue; (3) a small wooden tray with three products; (4) leave empty.

**8. `ui_extra.png`: coin, decor and icons (5 columns × 4 rows)**

> [style block] Row 1, Philippine money and decor: (1) a ₱10 coin, front view, silver outer ring and gold
> centre, embossed "10"; (2) a round cozy rug, terracotta and cream, seen at a ¾ top-down angle;
> (3) a red gumball machine; (4) a retro wooden jukebox with pastel lights; (5) a small fish tank on a
> stand, two orange fish. Rows 2–4, game UI icons, each a single bold object on its own (no tile, no
> frame): row 2 a pair of shop helpers (staff), a gold peso coin, a yellow star, a round wall clock, a
> person silhouette (customers); row 3 a pause symbol, a smiling sun, a sleepy moon, a puffy cloud, a
> delivery truck with a speed swoosh (express); row 4 a stack of boxes (bigger stockroom), rubber gloves,
> a barcode scanner gun, a calculator till (POS), leave the last cell empty.
