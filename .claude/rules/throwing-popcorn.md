---
paths:
  - "shared/bubbly.ts"
  - "shared/crabs.ts"
  - "shared/fire.ts"
  - "shared/hat.ts"
  - "shared/idle.ts"
  - "shared/paris.ts"
  - "shared/pile.ts"
  - "shared/thrown.ts"
  - "shared/tools.ts"
  - "shared/toss.ts"
  - "shared/toucan.ts"
  - "shared/tricks.ts"
  - "server/src/tossing.ts"
  - "web/src/fire.ts"
  - "web/src/fireArt.ts"
  - "web/src/frog.tsx"
  - "web/src/fun.tsx"
  - "web/src/gull.tsx"
  - "web/src/holding.tsx"
  - "web/src/idle.ts"
  - "web/src/lights.tsx"
  - "web/src/moves.ts"
  - "web/src/parisAir.tsx"
  - "web/src/pigeon.tsx"
  - "web/src/props.tsx"
  - "web/src/throwing.tsx"
  - "web/src/thrown.ts"
  - "web/src/toolArt.ts"
  - "web/src/tools.tsx"
  - "web/src/toss.tsx"
  - "web/src/toucan.tsx"
  - "web/src/vacuum.tsx"
  - "server/test/fire.test.ts"
  - "server/test/hits.test.ts"
  - "server/test/idle.test.ts"
  - "server/test/paris.test.ts"
  - "server/test/tools.test.ts"
  - "server/test/toss.test.ts"
  - "server/test/toucan.test.ts"
  - "server/test/tricks.test.ts"
---

# Popcorn, hats, tools and what's in a hand on Now

- **Popcorn on Now can be pulled off and thrown** (`Tossing` and `TossBox`, `web/src/toss.tsx`). It never changes an answer or what a box says, and nobody
  gets a message about it. What moves and where it lands is `shared/toss.ts` and `shared/pile.ts`, which know nothing of the page, so
  `server/test/toss.test.ts` can throw it about at random and check that none is left hanging in the air. Run that after any change to them, or to a
  shape in `shared/outfit.ts`, which is where the pieces of a full box are.
- **Nothing lands on top of a card** (the owner's choice, 2 January 2027, over the ticket on Now and the sign-in form in a wide window catching popcorn, hats,
  crabs and what comes off things). It all falls past to the bottom of the page.
- **Popcorn is live between phones** (`shared/thrown.ts`; `web/src/thrown.ts`, `server/src/tossing.ts`). Only the phone it was thrown on decides whether it
  hit, and says how it was going when it did. The others play that throw again from box to box (`replay`, `shared/toss.ts`), because no two screens are the
  same size, and what they play never counts as a hit. A blade or an umbrella that's up blocks popcorn for everyone, so a throw can come with `blocked`
  instead, and then it's played as blocked and nothing is saved. A hit is saved as well, up to `MOST_WAITING`, and stays until it has landed on that person's
  own screen, so nothing is lost when they're away or their box is out of view. Nothing says who has the app open: only throwing, using a tool on somebody, tapping what they're
  holding, or waiting at the beach for a race, shows it.
  No message says who hit you: seeing it land is all there is, also with less motion turned on, where it only buzzes (the owner's choice, 30 December 2026,
  over a message with an OK button).
  A guest is sent it and can throw only on their own night. They have no Now for a hit to wait on, so what hits them is never saved.
- **A piece in a hand goes in front of every box when it's moved slowly, and hits the first one it comes to when it's swung** (`swing`, `SWING`, `shared/toss.ts`).
  By the time a finger lets go of a hard throw it's already past who it was meant for, so waiting for that sends popcorn straight through people. A test
  throw has to travel there too, a little each frame, as `throwFrom` in `toss.test.ts` does. Something new that popcorn can meet has to be asked about in
  `swing` as well as in `fly`, or a hard throw goes through it.
