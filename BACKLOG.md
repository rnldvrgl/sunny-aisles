# Backlog

Each item is also a GitHub issue. Priority: **P1** next up, **P2** soon, **P3** later.

## Accounts & online (see `docs/ONLINE_PLAN.md`)

| Issue | Item | Priority |
| --- | --- | --- |
| [#2](https://github.com/rnldvrgl/sunny-aisles/issues/2) | **Google sign-in (Firebase Auth) on the web**: sign-in button and account chip on the title screen; sign out from the pause menu. | P1 |
| [#3](https://github.com/rnldvrgl/sunny-aisles/issues/3) | **Cloud save in Firestore**: local-first sync, upload at day end / tab hidden, "which save?" conflict prompt. | P1 |
| [#4](https://github.com/rnldvrgl/sunny-aisles/issues/4) | **Verify Firebase ID tokens in the co-op server**: guests still allowed; verified players use their account name and look. | P2 |
| [#5](https://github.com/rnldvrgl/sunny-aisles/issues/5) | **Android build with Capacitor + Google Play Games sign-in** linked to the same Firebase account. | P2 |
| [#6](https://github.com/rnldvrgl/sunny-aisles/issues/6) | **Play Games achievements & leaderboards**: map our achievements; needs server-side validation. | P3 |

## Art & feel

| Issue | Item | Priority |
| --- | --- | --- |
| [#7](https://github.com/rnldvrgl/sunny-aisles/issues/7) | **2D sprite fixtures**: draw shelves, fridges, tills and the pallet as sprites, so the whole shop matches the anime characters. | P1 |
| [#8](https://github.com/rnldvrgl/sunny-aisles/issues/8) | **Character animations**: mopping, carrying, scanning and waving frames; idle blink variety; more customer outfits. | P2 |
| [#9](https://github.com/rnldvrgl/sunny-aisles/issues/9) | **Cozy music & sound settings**: background music, volume sliders, separate SFX/music mute. | P2 |
| [#10](https://github.com/rnldvrgl/sunny-aisles/issues/10) | **Seasonal decor & events**: rainy days, holidays, weekly themes ("Dairy week!") with special customers. | P3 |
| [#11](https://github.com/rnldvrgl/sunny-aisles/issues/11) | **More floors/areas**: café corner, toy shop, home corner expansions. | P3 |

## Quality of life

| Issue | Item | Priority |
| --- | --- | --- |
| [#12](https://github.com/rnldvrgl/sunny-aisles/issues/12) | **Camera controls on mobile**: drag to look around, pinch to zoom; a "find me" button. | P2 |
| [#13](https://github.com/rnldvrgl/sunny-aisles/issues/13) | **Settings menu**: text size, reduced motion, guide on/off, language (English / Tagalog). | P2 |
| [#14](https://github.com/rnldvrgl/sunny-aisles/issues/14) | **Save slots + export/import**: several shops, plus a backup file download. | P3 |
| [#15](https://github.com/rnldvrgl/sunny-aisles/issues/15) | **Co-op reconnect**: rejoin the same room after a dropped connection; host hand-off. | P2 |

## Engineering

| Issue | Item | Priority |
| --- | --- | --- |
| [#16](https://github.com/rnldvrgl/sunny-aisles/issues/16) | ~~**Automated tests in the repo**~~ ✅ Done in M0: seeded sim tests in `test/`, Playwright smoke tests in `e2e/`, GitHub Actions. | — |
| [#17](https://github.com/rnldvrgl/sunny-aisles/issues/17) | **Performance pass on phones**: profile frame rate, cap texture caches, lower shadow quality on weak devices. The `?debug` overlay (M0) shows fps and draw calls; an empty shop already uses ~164 draw calls. | P1 |
| [#18](https://github.com/rnldvrgl/sunny-aisles/issues/18) | **Balancing pass with real players**: XP pace, prices in pesos, wages vs income, star targets. | P2 |
