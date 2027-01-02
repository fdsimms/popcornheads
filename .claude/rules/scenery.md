---
paths:
  - "shared/daylight.ts"
  - "shared/exile.ts"
  - "shared/firelight.ts"
  - "shared/furniture.ts"
  - "shared/hut.ts"
  - "shared/scenery.ts"
  - "shared/stir.ts"
  - "shared/unveil.ts"
  - "shared/wet.ts"
  - "shared/wind.ts"
  - "server/src/exile.ts"
  - "server/src/scenery.ts"
  - "server/src/unveil.ts"
  - "web/src/apartment.ts"
  - "web/src/backdrop.ts"
  - "web/src/beach.ts"
  - "web/src/behind.tsx"
  - "web/src/camp.ts"
  - "web/src/canoe.ts"
  - "web/src/dawn.tsx"
  - "web/src/exile.tsx"
  - "web/src/exileArt.ts"
  - "web/src/firelight.tsx"
  - "web/src/furniture.ts"
  - "web/src/hut.tsx"
  - "web/src/lodger.ts"
  - "web/src/ride.ts"
  - "web/src/room.ts"
  - "web/src/scenery.tsx"
  - "web/src/shading.tsx"
  - "web/src/skylight.ts"
  - "web/src/still.tsx"
  - "web/src/tint.ts"
  - "web/src/unveiling.tsx"
  - "web/src/venice.ts"
  - "web/src/ways.ts"
  - "web/src/wet.ts"
  - "web/src/wind.ts"
  - "web/src/screens/History.tsx"
  - "web/src/screens/Now.tsx"
  - "web/src/screens/Scene.tsx"
  - "server/test/daylight.test.ts"
  - "server/test/exile.test.ts"
  - "server/test/hut.test.ts"
  - "server/test/rain.test.ts"
  - "server/test/ride.test.ts"
  - "server/test/scenery.test.ts"
  - "server/test/unveil.test.ts"
  - "server/test/wind.test.ts"
---

# The scenery, unveiling it, and the ride to the island

