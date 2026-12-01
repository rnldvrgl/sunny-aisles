# Backlog

Each item is also a GitHub issue. Priority: **P1** next up, **P2** soon, **P3** later. Milestones (M0–M6) are described in `CHANGELOG.md` as they land.

## Done recently (not yet merged to `main`)

- **M0 foundations** (branch `m0-foundations`): seeded random numbers and save v6, sim tests, Playwright smoke tests, GitHub Actions, `?debug` overlay, Docker image (#16).
- **M1 so far** (branch `m1-visuals`):
  - Camera drag-to-pan and pinch/wheel zoom (most of #12).
  - Lola's guide blocks taps outside her spotlight.
  - Vite build, TypeScript (strict) for the rules, server and tests.
  - React + Tailwind + shadcn UI: the top bar, docks, goal card, morning jobs, and the new till screen.
  - Real-life checkout:
    - Scanning drops items into the bag; no separate packing step.
    - The change due is always shown.
    - A cash drawer of drawn ₱ notes and coins, with a change tray and a counted-vs-due meter.
    - Save v7.
  - One drawn icon set.
  - Fixes: open doorway, characters no longer sink into walls, long till lines no longer stack.

## Art & feel

| Issue | Item | Priority |
| --- | --- | --- |
| [#7](https://github.com/rnldvrgl/sunny-aisles/issues/7) | **Soft matte 3D characters and pastel sets in the game**: write `docs/ART_DIRECTION.md`, then swap the sprite characters for the 3D chibis from `/style-test.html` and rebuild fixtures as merged soft sets. (Replaces the old "2D sprite fixtures" plan.) | P1 |
| [#8](https://github.com/rnldvrgl/sunny-aisles/issues/8) | **Character animations and outfits**: idle/blink, walk, carry, scan, mop and wave exist on the 3D chibi; use them in the game and add more customer outfits. | P1 |
| [#20](https://github.com/rnldvrgl/sunny-aisles/issues/20) | **Till follow-ups**: the customer holds out the card or cash in 3D; drop the 3D counter's duplicate register screen; a paper bag on the counter that fills. | P2 |
| [#9](https://github.com/rnldvrgl/sunny-aisles/issues/9) | **Cozy music & sound settings**: background music, volume sliders, separate SFX/music mute. | P2 |
| [#10](https://github.com/rnldvrgl/sunny-aisles/issues/10) | **Seasonal decor & events**: rainy days, holidays, weekly themes ("Dairy week!") with special customers. | P3 |
| [#11](https://github.com/rnldvrgl/sunny-aisles/issues/11) | **More floors/areas**: café corner, toy shop, home corner expansions. | P3 |

## UI and quality of life

| Issue | Item | Priority |
| --- | --- | --- |
| [#19](https://github.com/rnldvrgl/sunny-aisles/issues/19) | **Move the rest of the UI to React + shadcn**: Wholesaler, Missions, Mail, Notebook, Staff, Stockroom, shelf close-up, Build mode, title and creator, pause, end-of-day receipt, Lola's guide. Then delete the old styles. | P1 |
| [#12](https://github.com/rnldvrgl/sunny-aisles/issues/12) | **Camera controls**: pan and zoom are done; a "find me" button is left. | P2 |
| [#13](https://github.com/rnldvrgl/sunny-aisles/issues/13) | **Settings menu**: text size, reduced motion, guide on/off, language (English / Tagalog). | P2 |
| [#14](https://github.com/rnldvrgl/sunny-aisles/issues/14) | **Save slots + export/import**: several shops, plus a backup file download. | P3 |

## Shop depth (M2) and home (M3)

| Issue | Item | Priority |
| --- | --- | --- |
| [#21](https://github.com/rnldvrgl/sunny-aisles/issues/21) | **Shop depth**: cellar stockroom with bays, Buyer reorder settings, Personal Care license, large freezers, `docs/BALANCE.md`. | P2 |
| [#22](https://github.com/rnldvrgl/sunny-aisles/issues/22) | **Shop identity**: shelf and till names, a sign logo, a floor-plan view. | P2 |
| [#23](https://github.com/rnldvrgl/sunny-aisles/issues/23) | **Visitors**: security guard and gentle shoplifters, dog customers, no level cap and quest chains. | P3 |
| [#24](https://github.com/rnldvrgl/sunny-aisles/issues/24) | **Home upstairs**: decoratable apartment, about 10 expansions, rested buff, routines. | P3 |

## Accounts & online (see `docs/ONLINE_PLAN.md`)

| Issue | Item | Priority |
| --- | --- | --- |
| [#15](https://github.com/rnldvrgl/sunny-aisles/issues/15) | **Co-op reconnect and host hand-off** (part of the M4 server-authoritative co-op work). | P2 |
| [#2](https://github.com/rnldvrgl/sunny-aisles/issues/2) | **Google sign-in (Firebase Auth) on the web**: sign-in button and account chip on the title screen; sign out from the pause menu. | P2 |
| [#3](https://github.com/rnldvrgl/sunny-aisles/issues/3) | **Cloud save in Firestore**: local-first sync, upload at day end / tab hidden, "which save?" conflict prompt. | P2 |
| [#4](https://github.com/rnldvrgl/sunny-aisles/issues/4) | **Verify Firebase ID tokens in the co-op server**: guests still allowed; verified players use their account name and look. | P2 |
| [#5](https://github.com/rnldvrgl/sunny-aisles/issues/5) | **Android build with Capacitor + Google Play Games sign-in** linked to the same Firebase account. | P3 |
| [#6](https://github.com/rnldvrgl/sunny-aisles/issues/6) | **Play Games achievements & leaderboards**: map our achievements; needs server-side validation. | P3 |

## Engineering

| Issue | Item | Priority |
| --- | --- | --- |
| [#17](https://github.com/rnldvrgl/sunny-aisles/issues/17) | **Performance pass on phones**: the current empty shop uses ~164 draw calls; the soft 3D style test runs a shop corner in 14–17. Merge static meshes, blob shadows, texture caps. `?debug` shows the numbers. | P1 |
| [#18](https://github.com/rnldvrgl/sunny-aisles/issues/18) | **Balancing pass with real players**: XP pace, prices in pesos, wages vs income, star targets. | P2 |
| [#16](https://github.com/rnldvrgl/sunny-aisles/issues/16) | ~~**Automated tests + CI**~~: done in M0; closes when M0 merges. | — |
