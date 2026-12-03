# Sunny Aisles — 2.5D Visual, Animation & UI Design Rules

All 2.5D world rendering, character sprites, props, UI, and HUD changes in **Sunny Aisles** must strictly follow this design system. Never introduce generic SaaS/Tailwind aesthetics, harsh drop shadows, sharp corners, or ungrounded paper-flipping cutouts.

---

## 1. Visual Identity & Color Tokens
- **Mood:** Warm, tactile, picture-book 2.5D cozy supermarket (HD-2D / Paper Mario / Unpacking aesthetic: soft clay / vinyl-toy characters, pre-rendered as sprites, and `#5A3D2E`-outlined painted items, standing inside a warm pastel isometric 3D shop).
- **Primary Outline / Ink Color:** `#5A3D2E` (Warm Dark Brown). Painted items, currency, icons, and UI card borders use warm brown ink (characters are clay renders with no outline; see §2.D) (`3–4 px` at `256 px` sprite scale)—never pure black (`#000000`).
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

## 2. 2.5D World & Character Rendering Rules (HD-2D Billboard System)

### A. 4-Diagonal Screen-Space Facing
Because the supermarket camera is angled isometrically, movement travels along screen diagonals. Characters must support **4 diagonal facings** (`bottom-right`, `bottom-left`, `top-right`, `top-left`) resolved relative to the camera:
- **Base Drawn Angles:**
  - `front_right` (3/4 front facing right) → **Bottom-Right** (`forwardDot <= 0, rightDot >= 0`).
  - `front_left` → horizontal mirror (`scale.x = -1`) of `front_right` → **Bottom-Left** (`forwardDot <= 0, rightDot < 0`).
  - `back_right` (3/4 back facing right) → **Top-Right** (`forwardDot > 0, rightDot >= 0`).
  - `back_left` → horizontal mirror (`scale.x = -1`) of `back_right` → **Top-Left** (`forwardDot > 0, rightDot < 0`).
- **Camera-Relative Projection:** Project `(facingX, facingZ)` onto the camera's horizontal `camForward` and `camRight` vectors so camera rotation/panning keeps facings accurate.
- **Facing Hysteresis:** Apply a deadzone (`dotThreshold = 0.08`) before switching facings so characters moving near a diagonal boundary never flicker.

### B. Anti-Flipping Motion Pipeline (Decoupled Sprite FPS vs. 60 FPS Rig)
Never rely on raw 2-frame texture swaps or instant `scale.x = -1` snaps—layer 60 FPS procedural spring motion over low-FPS sprite frames:
1. **4-Step Walk Sequence (Using 3 Drawings):** Run sprite texture frames at **8–10 FPS** (`stepDuration = 0.11s`, scaled to walk speed) in a 4-step passing loop: `walk_a` → `idle` (passing pose) → `walk_b` → `idle` (passing pose).
2. **Fixed-Canvas Pivot Alignment:** Pad every frame of a character onto an identical fixed cell size (e.g., `256×256 px`) with the anchor pivot at bottom-center `(0.5, 0.0)` and identical shoe baseline so heads never jitter left/right across frames.
3. **60 FPS Squash, Stretch & Arc:**
   - **Idle Breathing:** Gentle sine wave on `scaleY` (`0.985 → 1.015`) with inverse `scaleX` (`1.01 → 0.99`).
   - **Walk Hop & Impact:** Parabolic vertical arc (`Math.abs(Math.sin(walkPhase)) * 0.06` world units) with foot-plant squash (`scaleY = 0.94, scaleX = 1.05`) on `walk_a`/`walk_b` and apex stretch (`scaleY = 1.04, scaleX = 0.97`) on `idle`.
   - **Forward Lean:** Ease `rotation.z` (`±0.04 rad` / `±2.5°`) into the horizontal movement direction.
4. **Damped "Paper Turn" Flip (`0.12s`):** When flipping left/right, tween `scale.x` from `1.0 → 0.15` over `0.06s`, swap the horizontal flip at the narrowest point, and spring back `0.15 → 1.04 → 1.0` over `0.06s`.
5. **Detached Held Props & Footstep Dust:** Render held items (boxes, baskets, scanners, mops) as child sprites slightly forward in Z (`+0.02`) with a `1–2 frame` spring bobbing lag, and emit tiny fading dust puffs at the shoes on each step impact.

### C. Upright Cylindrical Billboarding & Grounding
- **Cylindrical Y-Axis Lock:** Rotate sprite quads around the **Y-axis only** (`mesh.rotation.y = camera.rotation.y`) so sprites never tilt backward toward the floor.
- **Contact Shadow Blob:** Render a soft dark-sepia oval shadow (`rgba(90, 61, 46, 0.22)`) flat on the floor (`y = 0.005`) directly beneath every character and floor prop.
- **Crisp Edges:** Use `alphaTest: 0.5` and disable mipmaps (`generateMipmaps = false`, `minFilter = THREE.LinearFilter`) on high-res character textures so edges stay crisp without white halos.

### D. 3D Architecture vs. 2D Sprites
- **3D Structural Shell:** Floors, walls, glass doors, shelves, fridges, checkout counters, and outdoor fixtures remain low-poly soft-matte 3D geometry.
- **Characters: pre-rendered 3D sprites.** Players, customers, staff and the shop cat are soft clay / vinyl-toy figures rendered to sprite frames with **no outlines** (matte, soft studio light from the upper left, no cast shadow in the frame), sliced into the atlas and shown as upright Y-locked billboards with the rig above. Not real-time skeletal meshes, and not flat outlined drawings. Held props that a character carries (box, basket, mop, scanner, clipboard, bulb, bag) are clay too.
- **2D Surface & UI Assets:** Loose products on shelves/belts/bags, Philippine currency (`₱1000`–`25¢`), and UI/Build catalogue thumbnails use the `#5A3D2E`-outlined painted sprite atlas.

---

## 3. Typography, HUD Safe Zones & Components
- **Font:** Rounded geometric sans-serif (`Nunito`, `Quicksand`, `Fredoka`) with `font-variant-numeric: tabular-nums` on all currency (`₱19,408.00`) and counters (`0/20`).
- **Z-Index Stack:** `z-world-label: 5` < `z-hud: 20` < `z-modal-backdrop: 40` < `z-modal: 50`.
- **HUD Safe Zones (`12px` edge margin):**
  - **Top-Left:** Pause button + Star Level bar + `NEXT GOAL` card (`max-width: 240px`).
  - **Top-Center:** `Day · Status` pill + primary phase button (`End the day` / `Open shop`) + customer counter bar underneath.
  - **Top-Right:** Peso wallet pill + `0/20` box capacity pill stacked right-aligned.
  - **Mid-Left Vertical Rail:** `Goals`, `Today`, `Mail` tiles (`top >= 135px`). World-space stockroom pills (`Stockroom / 20 boxes`) must stay anchored in 3D world space below `z-hud` and never collide with the left rail.
  - **Bottom Docks:** `Till` & `Wholesaler` (bottom-left); `Staff`, `Notebook`, `Build` (bottom-right) with `Closing jobs` stacked above (`bottom: 96px`).
- **Modals:** `#FFF7EE` cream card, `3px solid #5A3D2E` border, `border-radius: 20px`, `#6AAFE6` header bar with coral `×` button, folder tabs, and a **fixed padded footer bar** so bottom status text (`11/50 goals complete`) never clips.
