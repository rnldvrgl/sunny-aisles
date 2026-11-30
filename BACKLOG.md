# Backlog

Each item is also a GitHub issue. Priority: **P1** next up, **P2** soon, **P3** later.

## Accounts & online (see `docs/ONLINE_PLAN.md`)

| # | Item | Priority |
| --- | --- | --- |
| 1 | **Google sign-in (Firebase Auth) on the web**: sign-in button and account chip on the title screen; sign out from the pause menu. | P1 |
| 2 | **Cloud save in Firestore**: local-first sync, upload at day end / tab hidden, "which save?" conflict prompt. | P1 |
| 3 | **Verify Firebase ID tokens in the co-op server**: guests still allowed; verified players use their account name and look. | P2 |
| 4 | **Android build with Capacitor + Google Play Games sign-in** linked to the same Firebase account. | P2 |
| 5 | **Play Games achievements & leaderboards**: map our achievements; needs server-side validation. | P3 |

## Art & feel

| # | Item | Priority |
| --- | --- | --- |
| 6 | **2D sprite fixtures**: draw shelves, fridges, tills and the pallet as sprites, so the whole shop matches the anime characters. | P1 |
| 7 | **Character animations**: mopping, carrying, scanning and waving frames; idle blink variety; more customer outfits. | P2 |
| 8 | **Cozy music & sound settings**: background music, volume sliders, separate SFX/music mute. | P2 |
| 9 | **Seasonal decor & events**: rainy days, holidays, weekly themes ("Dairy week!") with special customers. | P3 |
| 10 | **More floors/areas**: café corner, toy shop, home corner expansions. | P3 |

## Quality of life

| # | Item | Priority |
| --- | --- | --- |
| 11 | **Camera controls on mobile**: drag to look around, pinch to zoom; a "find me" button. | P2 |
| 12 | **Settings menu**: text size, reduced motion, guide on/off, language (English / Tagalog). | P2 |
| 13 | **Save slots + export/import**: several shops, plus a backup file download. | P3 |
| 14 | **Co-op reconnect**: rejoin the same room after a dropped connection; host hand-off. | P2 |

## Engineering

| # | Item | Priority |
| --- | --- | --- |
| 15 | **Automated tests in the repo**: move the headless sim tests into `test/`, add a browser smoke test (Playwright), and run them in GitHub Actions. | P1 |
| 16 | **Performance pass on phones**: profile frame rate, cap texture caches, lower shadow quality on weak devices. | P2 |
| 17 | **Balancing pass with real players**: XP pace, prices in pesos, wages vs income, star targets. | P2 |