- **A hat wobbles when popcorn hits it, and a hard throw knocks it off for a few seconds** (`shared/hat.ts`), only on Now. A new hat that sits on top of the
  popcorn needs its size (`sits`, `shared/outfit.ts`), and `tied` when part of it hangs down over the box, or popcorn goes straight past it. Ears, horns and
  anything else that's part of the box have neither. A hat can't be picked up, because it would get in the way of the popcorn under it, and it mustn't keep
  popcorn out of the box. An animal `hops`: it goes back on its own legs, so its drawing needs every way it holds itself (`poseOf`), as the frog's does. A bird `flies`: it never
  lands, and flies back a moment after it's knocked off, a few feathers short.
  What's off, hats and crabs alike, lands on the popcorn that's lying about as well as on the tabs (`under`, `shared/hat.ts`), so it's drawn in front of it.
  The hand vacuum takes in any hat it comes near, on its box or off it, and keeps it until it's let go of. Then the hat is spat out and goes back on by itself, so
  nobody loses one (`goIn` and `spit`, `shared/hat.ts`). One on a box holds on for a moment first, and one that's `tied` only tips and shakes. Crabs stay out of it.
  When the hand vacuum comes near an animal that hops, on its box or off it, it's pulled in and hangs from the rim until the vacuum is let go of or swung hard (`hang`,
  `shared/hat.ts`; the owner's choice, 27 December 2026). So its drawing also needs arms that reach up (`cling`), and its hands are drawn on the vacuum.
  It has to look like it's having fun on a swing. With wide eyes, a scream, shaking and stretched arms it looked like it was being sucked in and about to
  die, which the owner didn't want. A pigeon flies away from it instead, as fast as it can, and the vacuum is just as strong, so it stays where it is (`flee`; the owner's choice,
  28 December 2026, over hanging from it as well).
