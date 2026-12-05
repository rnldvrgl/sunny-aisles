# Sunny Aisles — Matte Toon 3D Visual, Animation & UI Design Rules

All world rendering, character sprites, props, UI, and HUD changes in **Sunny Aisles** must follow this design system. Never introduce generic SaaS/Tailwind aesthetics, harsh drop shadows, sharp corners, or shiny / plastic 3D (the world is matte toon 3D: soft cel shading, brown outline, no specular highlights).

Decided 2026-12-04: the shop is **matte toon 3D**, framed like *Fresh Today: Cozy Supermarket*: a fixed camera raised in front of the shop and tilted down into it, a deep floor in perspective, chibi 3D characters and 3D fixtures with soft cel shading and a warm brown outline. The camera pans and zooms but never turns. (This replaces the flat side-on view of 2026-12-03 and the painted boards of the first tilted pass, which read as paper.) The plan: `docs/PLAN.md`.

---

## 1. Visual Identity & Color Tokens
- **Mood:** Warm, tactile, picture-book cozy supermarket: hand-painted 2D characters, shelves and products in a pastel shop seen from the front and a little above, like looking into a toy shop through its open front.
- **Primary Outline / Ink Color:** `#5A3D2E` (Warm Dark Brown). Characters, items, currency, icons, shop furniture and UI card borders use warm brown ink (`3–4 px` at `256 px` sprite scale), never pure black (`#000000`).
- **Surface & Card Palette:**
  - Primary Panel / Modal Card: `#FFF7EE` (Warm Cream) with `2px solid #E6D5C3` border
  - Secondary / Recessed Slot: `#F3E6D8` (Soft Oat)
  - Completed / Positive Card Tint: `#EAF6EE` (Soft Mint Tint) with `#4A8B64` border
  - Active / Highlight Card Tint: `#FDF0E6` (Warm Peach Tint) with `#E8775A` border
- **Brand & Action Accents:**
  - Primary CTA / Coral: `#E8775A` (hover `#D96548`, white bold text)
  - Secondary / Peach: `#F6A98C`
  - Apron / Progress / Money Green: `#3F7D5A` & `#6BBF8A` (progress bars, `₱` currency accents)
  - Sky / Header / Info Blue: `#6AAFE6` (modal title bars, `Goals` & `Staff` tiles)
  - Lavender / Closing Jobs / Mail: `#9B8EC4` (`Mail` tile, closing job cards)
  - Butter Yellow / Today / Star XP: `#F5C85B` (`Today` tile, star level badge)

---

## 2. The World: a Matte Toon 3D Shop

