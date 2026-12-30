---
paths:
  - "shared/boxes.ts"
  - "shared/checklist.ts"
  - "shared/crabs.ts"
  - "shared/outfit.ts"
  - "shared/outfitCode.ts"
  - "shared/wanted.ts"
  - "server/src/wanted.ts"
  - "web/src/appIcons.ts"
  - "web/src/art.tsx"
  - "web/src/bodies.ts"
  - "web/src/cloud.tsx"
  - "web/src/draw.ts"
  - "web/src/face.tsx"
  - "web/src/homeScreen.tsx"
  - "web/src/icon.tsx"
  - "web/src/loveisblind.ts"
  - "web/src/magnolia.ts"
  - "web/src/outlast.ts"
  - "web/src/outline.tsx"
  - "web/src/paris.ts"
  - "web/src/parts.ts"
  - "web/src/pigeon.tsx"
  - "web/src/popcorn.tsx"
  - "web/src/raster.tsx"
  - "web/src/shoes.ts"
  - "web/src/titles.tsx"
  - "web/src/wanted.tsx"
  - "web/src/you.tsx"
  - "web/src/screens/Drawings.tsx"
  - "web/src/screens/Dress.tsx"
  - "phone/icons/**"
  - "phone/scripts/draw.mjs"
  - "server/test/appIcons.test.ts"
  - "server/test/checklist.test.ts"
  - "server/test/outfit.test.ts"
  - "server/test/outfitCode.test.ts"
  - "server/test/wanted.test.ts"
---

# Popcornheads, what they wear, and what's drawn for a show

- **Each person has a popcorn box.** Its color is theirs alone (`shared/boxes.ts`) and always means that person. A guest's is white
  (`GUEST_BOX`, the owner's choice, 27 December 2026), so read a color with `boxColor`, and draw on it in `creamOn`, never from `BOXES` by itself. What it wears (`shared/outfit.ts`) is up to
  them, and two people can wear the same thing. How full it is is their answer: full is yes, kernels are not yet, a lid is no, so nothing it wears may hide
  that. Draw it with `Box` or `People` (`web/src/popcorn.tsx`, `ui.tsx`), never a dot or initials.
- **What holds the popcorn is a choice too**: a box, a tub, a slim paper bag or a microwave bag (the owner's choice, 27 December 2026; what was turned down is at the
  top of `web/src/bodies.ts`, where they're drawn), and a show can have one of its own, as Emily in Paris has a designer bag. It's called Body on the page where you make yours, whichever it is. How wide each is
  to popcorn is `half` (`shared/outfit.ts`), and what's inside it, on it or thrown at it asks for that, so a new one only needs a drawing, a number and its place in the
  outfit code. Look at everything there is to wear on a new one, in all three moods. A pattern is told which body it's on, and clothes are cut to its front. What
  goes around them, as a scarf or a boa does, is drawn over the edge instead (`Cloth.around`, `web/src/draw.ts`): cut to the front, it looked painted on. It's told where the edge is on each body.
  Everyone has the box until they pick another.
- **Your box can be the icon on your Home Screen**, up close on its own color (`web/src/icon.tsx`; the owner's choice, 27 December 2026, over the whole box, a yellow
  background and a widget). Added from Safari it's the box with everything on it (`useIcon`, `web/src/homeScreen.tsx`), and an iPhone never changes it after that. It's put on the
  page as the picture itself (`data:`), a PNG, because an iPhone doesn't take a drawing there.
- **The iPhone app's icons are all built into it**, because Apple allows nothing else: one for each color with each hat that isn't put away (`web/src/appIcons.ts`, drawn into `phone/icons`).
  After a new hat, or a change to how a box looks, run `npm run draw` in `phone/`; `server/test/appIcons.test.ts` says so when one is missing or looks different now. They're on phones after the next build, so the app
  tells the site which it has (`popcornheadsIcon`, `web/src/phone.ts`), and the site offers nothing else. An icon's name never changes, because it's saved on people's phones.
- **Everything drawn is flat and bright, with a line around it in a darker shade of its own color** (`web/src/draw.ts`, the owner's choice, 26 December 2026).
  Two looks were turned down: a heavy black line around everything, which looked like an old Flash cartoon, and cut paper, with shadows and a texture. So use
  `solid`, `strap` and `bit`, which pick the line, and add no black outlines, shadows, textures or gradients. A drawing never uses a `style` attribute,
  which the pages don't allow (`Content-Security-Policy`, `app.ts`).
- **Every box has a cream outline around it, wherever it is** (`web/src/outline.tsx`, the owner's choice, 27 December 2026, after trying it only in front of the
  picture on Now, where it was picked over a raised edge for them to sit on, a picture in one color, and movie seats). So does what comes off a box: a hat, a crab,
  the toucan, prize money and thrown popcorn (`outlined`, `Corn`). Popcorn that's a rating or only decoration has none. It's the one line that isn't a darker shade. It's made
  from the drawing itself (`outlineOf`, `web/src/draw.ts`), so something new gets one without drawing it. It also means every named part of a box is on the page
  twice, so what moves one moves both (`querySelectorAll`, as `arm` in `toss.tsx` does), and a page with many boxes has twice as much to draw.
- **A show gets a set of things to wear when the owner asks for one**, usually as a new show starts, and it's drawn by hand (the owner's choice, 26 December
  2026, over the app making them). Everyone can wear all of it but its prize (below). The top of `shared/outfit.ts` says how. Draw at least a few for the box, face, hat and hand, show them to the
  owner, and look at every one on a box in all three moods. Look at a hat on every shape of popcorn too: one that needs the middle of it to
  itself is marked `over`, and one that goes around it or grows out of it asks where it is (`Under`, `web/src/draw.ts`). Look up what
  the show is known for, and keep anything that gives away what happens out of the set and out of what you say. An id that has shipped is never renamed or removed, because it's what's saved. The two that were, `binoculars` and the `grub` mouth, went at the owner's word, and whoever still had one saved gets the plain one (`GONE`, `shared/outfitCode.ts`).
- **Shoes come with short legs** (`shoes`, `shared/outfit.ts`; drawn in `web/src/shoes.ts` and each show's file; the owner's choice, 28 December 2026, over only toes showing and shoes on the corners of
  the box). Nobody has legs without them. The feet are filled in, never an outline with a gap, which the owner asked for. Shoes put a popcornhead up by `raisedBy`, with their feet on the same ground as
  everyone else's, and `Box` does that by itself by drawing above where it is. So whatever finds a place on or over somebody (what lands on them, what's thrown from their hand, what's put over their head) adds
  `raised`, and in the styles `--raised`. Whoever is in a canoe, or in the air, goes inside `Sitting`, which leaves their shoes off, or feet stick out under it. A row of them with others above it needs more
  room between the rows.
- **Each show has a title drawn for it** (`ShowTitle`, `web/src/draw.ts`; `TITLES`, `web/src/parts.ts`): its name in crooked letters, with something from the show
  at each end. Keep the letters light, because dark ones close up inside the line around them. Look at it as a card and as a narrow band. With more than one show that's out, the Shows tab is a wall
  of these to pick from, and the other tabs list everyday things and then each show's, in sections that fold up (`web/src/titles.tsx`). Both are the owner's
  choice, 27 December 2026, over one long list, folding the shows up in the Shows tab, and a row of them to swipe.
- **Without a show, there's only what somebody might really have on or be holding at home on a normal night** (the owner's choice, 27 December 2026, over a bit
  of everything), so a show's set is something special when it comes. Don't add to it: the shoes for around the house were the owner's to add (28 December 2026). The rest of the first things are put away (`away`,
  `shared/outfit.ts`), with the kind of show each would suit. Look through those when a show gets a set: one that suits it can come back as part of it. A
  screen lists what `offered` or `offeredBySet` answers with, never `choicesOf`. Whoever has something on that's put away keeps it until they take it off, and it stays in
  the outfits they've saved, so it still has to be drawn and do what it does.