- **Now has a tray of tools behind the tabs: a vacuum, a scoop, a duster and a paddle, in the jungle a ferro rod, and in Paris champagne** (`web/src/tools.tsx`, drawn in `toolArt.ts` and `vacuum.tsx`; what they do to
  popcorn and people is in `shared/toss.ts`, and their sizes and what's in the scoop in `shared/tools.ts`). It's the owner's choice, 27 December 2026, over a vacuum that came
  out when there was a mess and went away again: a tool is always there and never in the way. Closed, only the tray's pull shows, and beside it the end of the last tool that was
  used. That corner is a ledge (`Room.tray`): popcorn, hats and crabs that land on it stay there (the owner's choice, 29 December 2026, over them
  rolling off to the left, over tumbling off, and over moving the pull into the tabs). With a mess that's the vacuum, which stays in the corner and wags (over climbing out onto the floor). The pages for getting in have no tray, only the
  vacuum, which comes to the corner once somebody has pulled off some popcorn and then stays, or it would be over the form. With the scenery over the full screen, the ground
  goes on below everyone (`--ledge`, `styles.css`), so none of it is over somebody's box, and it stays above the bar at the bottom of an iPhone (`--below`). Loose popcorn never lies behind any of it, and lies on top of the tabs without
  hanging over them (`low`, `shared/toss.ts`).
  There it's a toolbox instead of the pull (`.crate`), because with no tabs to stick out from behind, the pull was a dark block standing by itself. Everyone moves up when it's opened.
- **What's from a show is under that show's name, in the tray and in what you can hold** (`toolsBySet`, `shared/tools.ts`; `offeredBySet`; `Tag` and `Strip`, `web/src/titles.tsx`; the
  owner's choice, 27 December 2026, over a badge on each thing and over the show's name in small words). The everyday things come first. A new tool that's only in one place's tray gets
  its show from that place by itself.
- **A tool is used by dragging it, and thrown like anything else** (all the owner's choice, 27 December 2026). It hits people, falls, lies there a second and jumps back, as a hat does (`Hat`,
  `shared/hat.ts`). With a mouse it stays on the pointer with no button down, because dragging one for long is hard on a laptop, and a click lets go of it (over a "Put back" button). What's in
  the scoop is only pushed along by it (`Scoopful`, `shared/tools.ts`), so a flick that stops short throws it, which is the only way to on a phone without letting go of the scoop. The paddle
  is drawn flat, with a straight edge between the red and the wood: rounded, it looked like a maraca.
- **Only what a tool does to somebody is told to other phones** (`Tooled`, `shared/thrown.ts`; `/popcorn/tool`): a thrown one that hit them, a duster that made them sneeze, or champagne that got them wet.
  Popcorn that's batted, flicked or tipped out is a throw like any other. Cleaning up is only seen by whoever does it, and so is all of it in a scene from History (`local`). A thrown tool is never saved as a hit, and a blade or an umbrella
  keeps it off. The paddle leaves alone what's on its way to somebody else, as a blade does. A new tool goes at the end of `TOOLS`, and is sent as one that a page from before knows, with what it really is
  beside it (`asSent`, `toolOf`), because an older page stops on a tool it has no drawing for. It needs a drawing, its places in `SPECS` (`web/src/tools.tsx`), its size, and what
  it does to each kind of thing on the page. What a finger lands on has to be an element of its own (`.grip`), because on a drawing a finger scrolls the page.
- **The ferro rod sets loose popcorn on fire** (`shared/fire.ts`, drawn in `web/src/fire.ts`; the owner's idea, 27 December 2026), and it's only in the tray while everyone is in the jungle (`toolsIn`, `shared/tools.ts`). It takes a few strikes. Fire spreads to
  what's beside it and burns it to ash, and pieces that burn close together make one bigger fire (over a little flame for each). A piece that's thrown at somebody makes them cough, on every phone (`lit`, `Thrown`), the rain puts all of it out, and a hat or
  a crab that's lying in it hops away. What's in a popcornhead never burns, because how full it is is somebody's answer. Each phone burns only what's lying about on it.
- **The bottle in the tray sprays champagne everywhere for as long as it's held** (`shared/bubbly.ts`; the owner's idea, 29 December 2026), and it's only there while everyone is in Paris. It's one stream, as what's sprayed out of a hand is (below), but each part of it
  falls by itself, so it whips around behind the bottle. It goes to the side that the bottle is taken to, never only off the page, and the last of it comes out while a thrown bottle turns over in the air. It ends at the first person it comes down on, whose hat is
  washed off after a moment, and pushes loose popcorn along. The other phones show whoever it is spraying them, for as long as it's said again (`send`).
- **Tapping what a box is holding does something, on Now and during a show** (`shared/tricks.ts`, and `use` in `shared/toss.ts`; the owner's choice, 26 December 2026): the
  flare gun fires, the gold one sets off fireworks instead (the owner asked for it to do something of its own, 27 December 2026), the remote pauses everything, the clapperboard sends all the loose popcorn and hats back, the torch pops popcorn, the foam hand starts a
  wave, the machete cuts popcorn in half as the sword does, the coconut's umbrella keeps it off, the toucan goes and eats some, the balloon bursts at the third tap, the prize money
  rains on everyone, the hermit crab goes to get a piece of popcorn to wear, the soda fizzes over and shoots what's lying about into the air, the handful of popcorn is
  thrown up, the pizza is eaten and its crust bounces off everyone beside them, the controller makes everyone jump, the bow and arrow shoots a rubber plunger at a seagull (below), the Just-married goblets clink (below), the wand sends sparks to everyone, the gold goblet makes a toast, the gold room key turns with a click, the ticket is torn, and what's from Emily in Paris has a file of its own (below). Everything that can be held does something, which `server/test/tricks.test.ts` checks. Nobody gets a message, and none of it changes an answer or leaves popcorn in a box that hasn't said. A tap on the front of the box counts too, because a hand is too small to hit. So a second tap is only another tap: two of them used to shake off what had landed on the box, and the owner had that taken out (27 December 2026). All of it goes by the clock in `toss.ts`, never a timer of its own
  (`later`), or the remote can't stop it. A flare that's fired burns out, because one that stays lit means they can't make it.
- **You can only use what you're holding yourself, never what somebody else is** (the owner's choice, 30 December 2026, over anybody being able to). Their
  held item and the one in their other hand have nothing to tap, and the server refuses it (`tapHand`).
- **A tap on what you're holding does the same on every phone that has Now open** (`Used`, `shared/thrown.ts`; `/popcorn/use`; `follow`, `shared/toss.ts`;
  the owner's choice, 27 December 2026, over it only being seen by whoever tapped). So the remote stops everyone's popcorn, and whoever uses something next starts it
  again for everyone. What flies where is worked out on each phone, so the toucan can steal a different piece on each. Something new to hold gets all of this by
  having a trick in `shared/tricks.ts`: `use` answers with what to tell the others, and a trick never needs an address of its own.
- **The Just-married goblets clink, and the hearts that come out of it make one big heart over everybody** (`clink`, `shared/toss.ts`; the owner asked for a clink, hearts, and
  something a little more special, 27 December 2026). It beats twice, and then one flies to each person, who has heart eyes for a moment. Only the eyes change: the mouth, the lid and the kernels
  still say what somebody's answer is. Anyone holding a plain gold goblet raises it.
- **A bow has a seagull land on somebody's head, and shoots it with a rubber plunger** (`callGull` and `moveGulls`, `shared/toss.ts`; drawn in `web/src/gull.tsx`; the
  owner asked for it, 27 December 2026). It's never on the head of whoever has the bow, unless they're by themselves. The phone it was tapped on says whose head it is (`to`, `Used`), so it's
  the same one on every phone. It stands on whatever is highest there (`standOn`): an umbrella, a hat, the popcorn or the lid. It always faces away from the bow, so it's hit from
  behind, and flies off with the plunger stuck to it. It gets none of the popcorn, and nobody is hit by anything.
  One that flies off through a flare or a firework catches fire (`scorch`; the owner asked for both, 27 December 2026). It goes around in circles first, or it would be off the page before anybody
  saw. It's only luck, about one time in eight with a flare and one in two with fireworks when both are tapped together, and each phone decides for itself, as with the toucan.