- **Whoever is voted off fires a flare gun, and a helicopter comes for them, lets down a rope ladder and drops them on an island with a shark** (`shared/exile.ts` says where everything is when, tested; `web/src/exile.tsx`, `ride.ts`; the
  owner's choice, 27 December 2026, over them only being on the island from then on). It comes back for them when the next night starts. Each phone plays it once, when Now is in view, and keeps what it has shown. It takes
  its time, because the owner thought that it came too fast at first. The sea and the island are only there while somebody is on it (the owner's choice, over them always being there), though on the beach there's always the sea, so only the island comes up. Whoever flies past the trees on the right is
  behind them. The shark swims forward, and in front of whoever is out there. With less motion turned on they're just there. A popcornhead is only moved by its `.rides`, so what's thrown at it still hits it, out on the island too.
- **A part that moves is drawn after everything it should pass in front of**, because a drawing paints in the order it's written. Where it sits at rest doesn't show this, so check it at several points along its whole path (`MOVES`,
  `shared/stir.ts`), not only at the start.
- **The helicopter's wind moves the whole camp** (`shared/wind.ts`; what's drawn is `web/src/wind.ts` and `gust` in `camp.ts`; the owner's idea, 27 December 2026): leaves, vines, the roof, the canoe, fires, loose popcorn, crabs and hats, which all come
  back. It's hardest right under it. None of it is ever a hit, and it never changes how full somebody is. Something new in the scenery that would move in wind gets a `gust`, or `leans` when it stands up from its foot.
- **While there's scenery for what's on, the group has some around everyone's boxes on Now** (`shared/scenery.ts`; so far a camp in a drawn jungle, for Outlast: The Jungle, and an apartment for Emily in Paris). There's one for the group, anyone in it
  can change it, and everyone sees it change. A new thing needs an entry in `THINGS`, a drawing in `web/src/camp.ts`, `room.ts`, `apartment.ts`, `furniture.ts` or `venice.ts`, and what a tap does (`shared/stir.ts`, `LASTS`), and it's taken from the show's setting, never from
  what has happened in it. An id that has shipped is never renamed or removed. One that's put away is `away`: nobody can put it out anymore, whoever had it out has what's there at the start now instead (`kept`, `server/src/scenery.ts`), and it stays in what was finished with it.
- **The apartment has furniture, and it starts with a sofa, a clothes rack and a dress form** (`web/src/furniture.ts`; the owner's choice from a mock, 28 December 2026, over the café table, the bucket of flowers and the pigeon it had at first,
  which didn't suit an apartment). A bar cart, a dressing table, a ring light and a bouquet can be added. The pigeon that gets to the painting when that's tapped stays.
- **What a tap on the sofa and on the bar cart does is all over the page, not only in their drawings** (`shared/furniture.ts`; the owner found what they did before underwhelming, 29 December 2026), because on a phone the front row covers most of both. The sofa's springs throw
  its cushions, and everything that was lost between them, at everybody, and they stay where they land (`shared/litter.ts`). The bar cart's cork goes, champagne fills the tower, and a glass flies to each of them, who all say santé and drink. None of it is ever a hit. While a part of a drawing is flying about, it's hidden in the
  drawing (`away`). A place that's being unveiled has only the drawing's own moves (`shared/stir.ts`), so those have to look right by themselves too.
- **The name of a part that moves in a drawing can't be a class in `styles.css`** (`server/test/stir.test.ts`): the shoe that came out of the sofa was called `lost`, as a message in the chat is, so it turned up on the other side of the page with that message's background.
- **Nothing floats over what it stands on, and nothing covers something it shouldn't** (the owner's word, 28 December 2026). A drawing's pieces go down to the line of what's under them, and what's in something (ice in a bucket, stems in a vase)
  is drawn before it, but flowers go over the rim. Where things start, they're clear of each other, and what's on the wall hangs higher than any of them. What's added goes where there's room (`freshBeside`, `shared/scenery.ts`). Look at each piece big, at rest and at a few moments of what a tap does.
- **Scenery goes with the place a season is in, and most things with that season alone** (`PLACES`, and `from` and `season` in `THINGS`; the owner's choice, 27 December 2026, over all of it going with the show). So
  something new from what's on gets that season's number, as the crab tree has. Only what suits the place in any season (a palm tree) goes without one, and only what suits the show anywhere (a campfire) is from the show
  itself. Another season in the same place has the same camp, without what was only from the last one. A season somewhere else has the show's picture and no scenery until its place is drawn (`BEHIND`, `web/src/camp.ts`).
- **A place can have more than one background, and anyone picks the one the group has** (`BACKGROUNDS`, `shared/scenery.ts`; the owner asked for it, 27 December 2026, because Outlast: The Jungle is on a beach as well). Only what's behind the
  things changes, so everything stays where it was put, and the way in and the rain go with the place, whichever background it has. A thing can go with one background alone (`background`, `THINGS`), as the models do with the flooded show in Venice (the owner's choice, 28 December 2026, over only the backdrop changing, which stood the apartment's painting in the water). What's finished keeps the one it had. The first one listed for a place is there until somebody picks another. A new one needs its entry there and a
  drawing in `behindIn` (`web/src/camp.ts`; the beach is `web/src/beach.ts`) for each of the three lights below, with the ground coming as far up as the jungle's, or things stand in the air. In The Jungle it also needs the way out to the island (`WAYS_OUT`, `shared/exile.ts`; `sea` there), and leaves that move in the helicopter's wind. One that's from an episode has its `season` and `episode`, as a thing does, and until somebody has seen it they're shown the first one and aren't told of it. A guest has the first one.
- **It's day, sunset or night in all of it, by the clock where the group is, and a choice in the scenery's menu goes from each to the next for everyone** (`shared/daylight.ts`, tested; `lightOn`, `server/src/scenery.ts`; `web/src/dawn.tsx`; the
  owner's idea, 27 December 2026, over a sunset and a night beach as backgrounds of their own). One that somebody picked lasts until the clock would change it, and tapping around to what the clock says gives it back. It's only colors, and the dark around a fire (below): nothing moves or is
  added, or it would jump while one light comes up over the other. While it does, both are on the page, so what moves one moves both, and a name (`id`) in a drawing is each light's own (`named`, `web/src/tint.ts`). What stands there is darkened
  from its drawing for the day (`thingIn`), so a new thing gets all three by itself. Popcornheads, what comes off them and fires are as bright as ever (but for their shade by a fire, below), because how full a popcornhead is is somebody's answer. In the living room only the window changes. The race
  has the light there was when somebody got there. What's finished keeps the one it had.
- **At night with a campfire, the fire is the only light in the camp** (`shared/firelight.ts` says how far it gets and where shadows fall, tested; `web/src/firelight.tsx`; the owner asked for it to feel darker, with
  shadows on things, 27 December 2026). It's one dark over everything as far back as the fire, with rings of light around it, flat like everything else and never a gradient. A shadow is a piece of that same dark, so none is ever
  darker than where there's no light. What's beside or in front of the fire has its shadow on the ground (`liesBy`), and what's behind it has a bigger one on whatever is further back (`loomsBy`). A new thing gets one by itself, and
  `casts` (`CAMP`) says what it's of when that isn't all of it. The light is as big as the fire (`lightOf`), so it's gone in the rain. In the chat and on a card in History it's the same without the flicker.
- **A flare, or the gold one's fireworks, lights the camp while it burns, and casts shadows of its own** (`skyOf`, `skyLean`; `web/src/skylight.ts`; the owner's choice, 30 December 2026, over shadows alone, with the camp as dark as before). The
  dark fades, and everything and everyone gets a second shadow, away from the light, with the campfire rained out too. All of them are drawn already and only shown meanwhile (`skylit`, `skycast`), so something new gets one by itself. They move a few
  times a second, because all of the dark is drawn again each time. With less motion turned on there's none.
- **What stands beside or in front of the fire goes over that dark, and has its own over only its shape** (`OwnDark`; `darkOn`, tested; the owner asked for it, 29 December 2026: shadows on the ground were painted over the ferns, and the light shone
  through the lean-to). So the dark goes right before the first of those (`firstLit`), and each one after it is followed by its own, wherever the scenery is drawn (`scenery.tsx`, `still.tsx`, `behind.tsx`). Its front is darker the more it's between the
  fire and whoever is looking. It's one shape, equally dark all over: with the rings on each of them too, a phone had twice as much to draw. `whole` (`CAMP`) is for something that `scenery.tsx` draws a part of itself, as the sign's board.
- **No light gets past the lean-to** (`wall`, `THINGS`; `wallOf`): in front of the fire, the ground on this side of it is dark all the way out, and so is whatever stands there. Something new that's as solid gets a `wall`.
- **Popcornheads are never in that dark themselves, but they're shaded on the side that's turned away from the fire**, and what they're holding has a shadow on their front (`web/src/shading.tsx`; the owner asked for shadows on them, 27 December
  2026). It's light enough to see their answer and their face through, it's never all over them, and it goes under their face or beside it. All of it is made from the drawing itself, so something new to wear or hold is in it by itself, and a flame somebody
  is holding (`flicker`) stays bright. Whoever isn't in their place has none. The moon lights the island while somebody is there, so a new background needs its moon in `MOONS`, right over its island. While somebody is in the lean-to, the dark
  is behind them, and what's in front of them has its own. Everybody is drawn a few times for this, so while the fire is out none of it is drawn, and anything that changes in every frame is set on the
  shadows alone, never on the whole camp. That made rain slow.
- **What a new show has behind everyone is covered up on Now until each person unveils it** (`shared/unveil.ts` says what happens when, tested; `web/src/unveiling.tsx`; the owner asked for a big to-do, 27 December 2026).
  In a place with a way in drawn for it, everyone goes in (`WAYS`, `web/src/ways.ts`; `way` in `PLACES`): in Paris they go through the apartment's doors, after a knock on them that's only the word and the shake, with no hand (the owner asked for it, 28 December 2026), whichever background is picked (`swings`), and in The Jungle they push through the leaves and look around as things come up. Everything else gets a curtain, which opens on the
  scenery, or on the show's picture while it has none (the owner's choice, 27 December 2026, over a sheet to pull off, and over the same thing for every show). So a new place needs a way in of its own, taken from what it's like to
  arrive there, and has the curtain until it's drawn. It plays over the whole screen once for each person, for each season in each place. They can skip it or play it again, and with less motion turned on there's no cover at all.
- **Every way in has a sign of its own for its button on Now, drawn like the rest of it** (`Sign` and `WayIn.sign`, `web/src/ways.ts`; the owner's choice, 29 December 2026, over one plain pill for all of them): a gilt nameplate on Paris's doors, a plank in The Jungle and a ticket for the curtain. So a new way in comes with one, shown in its mock.
- **While it plays, nothing jumps, nobody is in it twice, and nothing underneath is drawn again** (`play`, `web/src/unveiling.tsx`). Through the doors in Paris, everyone stays in view, in front the whole way, and hops along
  (`walks`, `planOf`) while the doors, which turn on their hinges, and the room go by them in one go, without stopping before the first turn (`goingIn`). They start and end exactly where they stand on Now. Playing it again closes the cover over what's there first. The page
  underneath is hidden by its opacity, never by `visibility`, which takes the stripes and what's out of the windows away from the drawings in front too. Faces on Now stay still meanwhile (`faces.covered`, `idle.ts`): each time one was drawn, the
  browser went over the whole page again, and on a slow phone that was a third of the frames. So does everything the stage draws there, popcorn in the air too (`stage.cover`, `toss.tsx`), and whatever
  `styles.css` moves, also when that starts later, as a nap can (`holdStill`). Something new that moves on Now in another way has to stop for it as well.
- **What made it janky, in both places** (CLAUDE.md, "Making it move smoothly", has how to find such a thing). In Paris it was animations that only kept something where it was, which `fill` does, a `clip-path` that cut everyone in half as it grew (now `CORNERS`), and
  that being left on afterwards. In The Jungle it was everything standing in one drawing, so one wiggling crab had the whole camp drawn again. So here each thing is in a drawing of its own (`apart`, `web/src/still.tsx`), which comes up in one piece, and
  only the dark and the shadows on the ground are in one together. All of that is drawn again whenever any of it moves, so it moves 20 times a second (`DARK_MOVES`) and what the shadows are of moves in every frame. The crabs on the tree don't wiggle by themselves while it plays. The leaves and the camera cost next to nothing.
- **There's little scenery when a season starts, so how long it takes goes by how much is there** (`planOf`), and whatever is put there later comes up on Now the first time each person sees it (`fresh`, `server/src/unveil.ts`), and
  then does what it does when it's tapped. A new thing gets all of that by itself. What each person has seen is theirs alone, and is only ever compared with what `sceneryOn` answers, so nothing tells of something from an episode they haven't seen.
- **While nothing is on, everyone is in a living room** (`HOME`, `shared/scenery.ts`; drawn in `web/src/room.ts`; the owner's idea, 27 December 2026), and what the group changes in it is there the next time. It's
  only for when nothing is on: a show without scenery still has its picture. As with clothes, it only has what somebody might really have at home.
- **Something in the scenery that's from an episode waits until you've seen it** (`episode`, `THINGS`; the owner's choice, 27 December 2026, over everyone seeing it right away). `sceneryOn` (`server/src/scenery.ts`)
  is the only place that answers with what's there, and it leaves out what waits for you. So does a tap on it that's told to the other phones (`whoKnows`). Anything new that shows or tells one gets a case in `server/test/scenery.test.ts`.
  The owner mostly asks for new things after the group has watched what they're from. When the owner doesn't say which episode that is, ask which one it was in, and never ship a guess. How far the group has got isn't the answer: going by that had the canoe and the crab tree wait too long. What the place is only like, as ferns are, has none.
- **A card in History shows the whole scene it was left with** (`web/src/still.tsx`; the owner's choice, 27 December 2026), with everyone's boxes standing in it,
  in place of the picture. It's only to look at: its own page is where it's tapped and moved.
- **The scenery has one button on it, with everything in its menu** (`web/src/sceneryMenu.tsx`; the owner's choice, 27 December 2026, over a button for each on the picture, over a row of them under it and over smaller
  ones in a row). So something new to do with the scenery is a choice in that menu, never another button. There's no way to hide the button.
- **The show's picture is always somewhere on Now** (the owner's choice, 27 December 2026). While there's scenery where it usually is, it's at the top of the card about how far everyone is. The scenery was tried in front
  of the picture first, and covered most of it.
- **On a phone that's held upright, the scenery in full screen is further back** (`backBy`, `shared/scenery.ts`; the owner's choice, 27 December 2026, over making it bigger and swiping to see the sides, and over leaving it as a strip
  along the bottom). Everything behind the front row goes up in one piece, so what the group has placed never moves in relation to anything else. Spreading it out to fill the screen better was tried, and the owner said that it moved the
  furniture around. The ground or floor of a place is drawn by how far back it goes (`floor`, `behindIn`), and something new that's drawn over the scenery asks `sceneIn` where it is, or it's too low there.
- **Only the canoe can come in front of the boxes** (`settled`, `shared/scenery.ts`), because how full a box is and its face are somebody's answer. It stops between two people, and
  whoever is in it sits up high enough that its side is under their mouth, and it's big enough that their feet don't show under it (`boat`), however wide the screen is. It's a shape that's seen from any side as it goes around (`web/src/canoe.ts`), because
  a drawing of its side that was only made narrower looked like a cup when it was end on. It goes by where the seats are (`useRow`), so whatever moves somebody in the row moves what's inside their seat, never the seat. Moving the seats made
  the canoe fill the screen when a show was unveiled.
- **In Venice everyone in the front row stands in the water** (`Wading`, `web/src/scenery.tsx`; `waders`, `web/src/venice.ts`; the owner's choice, 28 December 2026). It's the other thing that's in front of the boxes, so it stays under their faces and can be seen through.
- **A tap on the scenery does the same on every phone** (`Volley.touched`; `touch`, `shared/toss.ts`), by the clock in `toss.ts`, so a remote stops it too. A crab that's off its
  tree is a small `Hat`, as one that's off a box is, so it falls to the bottom of the page as everything loose does (the owner asked for that, 27 December 2026), lies there and jumps back. One can also be pulled off
  and taken anywhere on the page: it's only where somebody dropped it on their own phone, and on the others it drops off the tree. Popcorn goes past the crab tree as if it weren't there,
  and only knocks crabs off, or a throw would end differently on another phone. It goes past the lean-to as well (the owner's choice, 2 January 2027, over it bouncing off the roof), and can only hit whoever is in there.
- **Everyone in the scenery reacts to the rain** (`shared/wet.ts`, tested; faces in `web/src/wet.ts`; the owner's choice, 27 December 2026, all five of the ideas in a mock). A face takes it the way its eyes
  say, or else its mouth (`takesRain`): it catches drops, enjoys it, glares or shivers. So new eyes or a new mouth that's cross or scared goes in the lists there, or it catches drops like any other. Popcorn goes limp, but
  stays well over the rim, because how full a box is is somebody's answer. A coconut's umbrella opens by itself, and whoever is beside it leans in. Crabs dance, frogs ribbit, and when it's over they shake it off one after another. Water
  is a `Prop`, so none of it is ever a hit. Everything new that's out in the rain has to be as it was once it's over (`server/test/rain.test.ts`).
- **One popcornhead has a nap in the lean-to now and then, and one goes under it when it rains** (`shared/hut.ts`, tested; `web/src/lodger.ts`, `hut.tsx`; the owner's idea, 27 December 2026). There's room for one. Who naps goes by the clock,
  the group and what's on (`napAt`), so it's the same person on every phone, nothing is sent for it, and it never shows who has the app open. A tap on them or on the lean-to wakes them for everyone (`out`, `Touched`), and so does anything that hits
  them. Who gets out of the rain is up to the phone it was tapped on (`under`). Nobody goes when they'd be mostly behind the others (`seenIn`), and nobody else's place changes. Asleep, their eyes are shut, which otherwise means that they can't make
  it, so what's over their head stays in view, there are Zs, and nobody may be drawn asleep without them. Behind the front row there are layers for this (`.layer-of`, `styles.css`), and only the lean-to's hanging leaves are in front of whoever is in it.
  Whoever is in the canoe leaps out over its side and back in (`OUT`, `shared/hut.ts`), so they still count as in it (`aboard`) while they're away, and what holds them up is taken off as they go.
  Somebody with shoes on is drawn smaller in there (`standsIn`), or the leaves would cover their popcorn. What moves somebody away from their place first asks `clear`, as the helicopter does.
- **The rain puts out every fire in the scenery**, a torch in somebody's hand too (`weather`, `shared/toss.ts`; the owner asked for the campfire, 27 December 2026). It smokes, pops nothing, and catches again by itself about two seconds after. A new
  thing with a flame asks `burning`.