### A. Layout
- **A tilted view into the shop.** The front wall is open; we look in from above head height, tilted down about 35°, with gentle perspective (a low field of view). The floor reads as a deep area: rows further back are higher on the screen and smaller, the back wall furthest away. No isometric angle and no turning.
- **Rows across the depth.** Back wall (tall shelves and fridges), an aisle, an island row of shorter displays, an aisle, a low front row (displays, baskets, the cat's corner). Everything faces the camera; customers shop from the aisle in front of a fixture. Shorter fixtures in the island row keep the back wall in view.
- **One floor in view at a time.** Each floor is its own room (Supermarket, Toy Store, Home & Kitchen, Café & Bakery), switched by tabs. The back and side walls frame it; the doorway to the stairs or lift is at the end of the floor.
- **The shop grows sideways.** Buying an extension pushes the right wall out on every floor.
- **Outside:** through the open front you see a strip of pavement and street at the bottom of the screen (delivery truck, passers-by).

### B. Camera
- **Pan and zoom only, never turn.** Drag to pan along the shop (and a little in depth); pinch or the mouse wheel to zoom from a close look at a few shelves to the whole floor. Tapping empty floor slides the camera there. On a PC, WASD / arrows pan and `+` / `-` zoom.
- **No walking player character**, so nothing to follow: the view starts at the door end, and stops at the room's walls (never shows empty space past them).
- **Close-ups** (a shelf, the till, Build mode) move the same camera in and frame the thing, as Fresh Today does.
- **Right-click** never opens the browser menu in the game, and does nothing else.

### C. Matte toon 3D
- **Shading:** `MeshToonMaterial` with a 2–3 step gradient (soft, warm shadow side, never black), one warm key light and a soft fill. **No specular, no metalness, no reflections.**
- **Outline:** a warm brown (`#5A3D2E`) ink outline on characters and furniture (inverted hull), thin enough to read as a drawing.
- **Shapes:** rounded, chunky, toy-like; rounded boxes over sharp edges. Pastel palette (§1).
- **Characters:** chibi proportions (head about 40% of the height), simple rounded body and limbs, a painted face (eyes, blush, mouth) on the head; hair, skin, shirt and apron from the character creator. Animated in code: walk (limb swing, a small bob), idle breathing, browse, carry, pay.
- **Painted art as textures:** product packs (little 3D boxes, jars and bags with the painted art on the front), signs, money, faces and the UI keep the `#5A3D2E`-outlined painted style.
- **Grounding:** soft contact shadows on the floor under everyone and everything.

### C2. (Superseded) painted boards in the tilted view
- Fixtures, characters, products and props are **upright painted boards standing on the floor**, bottom edge on the floor, sorted by depth. Because the camera never turns, a board always shows its painted front.
- **Contact shadows** sit flat on the floor under every board, so things look grounded, not pasted on.
- **Fixture art** is painted at the camera's angle where we have it (tops of tables, freezers and shelves visible); until then the straight-on paintings are used.

### D. Characters (painted 2D sprites)
- **Views:** `side` (facing right; left is the mirror), `front` (facing us: idle, at the till, talking), `back` (facing the shelf: browsing, stocking). Walking is always `side`.
- **Walk:** a 4-step cycle at 8–10 drawings a second (`walk_a` → `side` idle as the passing pose → `walk_b` → passing), `0.11 s` a step scaled to walking speed.
- **60 fps rig over the drawings** (no raw two-frame flicker):
  - **Idle breathing:** `scaleY 0.985 → 1.015` with inverse `scaleX 1.01 → 0.99`.
  - **Walk hop:** a soft arc per step (`|sin(phase)| × 6%` of body height), squash on contact (`scaleY 0.94, scaleX 1.05`), stretch when passing (`scaleY 1.04, scaleX 0.97`).
  - **Lean:** ease rotation `±0.04 rad` into the walking direction.
  - **Turn:** reversing direction is a `0.12 s` damped flip (`scaleX 1 → 0.15`, swap at the narrowest, spring `0.15 → 1.04 → 1`). Turning to `front` or `back` is a quick cross-fade, not a flip.
  - **Held props** (box, basket, scanner, mop, clipboard, bulb, bag) are separate sprites on a hand point, following the body one or two frames late. **Footstep dust** puffs at each contact.
- **Fixed-canvas pivot:** every frame of a character sits on the same cell size with the pivot at bottom-centre and the same shoe baseline, so heads never jump between frames.
- **Grounding:** a soft sepia contact shadow (`rgba(90, 61, 46, 0.22)`) under every character and floor prop, lying flat on the floor.
- **Crisp edges:** no mipmaps on character textures, alpha test `0.5`, so the brown outline stays clean with no white halo.

### E. Everything is painted
- Shop structure (walls, floors, stairs, windows, doors, awnings), fixtures (shelves, fridges, freezers, checkouts, toy displays), decor, products on shelves, Philippine currency (`₱1000`–`25¢`), Build catalogue thumbnails and UI icons all come from the `#5A3D2E`-outlined painted atlas. No 3D models anywhere.

---

## 3. Typography, HUD Safe Zones & Components
- **Font:** Rounded geometric sans-serif (`Nunito`, `Quicksand`, `Fredoka`) with `font-variant-numeric: tabular-nums` on all currency (`₱19,408.00`) and counters (`0/20`).
- **Z-Index Stack:** `z-world-label: 5` < `z-hud: 20` < `z-modal-backdrop: 40` < `z-modal: 50`.
- **HUD Safe Zones (`12px` edge margin):**
  - **Top-Left:** Pause button + Star Level bar + `NEXT GOAL` card (`max-width: 240px`).
  - **Top-Center:** one cream capsule holding the `Day · Status` and the primary phase button (`Open shop` coral / `End the day` lavender) as a pill inside it, with the customer counter bar (same full-pill shape) underneath.
  - **Top-Right:** Peso wallet pill + `0/20` box capacity pill stacked right-aligned.
  - **Mid-Left Vertical Rail:** `Goals`, `Today`, `Mail` tiles (`top >= 135px`).
  - **Right edge, mid-height:** the floor switcher (one round button per floor, current floor highlighted), once a second floor exists.
  - **Bottom Docks:** `Till` & `Wholesaler` (bottom-left); `Staff`, `Notebook`, `Build` (bottom-right) with `Closing jobs` stacked above (`bottom: 96px`).
- **World labels** (shelf names, stockroom pill, speech bubbles, name tags) stay pinned to their spot in the shop below `z-hud` and never collide with the rails.
- **Tap targets:** 44 px or larger, mobile first.
- **Modals:** `#FFF7EE` cream card, `3px solid #5A3D2E` border, `border-radius: 20px`, `#6AAFE6` header bar with coral `×` button, folder tabs, and a **fixed padded footer bar** so bottom status text (`11/50 goals complete`) never clips.
