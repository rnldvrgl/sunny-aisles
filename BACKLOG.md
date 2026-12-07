# Backlog & plan

Mirrors the open GitHub issues (P1 next, P2 soon, P3 later). Ideas from reference screenshots are written as our own features.

## Plan

**Since 2026-12-04: look and play like *Fresh Today: Cozy Supermarket*.** Matte toon 3D under a fixed tilted
camera, no walking keeper (tap a thing to use it), shelf rows across the depth, floors as rooms, tills bought
by the player (up to 4, any floor), and a move to **TanStack Start**. The steps, status, decisions and open
questions are in [docs/PLAN.md](docs/PLAN.md); the visual rules in [docs/DESIGN_RULES.md](docs/DESIGN_RULES.md);
the art still needed in [docs/ART_REQUESTS.md](docs/ART_REQUESTS.md).

- **Status (2026-12-05):** PLAN steps 0–4 done; step 5 (matte toon 3D) 5a/5b done in `db23d3c`, 5c polish next;
  then step 6 (TanStack Start), 7 (floors as rooms), 8 (the Fresh Today day), 9 (stockroom cellar),
  10 (growing sideways), 11 (content), 12 (guard and thief), 13 (clean-up). All on `dev`, draft PR #40.
- **Covered by the plan:** #7 and #8 (toon 3D people, step 5), #17 (performance, step 5), #19 (React UI, step 6),
  #11 (floors, step 7), #21 (cellar, step 9), #23 (guard, step 12).

History:

- **M0 foundations:** seeded sim, tests, CI (PR #25).
- **M1 visuals:** soft 3D chibis and pastel sets (#7), React + shadcn UI (#19, draft PR #26).
- **Gameplay polish:** merged to main on 2026-12-02 (PR #27): truck + delivery person, tap-to-stock, scan into a 3D bag, card terminal and register drawer, drag-the-money till count, jobs, product sizes, growing shop, turnable shelves, editable shelf names, basket pick-up and return, mop cleaning, 3D spills/footprints/trash, stockroom racks, painted product and character art (3D-rendered girl and staff). Draft PR #26 (React) now needs to be rebased onto main; PR #25 (M0) is still open.
- **Art still to come (#8):** 3D-rendered boy (8 views + walk), 3D customers (grandma and mum without cart/basket), girl walk frames, staff holding their props.
- **M2:** shop depth (#21), shop identity (#22), visitors (#23), Today panel (#28), phone orders (#29), regulars (#30), product album (#31), staff traits (#32), vending (#34), weighing scale (#36).
- **Saving online (next):** email sign-in + cloud save (#37, #3), then Google sign-in (#2).
- **M3:** home upstairs (#24); co-op accounts and Android (#4 to #6).

## P1

| Issue | Item |
| --- | --- |
| [#37](https://github.com/rnldvrgl/sunny-aisles/issues/37) | Email sign-in + cloud save so the game is kept online |
| [#3](https://github.com/rnldvrgl/sunny-aisles/issues/3) | Cloud save in Firestore (local-first sync) |
| [#7](https://github.com/rnldvrgl/sunny-aisles/issues/7) | Soft matte 3D characters and pastel sets in the game |
| [#8](https://github.com/rnldvrgl/sunny-aisles/issues/8) | Character animations and customer outfits (3D chibis); girl and staff done, boy and customers still 2D |
| [#16](https://github.com/rnldvrgl/sunny-aisles/issues/16) | Automated tests in the repo + GitHub Actions |
| [#17](https://github.com/rnldvrgl/sunny-aisles/issues/17) | Performance pass on phones |
| [#19](https://github.com/rnldvrgl/sunny-aisles/issues/19) | Move the rest of the UI to React + shadcn |
| [#28](https://github.com/rnldvrgl/sunny-aisles/issues/28) | "Today" panel |
| [#29](https://github.com/rnldvrgl/sunny-aisles/issues/29) | Phone orders |

## P2

| Issue | Item |
| --- | --- |
| [#2](https://github.com/rnldvrgl/sunny-aisles/issues/2) | Google sign-in (Firebase Auth) on the web |
| [#4](https://github.com/rnldvrgl/sunny-aisles/issues/4) | Verify Firebase ID tokens in the co-op server |
| [#9](https://github.com/rnldvrgl/sunny-aisles/issues/9) | Cozy music and sound settings |
| [#13](https://github.com/rnldvrgl/sunny-aisles/issues/13) | Settings menu (text size, reduced motion, guide, language) |
| [#15](https://github.com/rnldvrgl/sunny-aisles/issues/15) | Co-op reconnect and host hand-off |
| [#18](https://github.com/rnldvrgl/sunny-aisles/issues/18) | Balancing pass with real players |
| [#20](https://github.com/rnldvrgl/sunny-aisles/issues/20) | Till follow-ups: customer hands over card/cash in 3D |
| [#21](https://github.com/rnldvrgl/sunny-aisles/issues/21) | M2 shop depth: cellar stockroom, Buyer reorder settings, Personal Care, freezers |
| [#22](https://github.com/rnldvrgl/sunny-aisles/issues/22) | M2 shop identity: till names, sign logo, floor-plan view (shelf names done) |
| [#30](https://github.com/rnldvrgl/sunny-aisles/issues/30) | Regulars' profiles & letters |
| [#31](https://github.com/rnldvrgl/sunny-aisles/issues/31) | Product album & medals |
| [#32](https://github.com/rnldvrgl/sunny-aisles/issues/32) | Staff traits & wardrobe |
| [#34](https://github.com/rnldvrgl/sunny-aisles/issues/34) | Vending machines |
| [#36](https://github.com/rnldvrgl/sunny-aisles/issues/36) | Weighing scale for produce |
| [#39](https://github.com/rnldvrgl/sunny-aisles/issues/39) | Co-op browser test sometimes hangs locally (Windows, software WebGL) |

## P3

| Issue | Item |
| --- | --- |
| [#5](https://github.com/rnldvrgl/sunny-aisles/issues/5) | Android build with Capacitor + Google Play Games sign-in |
| [#6](https://github.com/rnldvrgl/sunny-aisles/issues/6) | Play Games achievements and leaderboards |
| [#10](https://github.com/rnldvrgl/sunny-aisles/issues/10) | Seasonal decor and events |
| [#11](https://github.com/rnldvrgl/sunny-aisles/issues/11) | More floors and areas (café, toy shop, home corner) |
| [#14](https://github.com/rnldvrgl/sunny-aisles/issues/14) | Save slots and export/import |
| [#23](https://github.com/rnldvrgl/sunny-aisles/issues/23) | M2 visitors: security guard, gentle shoplifters, dog customers |
| [#24](https://github.com/rnldvrgl/sunny-aisles/issues/24) | M3 home upstairs |
| [#33](https://github.com/rnldvrgl/sunny-aisles/issues/33) | Shop diary |
