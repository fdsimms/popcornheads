---
paths:
  - "shared/shake.ts"
  - "web/src/shaking.ts"
  - "phone/modules/shake/**"
  - "server/test/shake.test.ts"
---

# Shaking the phone

- **A shake throws everything on Now about** (the owner's idea, 30 December 2026, picked over only the loose popcorn, and over that and popcornheads without the scenery). A swing sends what's lying about the
  other way and rocks everybody. A few hard ones in a row (`ENOUGH`, `shared/shake.ts`) knock off hats and crabs, make everyone dizzy, and set off the scenery and what fizzes in your own hand. A scene from History does the same.
- **In the scenery, only what a shake could really do something to is set off** (`SHAKEN`; the owner's choice, 30 December 2026, over all of it): what sways, tips over, falls or fizzes, or wakes a cat. The TV, the lamps, the campfire and
  the models stay as they are. A new thing doesn't compile until it says which it is. It does what it does when it's tapped, once, so the canoe only rocks.
- **Only the phone that's shaken shows it.** Nothing is sent, it's never a hit, and nobody gets a message.
- **No popcornhead loses more than a third of its popcorn** (`SPILLS`), and only one that's in. Dizzy is only the eyes, for two seconds. How full it is and its mouth say what somebody's answer is.
- **When it counts as a swing is all in `Swings`**, and the iPhone app only passes on what its sensor says (`feel`, `phone/App.tsx`). So how hard or how often it takes can be changed without a new build. The app leaves out what's
  under `MOVES`, which has to stay well below `LEAST`. Readings are without gravity, or tilting the phone would count.
- **Apple's axes are the other way around from everyone else's** (`WAY`, `web/src/shaking.ts`), in Safari and in the app. Go by `iphone()`, not by whether it has `requestPermission`: Chrome has that as well.
- **iOS has to be asked before a website can feel anything, and only shows its message after a tap.** So until something has been felt there's "Turn on shaking" in the scenery's menu, and in Settings,
  because not everything that's on has scenery. The app never has to ask. It's only sent
  `{ shake }` when it has said that it can (`popcornheadsShakes`), because an older one would take the card down.
- **iOS would ask to undo typing when the phone is shaken**, on top of all of it. The app turns that off (`PhoneShake.keep`), and there's no setting for it outside of Swift. A website can't.
- Nothing happens with less motion turned on, under a page that's open, or while the scenery is being changed (`swung`, `web/src/toss.tsx`). The one-time tip about holding your popcornhead doesn't count as open.