- **Champagne sprays everyone, perfume wafts off whoever is beside them, a camera phone's photos pop up on the page, and a croissant brings a pigeon** (`shared/paris.ts`, drawn in
  `web/src/parisAir.tsx`; the owner's choice, 28 December 2026, from sketches). What each does is worked out there, and `toss.paris` is where the rest of `toss.ts` asks about it.
  Whoever is wearing the pigeon gets no second one: theirs gets down for the crumbs and goes back up (`Visit.own` and `Hat.out`; the owner asked for it, 29 December 2026).
  Anything that sprays is one stream of liquid with runs that hang off it. Separate drops, a burst at the bottle's neck, straight tubes and round lumps were all turned down: they looked like an explosion, straws, corn or bananas. Scent is ribbons,
  never clouds. Champagne makes popcorn limp until it dries, as the rain does, and stays off what a lid, an umbrella or a leaf keeps dry. It only gets the row it's sprayed in, because in a wide window the ticket's boxes stand right beside the ones
  up front (`row`). In the chat during a show everybody is one row, however far apart (`oneRow`): two boxes there are often farther apart than the row allows. The phone the perfume was tapped on says who it's for (`to`, `Used`). A photo is drawn from the boxes as they are then, in one of six poses (`POSING`), and the flashes are far enough apart that there are never three in a second.
- **An omelette flips, a microphone has everyone in the row sway, macarons are eaten one at a time, and a baguette bops whoever is beside them** (`shared/paris.ts` as well; the owner's choice,
  29 December 2026, from sketches). About one flip in six (`MISSES`) lands on the head of somebody beside them, lies there for two seconds and slides off, never when they're by themselves. The phone it was
  tapped on says whose head that is, and who the baguette is for (`landsOn`). A blade or an umbrella keeps both off, and neither is ever a hit. Somebody who can't make it only hums, because an open mouth would look
  like another answer.
