---
paths:
  - "phone/**"
  - "server/src/push.ts"
  - "web/src/push.ts"
  - "shared/buzz.ts"
  - "server/src/apple.ts"
  - "server/src/cards.ts"
  - "web/src/buzz.ts"
  - "web/src/phone.ts"
  - "server/test/buzz.test.ts"
  - "server/test/cards.test.ts"
  - ".github/workflows/ios.yml"
---

# The iPhone app

- **What's on the Lock Screen card is written by the server** (`server/src/cards.ts`), words, colors and all, and the iPhone app (`phone/`) only draws it: everyone's
  boxes in a front row along the bottom (the owner's choice, 27 December 2026, over the night's ticket). Anyone who picks up the phone can read it, so nothing about votes, or what
  anyone said, goes on it. A change tells the cards by going through `tellAll` (`app.ts`). Only a new countdown wakes the phone up. Its times are the server's, in seconds, and
  the app turns them into the phone's own. The card's key does what its button says and nothing else.
- **`Card` (`cards.ts`) and `phone/modules/card/ios/Card.swift` have to fit exactly**, or Apple drops the update and nobody is told. `server/test/cards.test.ts` keeps what the
  server sends in `phone/check/cards.json`, and a Mac reads it with the Swift after every change to it (`.github/workflows/ios.yml`). That's also the only place the Swift is
  compiled, so look at the pictures it takes before you say a change to the card works. A phone keeps the app it has when the server changes, so add a field as optional, and don't take one away.
- **What buzzes in the iPhone app, and how, is `shared/buzz.ts`** (the owner's choice, 27 December 2026): popcorn that hits your own box on Now, a hat that you knock off or lose, the last three
  seconds of a countdown and its start, a tap on what a box is holding, on the phone it was tapped on, what opens when a finger holds a message or your box, and your own reaction as it lands, each in its own way (`REACTION_FEELS`). What others say or throw during a show doesn't. The
  app only plays the one tap it's sent, so changing any of it needs no new build. A new trick or item to pass around needs a feel there. An app from before it could buzz takes every message
  for the card and would take that down, so whatever else the site ever sends has to wait until the app says it can (`popcornheadsBuzzes`, `phone/App.tsx`).
- **The iPhone app has notifications of its own** (the owner's choice, 27 December 2026, over only having them on the Home Screen). They go through Apple (`notify`, `apple.ts`), and a device is an address in `iphones`
  instead of a row in `push_devices`. `pushTo` (`notices.ts`) sends to both kinds, so nothing else has to know which somebody has. The page one opens goes in `body`, beside `aps`, because that's the only part Expo hands over.
  Whether they're on is kept by the site (`popcornheads-push-app`, `web/src/push.ts`), because iOS goes on allowing them after somebody turns them off in Settings here. The app says that it can show them with `popcornheadsNotifies`.