- **An outfit code is the outfit itself, written as 15 letters and digits** (`shared/outfitCode.ts`), so nothing is saved and it works for good. It's 20 when there's no
  room for it in 15, which is mostly when shoes, a color for clothes, or one for hair other than black, have been picked (`SIZES`). Something new to wear also goes at the end of its list in `NUMBERS` there, and a new part at the end of `ROOM`. Neither order ever changes, and
  `server/test/outfitCode.test.ts` says so when something is missing. A code
  never has their popcornhead's own color in it, and what's put away stays off for whoever uses one (`wearable`). It never has a prize in it either (`sendable`), because whoever got it
  would learn that its sender won.
- **Anyone in the group can suggest something to wear, or for the scenery, from the show that's on** (`shared/wanted.ts`, `server/src/wanted.ts`, `web/src/wanted.tsx`), and everyone sees it and can say they
  want it too (the owner's choice, 27 December 2026, over only the owner seeing them). It's only ever for that show's set or scenery, never an everyday thing, so with no show on there's no way to
  suggest anything (the owner's choice, 27 December 2026). What was suggested stays on the list after the show is over. In code it's "wanted", because "suggestions" are shows and games
  like ones they've finished. They go to whoever started the group (`started_by`), who is the owner, since starting one takes the setup code. Groups from before that was saved have
  whoever has been in them the longest.
- **A suggestion can give away what happens in the show**, so each is held back as a question is (`waits`, `questions.ts`) until you've seen as far as whoever made it, from the owner
  too, and the message about it only says there's one. `wantsFor` is the only place that answers with them, and anything new that shows, counts or sends a message about one gets a case
  in `server/test/wanted.test.ts`. The pages for it go over Make your box without closing it (`over`, `Dress.tsx`), so an outfit somebody is in the middle of is never lost.
- **What someone starts with is everyday things only** (`firstOutfit`), so putting on a show's things is up to them. Surprise me has something from a show about
  one time in four (`surpriseOutfit`). Both are the owner's choice, 27 December 2026, over picking evenly from all of it, which put it on most of them.
- **The crabs in the Outlast set climb on the outside of a box, and popcorn that hits it knocks a few off** (the owner's choice, 26 December 2026, over crabs
  that were part of the pattern). So they aren't in the drawing of a pattern, a face or a hat: where each one goes is `shared/crabs.ts`, and one that's off is
  a small `Hat`, only on Now as hats are. They stay off the kernels, the front of the lid, the eyes and the mouth, which say what someone's answer is.
- **There's a checklist of what to have drawn before a season starts** (`shared/checklist.ts`, `web/src/screens/Drawings.tsx`; the owner asked for it, 27 December 2026): the set, its title, the scene
  for who won, the prize, the scenery, its reveal ("ways in" in the code, `web/src/ways.ts`; the owner's choice of word, 29 December 2026) and the passed item, with what's there already checked off. It's only for whoever has been in the group longest (`isKeeper`), who's reminded on Now, and by message,
  once a show is picked, has a night or is on (`drawings`), and can open it before that from any show on the shelf. Nothing is checked off by hand: `checklistFor` asks what draws each thing whether it's
  there. They can say they won't add art for a season, and take that back, at the bottom of the checklist (`noDrawings`; that season only, the owner's choice,
  30 December 2026). The prize isn't asked for, on Now, by message or in what's copied, until they're halfway through the season (`tooSoon`; the owner's choice,
  29 December 2026). So something new that every show gets drawn for it goes in `DRAWINGS` and `checklistFor`, or nobody is reminded to ask for it.