- **The prize money, hermit crab, soda, popcorn, pizza and controller do what they did in a mock** (the owner's choice, 27 December 2026). What comes off them and isn't popcorn (bills, drops of soda or champagne, a
  cork, a crust, a shell, hearts) is a `Prop` (`shared/toss.ts`, drawn in `web/src/props.tsx`): nobody can pick it up while it's in the air, and what it bumps into is never saved as a hit. What's used up
  comes back by itself after a few seconds (`stock`), and until then a tap only holds up what's left. What a held thing hides or shows is a group with a name in its
  drawing, and everywhere but on Now the drawing is shown as it is, so it has to look right before anything has been tapped.
- **What has come off something stays at the bottom of the page until somebody clears it up** (`shared/litter.ts`; the owner's choice, 31 December 2026, over it
  fading or jumping back by itself): the sofa's cushions and what was lost in it, prize money, a pizza crust, a cork, a hermit crab's old shell and a dropped omelette.
  It can be picked up and thrown, and the vacuum takes it. Hats, crabs, tools and champagne glasses still go back by themselves, and hearts, notes, macarons and
  anything wet still fade. What's from the sofa jumps home at the clapperboard or at the sofa's next tap, and the rest of it is kept to `MOST_LITTER`. Each phone has
  its own. In the chat during a show there's no vacuum, so there it all goes away by itself (`Toss.keeps`). Something new that comes off a thing has to be put
  on one side or the other.
- **Holding your own box on Now opens everything you could hold instead** (`web/src/holding.tsx`; the owner's choice, 27 December 2026, over a button under the
  boxes and a row along the bottom that stays open). Slide to one and let go, or let go and then tap one. Your boxes try on what the finger is over, and a pick
  is saved right away. A plain tap still uses what's in your hand, and opens this when that's nothing. Each device is told about it once. A new trick needs a few words in `TAP`
  there, short enough to fit beside its name. Saved outfits are a row at the top, tried on and picked the same way. It lists what Settings does, so ask `offeredBySet` with what they've won (`wonBy`).
- **Something else in a hand never changes the rest of the box** (`seat`, `shared/toss.ts`), because trying things on would fill it up again and put its hat back. What it was
  doing with the last thing is over, so a trick that does something later checks that it's still being held. What somebody puts on is told to the
  group's other phones at once (`tellChanged`, `server/src/tossing.ts`), and it's sent with nothing thrown, so nothing on a screen moves for it.
- **A blade or an umbrella that's up keeps popcorn off its person on every phone** (`blocks`, `shared/tricks.ts`). What's thrown at them stops at
  it on the phone it was thrown on, and that phone still decides. One that was already on its way is up to their own phone.
- **A machete or a sword cuts popcorn in half** (`slice`, `shared/toss.ts`; the owner's choice, 27 December 2026, over hitting it back at whoever threw it). The halves fall past
  every box until they land, or cutting one piece would hit two people. After that they're loose popcorn like any other, and one that's thrown says so (`half`). Half
  a piece cut again is only crumbs, or two blades would turn one piece into more and more. A box swallows a half that lands in it, and a kernel that's cut never pops.
- **The tree frog ribbits and catches flies by itself** (`web/src/frog.tsx`), **and the pigeon coos, pecks at the popcorn and washes in the rain** (`web/src/pigeon.tsx`), only on a `lively` box: Now, your own in Settings and the one being dressed. They
  stay still everywhere else, above all in the chat during a show.
- **The tree frog and the pigeon catch about one in three of the throws that come near them, only on Now** (`snap` and `CATCHERS`, `shared/toss.ts`), before they hit whoever is wearing one. It has one
  chance at each throw. The phone it was thrown on decides, and sends it as `caught`, which is also `blocked`, so it's never a hit and every other phone shows it being eaten. A blade or an
  umbrella that's up gets it first. Tests about something else that's thrown at one set `catches` to 0.
- **Faces do small things by themselves when nothing is going on** (the owner's choice, 27 December 2026, over scrunching up, a wider grin and whistling as well): they
  blink, glance about, munch, yawn, catch each other's eye, and do whatever goes with the eyes or mouth they picked. Who does what and when is `shared/idle.ts`, how it
  looks is `web/src/moves.ts`, and what runs it is `web/src/idle.ts`. It's one thing at a time for the whole page, every 5 to 10 seconds, and only on a box that `idles`: on
  Now, your own in Settings and the one being dressed. It gives way to anything that's really happening, and with less motion turned on there's none of it. Each phone
  works it out for itself and nothing is sent, so it never shows who has the app open. Shut eyes are how a box says it can't make it, and eyes up and to one side that it
  hasn't said, so neither lasts, and a mouth that's munching never turns down. Everything ends the way a face always is, or it jumps (`server/test/idle.test.ts`). New
  eyes, glasses or a new mouth go in the lists at the top of `shared/idle.ts`, or only what suits any face happens on them.
- **A sneeze sends real popcorn out of the box on Now** (`sneeze`, `shared/toss.ts`; the owner asked for the popcorn and an "Achoo!", 27 December 2026). Nobody threw it, so it goes
  is never a hit and isn't sent to anyone, and it lies where it fell like any other loose popcorn (the owner's choice, 27 December 2026, over it going back into the box by itself). Everywhere else it's drawn (`OUT`,
  `web/src/moves.ts`). A kiss lets go of the heart it already has, so there are never two of them.
