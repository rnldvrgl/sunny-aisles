# Sunny Aisles — 2D Visual, Animation & UI Design Rules

All world rendering, character sprites, props, UI, and HUD changes in **Sunny Aisles** must follow this design system. Never introduce generic SaaS/Tailwind aesthetics, harsh drop shadows, sharp corners, or 3D geometry in the world.

Decided 2026-12-03: the game is **2D**. The shop is seen side-on, like a dollhouse cut open, and the camera only pans and zooms. The plan for getting there is `docs/PLAN.md`.

---

## 1. Visual Identity & Color Tokens
- **Mood:** Warm, tactile, picture-book cozy supermarket: hand-painted 2D characters, shelves and products in a pastel shop seen from the side, floor above floor.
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

## 2. The World: a Side-On 2D Shop

### A. Layout
- **Side view, no perspective.** The shop is a cross-section: we look straight at it from the street, with the front wall cut away. There is no camera tilt, no turning and no isometric angle. Everything is flat painted layers.
- **Floors stack upwards.** Each floor is a horizontal strip with a floor line people walk along, a back wall where shelves stand, and a ceiling. Floors are joined by stairs (and later a small lift). The ground floor holds the entrance, the checkouts and groceries; upper floors are bought as upgrades and each sells its own range (the 2nd floor is **Toys**). Floor list: `docs/PLAN.md`.
- **The shop grows sideways.** Buying an extension pushes the right wall out; every floor gets wider together.
- **Depth inside a floor** comes from layers, not 3D: back wall, shelves against it, the walking lane, and an optional low front row (baskets, crates, displays) that people pass behind. Characters are sorted by their lane, so nobody stands "inside" a shelf.
- **Outside:** a street strip at the bottom (pavement, delivery truck, passers-by) and sky and rooftops behind the top floor, with a gentle parallax.

### B. Camera
- **Pan and zoom only.** Drag to pan (horizontally along the shop, vertically between floors); pinch or mouse wheel to zoom, from one floor filling the screen to the whole building. Double-tap a floor to frame it.
- **Follow:** the camera eases after your character when you walk off screen, and stops at the building's edges (never shows empty space past the walls or under the street).
- **Right-click** never opens the browser menu in the game, and does nothing else.

### C. Characters (painted 2D sprites)
- **Views:** `side` (facing right; left is the mirror), `front` (facing us: idle, at the till, talking), `back` (facing the shelf: browsing, stocking). Walking is always `side`.
- **Walk:** a 4-step cycle at 8–10 drawings a second (`walk_a` → `side` idle as the passing pose → `walk_b` → passing), `0.11 s` a step scaled to walking speed.
- **60 fps rig over the drawings** (no raw two-frame flicker):
  - **Idle breathing:** `scaleY 0.985 → 1.015` with inverse `scaleX 1.01 → 0.99`.
  - **Walk hop:** a soft arc per step (`|sin(phase)| × 6%` of body height), squash on contact (`scaleY 0.94, scaleX 1.05`), stretch when passing (`scaleY 1.04, scaleX 0.97`).
  - **Lean:** ease rotation `±0.04 rad` into the walking direction.
  - **Turn:** reversing direction is a `0.12 s` damped flip (`scaleX 1 → 0.15`, swap at the narrowest, spring `0.15 → 1.04 → 1`). Turning to `front` or `back` is a quick cross-fade, not a flip.
  - **Held props** (box, basket, scanner, mop, clipboard, bulb, bag) are separate sprites on a hand point, following the body one or two frames late. **Footstep dust** puffs at each contact.
- **Fixed-canvas pivot:** every frame of a character sits on the same cell size with the pivot at bottom-centre and the same shoe baseline, so heads never jump between frames.
- **Grounding:** a soft sepia contact shadow (`rgba(90, 61, 46, 0.22)`) under every character and floor prop, on the floor line.
- **Crisp edges:** no mipmaps on character textures, alpha test `0.5`, so the brown outline stays clean with no white halo.

### D. Everything is painted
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
