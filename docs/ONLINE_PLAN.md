# Plan: accounts, cloud saves and store login (Firebase)

Status: **planned, not built yet**. Today the game saves only in the browser (`localStorage`), and co-op rooms live in the Node server's memory.

## Goals

1. **Sign in with Google** on the web, so progress follows the player to any browser or device.
2. **Cloud save** that works offline-first: the game keeps saving locally, and syncs when signed in.
3. **Play Store build** later, with **Google Play Games** sign-in on Android linked to the same account.
4. Co-op stays on our Node WebSocket server, which will verify who is connected.

## Stack

| Piece | Choice | Why |
| --- | --- | --- |
| Accounts | Firebase Authentication (Google provider; Play Games provider on Android) | One account across web and Android; free tier |
| Database | Cloud Firestore | Simple document per player; offline cache; security rules |
| Web hosting | Firebase Hosting or the current Node server | Either works; static files only |
| Co-op | Existing Node server, self-hosted in Docker (see README) or on any Node host with WebSockets | Needs WebSockets; verifies Firebase ID tokens with the Admin SDK |
| Android | Capacitor wrapper around the web game | Reuses all the code; adds native Play Games sign-in |

## Data model (Firestore)

```
users/{uid}
  displayName, photoURL, createdAt, lastSeen
  look        { skin, hair, hairColor, eye, shirt, apron, acc }
  settings    { muted, coachOff }

saves/{uid}
  v           save format version (currently 6; old saves are upgraded by migrate() in shared/sim.ts)
  updatedAt   server timestamp
  device      short device label ("Chrome on Windows")
  summary     { day, level, money, shopName }      shown in the "which save?" prompt
  state       the serialized game (string, today ~20–60 KB; Firestore's limit is 1 MB)
```

One save slot per player at first. Multiple slots can become `saves/{uid}/slots/{slotId}`.

### Security rules (first version)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
    match /saves/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow write: if request.auth != null && request.auth.uid == uid
                   && request.resource.data.state is string
                   && request.resource.data.state.size() < 900000;
    }
  }
}
```

## How syncing works

- **Signed out:** exactly like today (local only).
- **Sign in:** load `saves/{uid}`.
  - If there is no cloud save, upload the local one.
  - If both exist and differ, ask: *"Keep the cloud save (Day 12, Level 6) or this device's save (Day 9, Level 5)?"*
- **While playing:** keep saving locally every 5 s as now. Push to the cloud at the end of each day, when the tab is hidden, and at most once a minute. That fits easily in the free tier (20k writes/day).
- **Offline:** Firestore's offline cache queues the write; local play never waits on the network.

## Co-op with accounts

- The client sends its Firebase ID token in the `create`/`join` message.
- The server verifies it with `firebase-admin` (`verifyIdToken`) and uses the `uid` for the player's name and look.
- Guests (no account) can still join; they just don't get a verified badge.
- Later: persist rooms in Firestore so a host can reopen a shared shop.

## Play Store

1. Wrap the game with **Capacitor** (Android project, same web code).
2. Create the app in **Play Console**, then set up **Play Games Services v2** and link the Firebase project. You'll need the SHA-1 fingerprints of the debug and release keys and an OAuth client.
3. Sign in with Play Games natively, then exchange the server auth code for a Firebase credential (`PlayGamesAuthProvider`). Web players and Android players share the same `users/{uid}` if they link Google.
4. Later options: Play Games achievements (map our 22 achievements) and cloud save conflicts shown with the native UI.

## What you'll need to set up (one time)

- A Firebase project (free Spark plan), with Google enabled under Authentication → Sign-in method.
- Authorized domains: `localhost` plus wherever the game is hosted.
- The web config (apiKey, authDomain, projectId…) in `public/firebase-config.js`. These keys are not secret, but restrict the API key to our domains in Google Cloud.
- For co-op token checks: a service account key on the server (an environment variable, **never committed**).
- For Android: a Play Console developer account and an upload key.

## Build order

1. Google sign-in button and account chip on the title screen (web).
2. Cloud save with the conflict prompt.
3. Server-side token verification for co-op.
4. Capacitor Android build and Play Games sign-in.
5. Play Games achievements and leaderboards (needs server-side validation to stop cheating, since solo games run on the client).
