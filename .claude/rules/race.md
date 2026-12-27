---
paths:
  - "shared/race.ts"
  - "shared/run.ts"
  - "server/src/race.ts"
  - "web/src/canoe.ts"
  - "web/src/racing.tsx"
  - "web/src/raft.ts"
  - "web/src/sea.tsx"
  - "web/src/screens/Race.tsx"
  - "server/test/race.test.ts"
---

# The race to the supply drop

- **With the canoe, there's a race from the beach out to sea, to a supply drop** (`shared/race.ts`, `shared/run.ts`; the owner asked for it, 27 December 2026, and for the ocean as on the show, over the river it was
  on at first), from a button on the scenery. It's there for whoever can have the canoe (`canRace`, `server/src/race.ts`), so its episode is the canoe's, and nothing says there's a race to anyone who hasn't seen
  that. It's episode 4, which is when the race was (the owner said so, 27 December 2026). Nothing on its beach is from a later one (the crab tree is from 3), and anything new there that is has to wait by itself.
  Getting there first wins nothing, because the prize is the only thing anybody wins, and nobody gets a message: Now says who's waiting, while they wait. None of it is saved. Guests aren't in it. The demo's show has
  no scenery, so it isn't there either.
- **One person has the canoe, and everyone else is on a raft** (the owner's choice, 27 December 2026, as it is on the show, over everyone having a canoe). The canoe is faster, starts on the beach, and has a paddle
  tied together from scraps, which gets loose and comes apart (`loose` and `apart`, `Craft`) until it's tapped back together. Tapping fast hardly wears it out, and it says how many taps are left: when
  tapping fast wore it out sooner, the owner thought it was broken all the time (27 December 2026). The rafts are slow, start `AHEAD` of it, and have real paddles. Somebody else has the canoe each time
  (`whoseTurn`). Two who paddle as well as each other should both be able to win, which `server/test/race.test.ts` checks, so change how one goes only with the other in mind.
- **In a race, only somebody's own phone moves them** (`Run`), and says where they are a few times a second, as only the phone popcorn was thrown on decides whether it hit. The others smooth that out, so two phones
  are never quite the same, and whoever the server hears from first was first. Every phone makes the same sea from the race's number (`seaOf`), waves included, and the same crabs, who race whoever is there alone.
  Pretend popcornheads in it would look as if somebody was there.
- **Everybody can finish every race, however they paddle**, not at all included, and an even rhythm is faster than tapping as fast as you can. `server/test/race.test.ts` paddles out 40 times in several ways, in the
  canoe and on a raft, so run it after any change to how they go or what's in the water. Something new in the sea needs room to get past it or a way around it, or somebody is stuck there.
- **The sea is a canvas** (`web/src/sea.tsx`), the one thing here that isn't drawn by the page, because all of it moves in every frame. It's made of the same drawings as the rest (`drawn`, `web/src/raster.tsx`, turns one into a
  picture), so a new body, hat or color is right in it by itself. With less motion turned on, nothing flies out and nothing bobs, and the race is the same, waves included.
