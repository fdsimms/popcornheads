# CLAUDE.md

Popcornheads: a group of friends decides together what to watch or play next, and when. README.md says what it does and how it runs.

## Commands

```bash
npm install
npm run dev:api      # the server on :8787, emails printed instead of sent
npm run dev:web      # the app at http://localhost:5173
npm run verify       # tsc, vitest, vite build, git status: run it before every commit
```

The iPhone app has its own `package.json` in `phone/`. After a change there, run `npm install` and `npm run typecheck` in it as well.

## Rules

- **How someone voted is never told to anyone else.** `server/src/views.ts` is the only place that answers with votes: your own, and
  counts for the picker alone. Others learn how many ideas are left. Ratings stay hidden until you've given yours. Anything new that
  touches either gets a case in `server/test/visibility.test.ts`, messages and errors included.
- **The rules live in `shared/rules.ts`** (what a vote takes off, whose turn it is, which nights to suggest, what counts as all out),
  pure and tested. A screen that shows what one decides calls it, never a second copy.
- **"All out" is counted from the episodes that have aired**, never from a season's end date, which TVmaze often has wrong or missing.
  Specials don't count, and a season with nothing new for a year is over even when more episodes were announced than are listed
  (`seasonDates`). A game in early access isn't out (`gameDates`).
- **Only say what's certain about who can watch something** (`missingAt`). A household that hasn't answered, or a channel nobody here has
  heard of, means nothing is said. TVmaze names the channel a show first aired on, so where it is can always be changed.
- **A pasted name is never added on a guess** (`bestMatch`, `shared/paste.ts`). When it could be more than one thing, the person says which.
  Every line ends up added, left out by them, or still on the screen.
- **A night can be for something else from the shelf** (`nights.instead_id`, only what takes one night, `oneNight`) while what's on waits. It isn't deleted when the show is finished or another night is
  set, and it's asked about by itself afterwards. Code that reads a night's title checks `instead_id` first.
- **TVmaze and Wikidata are asked politely**: every request goes through the queue in `server/src/sources.ts`, which keeps to their
  limits and waits when told to. The daily lookup is one pass per group.
- **A day is a date in the group's own time zone** (`server/src/time.ts`). Never cut one out of `toISOString()`.
- **Every change checks permission in `server/src/actions.ts`, `members.ts`, `together.ts`, `talk.ts`, `tossing.ts`, `questions.ts`, `wanted.ts`, `guests.ts`, `busy.ts`, `race.ts` or `exile.ts`**, not in the app.
- **What's on somebody's own calendar is named only to them** (`server/src/busy.ts`, the owner's choice, 27 December 2026). Everyone else gets who is busy
  (`Night.busy`) and never what or when, only for nights that are put to the group or set, because trying times on the page where you suggest them would work
  out somebody's hours. Guests get none of it. A link is as good as a password: it's never logged or sent back, and only calendar hosts are fetched
  (`CALENDAR_HOSTS`). The iPhone app sends times only, and names stay on that phone. Anything new that shows any of it gets a case in `server/test/nights.test.ts`.
- **Messages are lined up with `tell`** (`context.ts`), in the same transaction as what they're about, and sent by `notices.ts`. The same
  `about` is never sent to someone twice.
- **Start together** (`shared/together.ts` has its rules) shows everyone the same thing: `liveFor` (`views.ts`) sends one answer to every open phone,
  so nothing that's only for one person goes in it.
  A guest is sent the same thing, but only on their own night (`app.ts`). Times are the server's: a phone's clock can be wrong by a minute, so a screen asks
  `useOffset` (`web/src/live.ts`) and never uses its own `Date.now()` as it is. A pause goes out with `pushNow`, not `tell`, because it's no use a minute later.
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
- **Talking during it never gives anything away** (`shared/talk.ts` has its rules). What someone says is kept at the minute of the episode, and
  `talkFor` (`views.ts`) is the only place that answers with it: up to where that person's own TV is (`places`, `places.ts`), or all of it once
  they've seen it. A phone is never told that something is waiting, not even how much, because that's a clue too. So it has a connection of its own for each
  person (`hearing.ts`), separate from Start together's. A reaction is a clue as well, so it's kept at the minute and heard the same way. Changing one or taking
  it back adds a row to `reactions` instead of changing one, because someone who's behind still has the one from before. Anything new that shows, counts or sends a message about what was said gets a case in
  `server/test/talk.test.ts`.
- **Boxes talk** (`web/src/stage.tsx`): words pop out of the box of whoever said them, and what was said is kept with the show in History (the owner's choice,
  26 December 2026, over a plain list of messages). Apart from that it's used like any other chat, which the owner asked for: on a phone the screen never
  scrolls, only what's said does. What you're typing is at the very bottom or on top of the keyboard, which stays up when you send and when you scroll back
  (the owner's choice, 27 December 2026, over putting it away for more room to read), and the TV's part is at the top. Your own words are on the right, there
  the moment you send them, and say so when they couldn't be sent. Something new that's tapped while typing gets `onMouseDown={keepTyping}`
  (`web/src/keyboard.ts`), or it puts the keyboard away.
- **Reactions work as in iMessage, which the owner asked for** (`web/src/reactions.tsx`): hold what someone said or tap it twice, and pick one of six. Each person has one
  on each thing. It's in their box's color, and holding shows who that is with their box and name. They're only on words, photos and GIFs, and go with them. A phone never moves what's
  being read to make room for one, so they sit over a corner. One that's put on lands hard, knocks the words, and does something of its
  own (`web/src/landing.ts`; the owner asked for more than a small pop, 27 December 2026). Yours comes over from where you picked it. A new one needs its moves in `MOVES` there, and a feel.
- **During a show, a tap throws popcorn**: someone else's box throws it at them (the owner's choice, 26 December 2026), and your own uses what you're holding,
  as on Now (the owner's choice, 27 December 2026, over it always throwing popcorn in the air, which it still does with nothing in your hand). A remote does that too
  (`worksHere`, `shared/acting.ts`), because its sign would look as if the show was paused, beside the button that pauses it. Nothing under your box says that it can be tapped, which the owner had taken out.
  It isn't pulled off and flung as on Now, because eyes are on the TV. It belongs to that minute of the episode, so it never hits anyone on Now, and what somebody used is kept and heard
  the same way (`used`, `shared/talk.ts`). A prize looks like what they had on before it to whoever hasn't looked at that question yet (`asSeen`, `views.ts`).
  While everyone gets ready, before the start, there's no minute for it to belong to: a tap throws it live, to Now as well, and it isn't kept in History.
- **What's said during a show acts itself out** (`shared/acting.ts`, tested; `web/src/fun.tsx`; the owner's choice, 27 December 2026, all four of the ideas in a mock). Capitals are a shout that makes
  everyone flinch, a laugh bounces, "nooooo" swells, and "awww" lets go of hearts (`actOf`). Popcorn that hits somebody sticks to the last thing they said (`stuckOn`), and when three people are
  loud within ten seconds everyone's popcorn goes up and rains on what was said (`uproars`), at most every minute and a half. None of it is saved: it's worked out from the lines that person has been
  sent and the minute they're at, so it's the same on every phone, still there after opening the page again, and never a clue. Something new here has to work like that too. All of it is short, and
  nothing keeps moving by itself, because eyes are on the TV.
- **Popcorn that's stuck to words is small and behind their top edge**, away from the corner where reactions go (`--clear`, `place` in `stage.tsx`; the owner's choice, 27 December 2026, over big pieces on top
  of them, which took away from the reactions).
- **Tricks in the chat run in the same engine as on Now** (`ChatEngine`, `web/src/fun.tsx`, over `Engine`, `toss.tsx`), so a new thing to hold works there by itself. What's left lying about goes back to a box
  that's short of it, or away (`tidyAway`, `shared/toss.ts`), because it would be in front of what's being read.
- **The scenery from Now is behind the chat too** (`web/src/behind.tsx`; the owner's idea, 27 December 2026), only to look at, and dimmed so what's said is easy to read. Whoever is in the canoe sits in it: its near side is in
  front of the bottom of their boxes, under their faces. A show without scenery has the plain window.
- **Nobody gets a message that there's an episode to catch up on** (the owner's choice, 26 December 2026). Now says so when they open the app.
- **The demo is the real app over a database in memory** (`server/src/demo.ts`), at `/demo` with a cookie of its own, so nothing in it can reach the
  real group: no email, no notifications, and no way to send a link. Something new that takes more than one person needs the pretend people to do
  their part (`cast.ts`), or it can't be tried. They only ever use the API, so they're held to the same rules as anyone. One is a guest, because nobody can be sent a link there. Everything they say
  and watch is made up (`script.ts`). A new screen's links go through `A` and `go`, and its requests through `api` or `addressOf`, which keep it inside.
- **Migrations** (`server/src/db.ts`) are append-only once the app is online: add yours at the end and its hash at the end of `SHIPPED` in
  `server/test/migrations.test.ts`.
- **Node runs the server's TypeScript directly**: `.ts` in imports, `import type` for types, no enums or parameter properties.
- **To people, it's their popcornhead** ("your popcornhead", never "your box"; the owner's choice, 27 December 2026, over "avatar", "character" and keeping "box"). The code, and these
  notes, still say box. "Box" on a screen is only the body with that shape, and the mystery box.
- **Each person has a popcorn box.** Its color is theirs alone (`shared/boxes.ts`) and always means that person. A guest's is white
  (`GUEST_BOX`, the owner's choice, 27 December 2026), so read a color with `boxColor`, and draw on it in `creamOn`, never from `BOXES` by itself. What it wears (`shared/outfit.ts`) is up to
  them, and two people can wear the same thing. How full it is is their answer: full is yes, kernels are not yet, a lid is no, so nothing it wears may hide
  that. Draw it with `Box` or `People` (`web/src/popcorn.tsx`, `ui.tsx`), never a dot or initials.
- **What holds the popcorn is a choice too**: a box, a tub, a slim paper bag or a microwave bag (the owner's choice, 27 December 2026; what was turned down is at the
  top of `web/src/bodies.ts`, where they're drawn). It's called Body on the page where you make yours, whichever it is. How wide each is
  to popcorn is `half` (`shared/outfit.ts`), and what's inside it, on it or thrown at it asks for that, so a new one only needs a drawing, a number and its place in the
  outfit code. Look at everything there is to wear on a new one, in all three moods. A pattern is told which body it's on, and clothes are cut to its front. Everyone
  has the box until they pick another.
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
- **Anyone can ask everyone a question about what's on** (`shared/questions.ts` has its rules, and `server/src/questions.ts`), with answers to pick from, none of them
  being one too, and an episode that guesses lock before. Right means all of it, exactly, so it's possible that nobody is.
  A question gives things away in more ways than its answer: `questionsFor` is the only place that answers with one, and it holds back the question itself from
  somebody who hasn't seen as far as whoever asked, everyone's guesses until they're locked and that person has seen that far, and what happened until they tap to
  look. A message about one never says what it asks. Anything new that shows, counts or sends a message about one gets a case in `server/test/questions.test.ts`.
- **One question for each title is for its prize, which is the only thing anybody wins** (`server/src/prizes.ts`; the owner's choice, 27 December 2026). It's something to
  hold from that show's set, marked `prize` in `shared/outfit.ts`, and only whoever won it can have it on. What's saved is what they guessed right
  about, never the thing, so it can be won before there's a prize, and it's theirs once one is drawn. A new set gets a prize that looks like a better one of something
  in it, as the gold flare gun does. Correcting what happened moves the prize, and takes it off whoever loses it. A prize that's on gives away that its person
  won, so anyone who hasn't looked yet sees what they had on before it (`had_on`).
- **The prize always goes to somebody, as long as anybody guessed** (`closest`, `shared/questions.ts`; the owner's choice, 27 December 2026, over nobody winning it unless they
  got all of it right). Everyone who got all of it right wins. When nobody did, it's whoever got the most right, and when that's a tie, everyone votes on who gets it (over
  all of them sharing it, and over whoever says what happened also saying who was closest). With only one answer to pick, every wrong guess is as wrong as the next, so everyone
  who guessed is tied. Nobody votes for themselves, so between two it's up to the others. It ends once everyone has voted or `VOTE_DAYS` have gone by (`settlePrizes`,
  `server/src/questions.ts`), and when the vote is a tie too, they all win. How somebody voted is never told to anyone else. That there's a vote at all says nobody was right, so nobody
  hears of one before they've looked at what happened, and who won is a second thing to look at (`opened`, 1 and then 2).
- **Weekly questions ask themselves** (`shared/weekly.ts`, `server/src/weekly.ts`). They're ordinary questions asked by nobody, one of each for the next
  episode, and they never send a message. Who holds the item is never saved: it's worked out from the answers each person has looked at, so someone who's
  behind still sees who had it. Each show words the one that passes the item itself (the owner's choice, 27 December
  2026). Their answers list everyone, and `Weekly.gone` hides who has left (only answers to a question marked `leaves`), again only as far as that person has looked.
- **Each show's passed item is drawn by hand, for the other hand** (`web/src/passed.ts`, named in `ITEMS`; the owner's choice, 27 December 2026, over a
  season-long collection, and over the app or AI making them). A new set gets one, though often only a few episodes in, and until then it's a mystery box.
  Each does something of its own when it's tapped on Now, on every phone (`web/src/passing.ts`), so a new one needs that too. It's drawn at rest, with no
  sparks or anything else that looks caught halfway (the owner's choice, 27 December 2026).
- **In The Jungle the passed item is the scroll, and whoever has it can vote one of the others off the island with it** (`SCROLL`, `shared/weekly.ts`; `server/src/exile.ts`; the owner's idea, 27 December
  2026, over the ferro rod, which is a tool now). It's the only passed item that's good for something: one vote for each time they win it, and then it's drawn as used. It only changes where that person's
  popcornhead is on Now. They can still do everything, their answer still shows on the ticket, and nobody gets a message. It lasts until the next night starts (over a day, because the app isn't used the same way between nights), or until
  the group has watched on without setting one. There's one person out there at a time, and a second vote brings the first one back: refusing it would tell somebody who can't know of the first.
  It gives things away twice: that there's a scroll waits until you've seen its episode, and until then you see the ferro rod in that hand, and who used it on whom waits until you've looked at that week's answer. `exileOn` is the only
  place that answers with it. Anything new that shows it gets a case in `server/test/exile.test.ts`.
- **Whoever is voted off fires a flare gun, and a helicopter comes for them, lets down a rope ladder and drops them on an island with a shark** (`shared/exile.ts` says where everything is when, tested; `web/src/exile.tsx`, `ride.ts`; the
  owner's choice, 27 December 2026, over them only being on the island from then on). It comes back for them when the next night starts. Each phone plays it once, when Now is in view, and keeps what it has shown. It takes
  its time, because the owner thought that it came too fast at first. The sea and the island are only there while somebody is on it (the owner's choice, over them always being there), though on the beach there's always the sea, so only the island comes up. Whoever flies past the trees on the right is
  behind them. The shark swims forward, and in front of whoever is out there. With less motion turned on they're just there. A popcornhead is only moved by its `.rides`, so what's thrown at it still hits it, out on the island too.
- **The helicopter's wind moves the whole camp** (`shared/wind.ts`; what's drawn is `web/src/wind.ts` and `gust` in `camp.ts`; the owner's idea, 27 December 2026): leaves, vines, the roof, the canoe, fires, loose popcorn, crabs and hats, which all come
  back. It's hardest right under it. None of it is ever a hit, and it never changes how full somebody is. Something new in the scenery that would move in wind gets a `gust`, or `leans` when it stands up from its foot.
- **Seeing who won is a moment of its own** (`web/src/reveal.tsx`; the owner asked for something exciting and inspired by the show, 27 December 2026). It plays over the
  whole screen once somebody taps to be told what happened, or has just said it, and never before. Everyone who guessed is on that show's set, each answer takes off whoever can't win anymore,
  and the winners are who's left. What happens when is `shared/reveal.ts`, tested: whoever is wrong goes as late as can be (`orderOf`), and people go one at a time, because
  each can light up the whole screen, which more than three times a second isn't safe for everyone. Anyone can skip it or watch it again, and with less motion turned on it isn't there at all.
- **Each show's set has a scene for that** (`SCENE`, beside its things; `web/src/scenes.ts`), so a new set gets one too. Whoever is out leaves the way people do on that show: in Outlast everybody
  holds a flare gun (`holds`), whoever is out fires theirs, and their fire goes out. Take it from the show's rules, never from what has happened in it. Anything without a set is on a stage in the colors of its picture.
- **On Love Is Blind it goes as it does on the show** (`doors`, `web/src/pods.ts`; the owner's choice, 27 December 2026, over doors that shut on whoever is out): a goofy flashback of everyone who guessed, with what they
  guessed, then what happened, and then the big doors open on the winners. Nobody can tell who's behind them before that, or whether anyone is, so nothing before it depends on who was right (`shared/reveal.ts`, tested). The
  viewer's own answers are the only ones marked. A flashback is something anybody might get up to in a pod, never what somebody did on the show, and it has to work on every body, with the person's own box in it.
- **Love Is Blind's set waits until it's on** (`waits`, `shared/outfit.ts`; the owner's choice, 27 December 2026): a gold goblet for everyone, and the Just-married goblets as
  its prize, over a jeweled goblet, a diamond ring and a trophy. A screen lists the shows in `s.sets`, never all of `SHOWS`, or a set that waits is seen early.
- **Each show has a title drawn for it** (`ShowTitle`, `web/src/draw.ts`; `TITLES`, `web/src/parts.ts`): its name in crooked letters, with something from the show
  at each end. Keep the letters light, because dark ones close up inside the line around them. Look at it as a card and as a narrow band. With more than one show that's out, the Shows tab is a wall
  of these to pick from, and the other tabs list everyday things and then each show's, in sections that fold up (`web/src/titles.tsx`). Both are the owner's
  choice, 27 December 2026, over one long list, folding the shows up in the Shows tab, and a row of them to swipe.
- **Without a show, there's only what somebody might really have on or be holding at home on a normal night** (the owner's choice, 27 December 2026, over a bit
  of everything), so a show's set is something special when it comes. Don't add to it. The rest of the first things are put away (`away`,
  `shared/outfit.ts`), with the kind of show each would suit. Look through those when a show gets a set: one that suits it can come back as part of it. A
  screen lists what `offered` or `offeredBySet` answers with, never `choicesOf`. Whoever has something on that's put away keeps it until they take it off, and it stays in
  the outfits they've saved, so it still has to be drawn and do what it does.
- **An outfit code is the outfit itself, written as 15 letters and digits** (`shared/outfitCode.ts`), so nothing is saved and it works for good. It's 20 when there's no
  room for it in 15, which is mostly when a color for clothes has been picked (`SIZES`). Something new to wear also goes at the end of its list in `NUMBERS` there, and a new part at the end of `ROOM`. Neither order ever changes, and
  `server/test/outfitCode.test.ts` says so when something is missing. A code
  never has their popcornhead's own color in it, and what's put away stays off for whoever uses one (`wearable`). It never has a prize in it either (`sendable`), because whoever got it
  would learn that its sender won.
- **An episode ends with Roll credits** (`web/src/credits.tsx`, `shared/credits.ts`; the owner's choice, 27 December 2026, over a bow from each box and dumping your popcorn).
  One tap speaks for a home, as I'm ready does (`sawIt`), and ends its chat. The words roll as real credits do while everyone's boxes fade in down the sides (over one box at a
  time in the middle), and then it asks what cosmetics they'd like to see added from that episode, each suggestion a speech bubble from whoever made it, with the boxes of who
  else wants it inside. An award nobody did anything to get isn't shown.
- **Names in the credits are in each person's color, in crooked letters with a box's cream outline** (`Sticker`, `web/src/titles.tsx`; the owner's choice, 27 December 2026, over plain letters on a page that's
  always dark, and over a front row along the bottom). On a pale page the colors by themselves can't be read, and the outline is why none has to be changed. What isn't about a person is never in a color somebody
  could have. Whoever's name goes by the middle hops, and everybody does at "The end", which stops there for a moment. When is worked out as it starts (`useRoll`, `web/src/credits.tsx`), from how far down each name is.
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
- **Popcorn on Now can be pulled off and thrown** (`Tossing` and `TossBox`, `web/src/toss.tsx`). It never changes an answer or what a box says, and nobody
  gets a message about it. What moves and where it lands is `shared/toss.ts` and `shared/pile.ts`, which know nothing of the page, so
  `server/test/toss.test.ts` can throw it about at random and check that none is left hanging in the air. Run that after any change to them, or to a
  shape in `shared/outfit.ts`, which is where the pieces of a full box are.
- **Popcorn is live between phones** (`shared/thrown.ts`; `web/src/thrown.ts`, `server/src/tossing.ts`). Only the phone it was thrown on decides whether it
  hit, and says how it was going when it did. The others play that throw again from box to box (`replay`, `shared/toss.ts`), because no two screens are the
  same size, and what they play never counts as a hit. A blade or an umbrella that's up blocks popcorn for everyone, so a throw can come with `blocked`
  instead, and then it's played as blocked and nothing is saved. A hit is saved as well, up to `MOST_WAITING`, and stays until it has landed on that person's
  own screen, so nothing is lost when they're away or their box is out of view. Nothing says who has the app open: only throwing, using a tool on somebody, tapping what somebody is
  holding, or waiting at the beach for a race, shows it.
  A guest is sent it and can throw only on their own night. They have no Now for a hit to wait on, so what hits them is never saved.
- **A piece in a hand goes in front of every box when it's moved slowly, and hits the first one it comes to when it's swung** (`swing`, `SWING`, `shared/toss.ts`).
  By the time a finger lets go of a hard throw it's already past who it was meant for, so waiting for that sends popcorn straight through people. A test
  throw has to travel there too, a little each frame, as `throwFrom` in `toss.test.ts` does. Something new that popcorn can meet has to be asked about in
  `swing` as well as in `fly`, or a hard throw goes through it.
- **A hat wobbles when popcorn hits it, and a hard throw knocks it off for a few seconds** (`shared/hat.ts`), only on Now. A new hat that sits on top of the
  popcorn needs its size (`sits`, `shared/outfit.ts`), and `tied` when part of it hangs down over the box, or popcorn goes straight past it. Ears, horns and
  anything else that's part of the box have neither. A hat can't be picked up, because it would get in the way of the popcorn under it, and it mustn't keep
  popcorn out of the box. An animal `hops`: it goes back on its own legs, so its drawing needs every way it holds itself (`poseOf`), as the frog's does.
  What's off, hats and crabs alike, lands on the popcorn that's lying about as well as on the tabs and the ticket (`under`, `shared/hat.ts`), so it's drawn in front of it.
  The hand vacuum takes in any hat it comes near, on its box or off it, and keeps it until it's let go of. Then the hat is spat out and goes back on by itself, so
  nobody loses one (`goIn` and `spit`, `shared/hat.ts`). One on a box holds on for a moment first, and one that's `tied` only tips and shakes. Crabs stay out of it.
  When the hand vacuum comes near an animal, on its box or off it, it's pulled in and hangs from the rim until the vacuum is let go of or swung hard (`hang`,
  `shared/hat.ts`; the owner's choice, 27 December 2026). So its drawing also needs arms that reach up (`cling`), and its hands are drawn on the vacuum.
  It has to look like it's having fun on a swing. With wide eyes, a scream, shaking and stretched arms it looked like it was being sucked in and about to
  die, which the owner didn't want.
- **Now has a tray of tools behind the tabs: a vacuum, a scoop, a duster and a paddle, and in the jungle a ferro rod** (`web/src/tools.tsx`, drawn in `toolArt.ts` and `vacuum.tsx`; what they do to
  popcorn and people is in `shared/toss.ts`, and their sizes and what's in the scoop in `shared/tools.ts`). It's the owner's choice, 27 December 2026, over a vacuum that came
  out when there was a mess and went away again: a tool is always there and never in the way. Closed, only the tray's pull shows, and beside it the end of the last tool that was
  used. With a mess that's the vacuum, which stays in the corner and wags (over climbing out onto the floor). The pages for getting in have no tray, only the
  vacuum, which comes to the corner once somebody has pulled off some popcorn and then stays, or it would be over the form. With the scenery over the full screen, the ground
  goes on below everyone (`--ledge`, `styles.css`), so none of it is over somebody's box, and it stays above the bar at the bottom of an iPhone (`--below`). Loose popcorn never lies behind any of it: the pull and the tool beside it
  are solid (`corner`, `Room.tray`), so it rolls off them to the left, and it lies on top of the tabs without hanging over them (`low`, `shared/toss.ts`).
  There it's a toolbox instead of the pull (`.crate`), because with no tabs to stick out from behind, the pull was a dark block standing by itself. Everyone moves up when it's opened.
- **A tool is used by dragging it, and thrown like anything else** (all the owner's choice, 27 December 2026). It hits people, falls, lies there a second and jumps back, as a hat does (`Hat`,
  `shared/hat.ts`). With a mouse it stays on the pointer with no button down, because dragging one for long is hard on a laptop, and a click lets go of it (over a "Put back" button). What's in
  the scoop is only pushed along by it (`Scoopful`, `shared/tools.ts`), so a flick that stops short throws it, which is the only way to on a phone without letting go of the scoop. The paddle
  is drawn flat, with a straight edge between the red and the wood: rounded, it looked like a maraca.
- **Only what a tool does to somebody is told to other phones** (`Tooled`, `shared/thrown.ts`; `/popcorn/tool`): a thrown one that hit them, or a duster that made them sneeze.
  Popcorn that's batted, flicked or tipped out is a throw like any other. Cleaning up is only seen by whoever does it, and so is all of it in a scene from History (`local`). A thrown tool is never saved as a hit, and a blade or an umbrella
  keeps it off. The paddle leaves alone what's on its way to somebody else, as a blade does. A new tool needs a drawing, its places in `SPECS` (`web/src/tools.tsx`), its size, and what
  it does to each kind of thing on the page. What a finger lands on has to be an element of its own (`.grip`), because on a drawing a finger scrolls the page.
- **The ferro rod sets loose popcorn on fire** (`shared/fire.ts`, drawn in `web/src/fire.ts`; the owner's idea, 27 December 2026), and it's only in the tray while everyone is in the jungle (`toolsIn`, `shared/tools.ts`). It takes a few strikes. Fire spreads to
  what's beside it and burns it to ash, and pieces that burn close together make one bigger fire (over a little flame for each). A piece that's thrown at somebody makes them cough, on every phone (`lit`, `Thrown`), the rain puts all of it out, and a hat or
  a crab that's lying in it hops away. What's in a popcornhead never burns, because how full it is is somebody's answer. Each phone burns only what's lying about on it.
- **Tapping what a box is holding does something, on Now and during a show** (`shared/tricks.ts`, and `use` in `shared/toss.ts`; the owner's choice, 26 December 2026): the
  flare gun fires, the gold one sets off fireworks instead (the owner asked for it to do something of its own, 27 December 2026), the remote pauses everything, the clapperboard sends all the loose popcorn and hats back, the torch pops popcorn, the foam hand starts a
  wave, the machete cuts popcorn in half as the sword does, the coconut's umbrella keeps it off, the toucan goes and eats some, the balloon bursts at the third tap, the prize money
  rains on everyone, the hermit crab goes to get a piece of popcorn to wear, the soda fizzes over and shoots what's lying about into the air, the handful of popcorn is
  thrown up, the pizza is eaten and its crust bounces off everyone beside them, the controller makes everyone jump, the bow and arrow shoots a rubber plunger at a seagull (below), and the Just-married goblets clink (below). Everything else only gets held up. Nobody gets a message, and none of it changes an answer or leaves popcorn in a box that hasn't said. A tap on the front of the box counts too, because a hand is too small to hit. So a second tap is only another tap: two of them used to shake off what had landed on the box, and the owner had that taken out (27 December 2026). All of it goes by the clock in `toss.ts`, never a timer of its own
  (`later`), or the remote can't stop it. A flare that's fired burns out, because one that stays lit means they can't make it.
- **A tap on what anybody is holding does the same on every phone that has Now open** (`Used`, `shared/thrown.ts`; `/popcorn/use`; `follow`, `shared/toss.ts`;
  the owner's choice, 27 December 2026, over it only being seen by whoever tapped). So the remote stops everyone's popcorn, and whoever taps next starts it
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
- **The prize money, hermit crab, soda, popcorn, pizza and controller do what they did in a mock** (the owner's choice, 27 December 2026). What comes off them and isn't popcorn (bills, drops of soda, a
  crust, a shell, hearts) is a `Prop` (`shared/toss.ts`, drawn in `web/src/props.tsx`): nobody can pick it up, and what it bumps into is never saved as a hit. What's used up
  comes back by itself after a few seconds (`stock`), and until then a tap only holds up what's left. What a held thing hides or shows is a group with a name in its
  drawing, and everywhere but on Now the drawing is shown as it is, so it has to look right before anything has been tapped.
- **Holding your own box on Now opens everything you could hold instead** (`web/src/holding.tsx`; the owner's choice, 27 December 2026, over a button under the
  boxes and a row along the bottom that stays open). Slide to one and let go, or let go and then tap one. Your boxes try on what the finger is over, and a pick
  is saved right away. A plain tap still uses what's in your hand, and opens this when that's nothing. Each device is told about it once. A new trick needs a few words in `TAP`
  there, short enough to fit beside its name. Saved outfits are a row at the top, tried on and picked the same way. It lists what Settings does, so ask `offeredBySet` with what they've won (`wonBy`).
- **Something else in a hand never changes the rest of the box** (`seat`, `shared/toss.ts`), because trying things on would fill it up again and put its hat back. What it was
  doing with the last thing is over, so a trick that does something later checks that it's still being held. What somebody puts on is told to the
  group's other phones at once (`tellChanged`, `server/src/tossing.ts`), and it's sent with nothing thrown, so nothing on a screen moves for it.
- **A blade or an umbrella that's up keeps popcorn off its person on every phone** (`blocks`, `shared/tricks.ts`), whoever tapped it. What's thrown at them stops at
  it on the phone it was thrown on, and that phone still decides. One that was already on its way is up to their own phone.
- **A machete or a sword cuts popcorn in half** (`slice`, `shared/toss.ts`; the owner's choice, 27 December 2026, over hitting it back at whoever threw it). The halves fall past
  every box until they land, or cutting one piece would hit two people. After that they're loose popcorn like any other, and one that's thrown says so (`half`). Half
  a piece cut again is only crumbs, or two blades would turn one piece into more and more. A box swallows a half that lands in it, and a kernel that's cut never pops.
- **The tree frog ribbits and catches flies by itself** (`web/src/frog.tsx`), only on a `lively` box: Now, your own in Settings and the one being dressed. It
  stays still everywhere else, above all in the chat during a show.
- **The tree frog catches about one in three of the throws that come near it, only on Now** (`snap`, `shared/toss.ts`), before they hit whoever is wearing it. It has one
  chance at each throw. The phone it was thrown on decides, and sends it as `caught`, which is also `blocked`, so it's never a hit and every other phone shows the frog eating it. A blade or an
  umbrella that's up gets it first. Tests about something else that's thrown at a frog set `catches` to 0.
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
- **The crabs in the Outlast set climb on the outside of a box, and popcorn that hits it knocks a few off** (the owner's choice, 26 December 2026, over crabs
  that were part of the pattern). So they aren't in the drawing of a pattern, a face or a hat: where each one goes is `shared/crabs.ts`, and one that's off is
  a small `Hat`, only on Now as hats are. They stay off the kernels, the front of the lid, the eyes and the mouth, which say what someone's answer is.
- **Settings is a short list that says how everything is now**, sorted by who a change is for (you, your TV, the group, the app), with those people's popcornheads standing on it, and each row opens a page of
  its own (`web/src/screens/Settings.tsx`, `SettingsPages.tsx`, made from `web/src/settingsParts.tsx`; the owner's choice, 27 December 2026, over rows that open in place, a tab for each of
  you, your TV and the group, and everything open on one long page). So a new setting is a row with what it's set to, under whoever it changes things for, and its page. A red button in the list is only for something
  that needs doing. What's picked from a few things is saved as it's tapped (`useTapped`), and only a form has a Save button. A link to something in Settings goes to its page, never to the list.
- **There's a checklist of what to have drawn before a season starts** (`shared/checklist.ts`, `web/src/screens/Drawings.tsx`; the owner asked for it, 27 December 2026): the set, its title, the scene
  for who won, the prize, the scenery, its way in and the passed item, with what's there already checked off. It's only for whoever has been in the group longest (`isKeeper`), who's reminded on Now, and by message,
  once a show is picked, has a night or is on (`drawings`), and can open it before that from any show on the shelf. Nothing is checked off by hand: `checklistFor` asks what draws each thing whether it's
  there. So something new that every show gets drawn for it goes in `DRAWINGS` and `checklistFor`, or nobody is reminded to ask for it.
- **While there's scenery for what's on, the group has some around everyone's boxes on Now** (`shared/scenery.ts`; so far a camp in a drawn jungle, for Outlast: The Jungle). There's one for the group, anyone in it
  can change it, and everyone sees it change. A new thing needs an entry in `THINGS`, a drawing in `web/src/camp.ts` or `room.ts`, and what a tap does (`shared/stir.ts`, `LASTS`), and it's taken from the show's setting, never from
  what has happened in it. An id that has shipped is never renamed or removed.
- **Scenery goes with the place a season is in, and most things with that season alone** (`PLACES`, and `from` and `season` in `THINGS`; the owner's choice, 27 December 2026, over all of it going with the show). So
  something new from what's on gets that season's number, as the crab tree has. Only what suits the place in any season (a palm tree) goes without one, and only what suits the show anywhere (a campfire) is from the show
  itself. Another season in the same place has the same camp, without what was only from the last one. A season somewhere else has the show's picture and no scenery until its place is drawn (`BEHIND`, `web/src/camp.ts`).
- **A place can have more than one background, and anyone picks the one the group has** (`BACKGROUNDS`, `shared/scenery.ts`; the owner asked for it, 27 December 2026, because Outlast: The Jungle is on a beach as well). Only what's behind the
  things changes, so everything stays where it was put, and the way in, the rain and what can be put there go with the place, whichever background it has. What's finished keeps the one it had. The first one listed for a place is there until somebody picks another. A new one needs its entry there and a
  drawing in `behindIn` (`web/src/camp.ts`; the beach is `web/src/beach.ts`) for each of the three lights below, with the ground coming as far up as the jungle's, or things stand in the air. In The Jungle it also needs the way out to the island (`WAYS_OUT`, `shared/exile.ts`; `sea` there), and leaves that move in the helicopter's wind. It's never from an episode: `sceneryOn` answers with it for everyone. A guest has the first one.
- **It's day, sunset or night in all of it, by the clock where the group is, and a button on the scenery goes from each to the next for everyone** (`shared/daylight.ts`, tested; `lightOn`, `server/src/scenery.ts`; `web/src/dawn.tsx`; the
  owner's idea, 27 December 2026, over a sunset and a night beach as backgrounds of their own). One that somebody picked lasts until the clock would change it, and tapping around to what the clock says gives it back. It's only colors, and the dark around a fire (below): nothing moves or is
  added, or it would jump while one light comes up over the other. While it does, both are on the page, so what moves one moves both, and a name (`id`) in a drawing is each light's own (`named`, `web/src/tint.ts`). What stands there is darkened
  from its drawing for the day (`thingIn`), so a new thing gets all three by itself. Popcornheads, what comes off them and fires are as bright as ever (but for their shade by a fire, below), because how full a popcornhead is is somebody's answer. In the living room only the window changes. The race
  has the light there was when somebody got there. What's finished keeps the one it had.
- **At night with a campfire, the fire is the only light in the camp** (`shared/firelight.ts` says how far it gets and where shadows fall, tested; `web/src/firelight.tsx`; the owner asked for it to feel darker, with
  shadows on things, 27 December 2026). It's one dark over everything behind the front row, with rings of light around the fire, flat like everything else and never a gradient. A shadow is a piece of that same dark, so none is ever
  darker than where there's no light. What's beside or in front of the fire has its shadow on the ground (`liesBy`), and what's behind it has a bigger one on whatever is further back (`loomsBy`). A new thing gets one by itself, and
  `casts` (`CAMP`) says what it's of when that isn't all of it. The light is as big as the fire (`lightOf`), so it's gone in the rain. In the chat and on a card in History it's the same without the flicker.
- **Popcornheads are never in that dark themselves, but they're shaded on the side that's turned away from the fire**, and what they're holding has a shadow on their front (`web/src/shading.tsx`; the owner asked for shadows on them, 27 December
  2026). It's light enough to see their answer and their face through, it's never all over them, and it goes under their face or beside it. All of it is made from the drawing itself, so something new to wear or hold is in it by itself, and a flame somebody
  is holding (`flicker`) stays bright. Whoever isn't in their place has none. The moon lights the island while somebody is there, so a new background needs its moon in `MOONS`, right over its island. While somebody is in the lean-to, the dark
  is in two halves (`halved`, `scenery.tsx`): behind them, and again over only what's in front of them. Everybody is drawn a few times for this, so while the fire is out none of it is drawn, and anything that changes in every frame is set on the
  shadows alone, never on the whole camp. That made rain slow.
- **What a new show has behind everyone is covered up on Now until each person unveils it** (`shared/unveil.ts` says what happens when, tested; `web/src/unveiling.tsx`; the owner asked for a big to-do, 27 December 2026).
  In a place with a way in drawn for it, everyone goes in (`WAYS`, `web/src/ways.ts`; `way` in `PLACES`): in The Jungle they push through the leaves and look around as things come up. Everything else gets a curtain, which opens on the
  scenery, or on the show's picture while it has none (the owner's choice, 27 December 2026, over a sheet to pull off, and over the same thing for every show). So a new place needs a way in of its own, taken from what it's like to
  arrive there, and has the curtain until it's drawn. It plays over the whole screen once for each person, for each season in each place. They can skip it or play it again, and with less motion turned on there's no cover at all.
- **There's little scenery when a season starts, so how long it takes goes by how much is there** (`planOf`), and whatever is put there later comes up on Now the first time each person sees it (`fresh`, `server/src/unveil.ts`), and
  then does what it does when it's tapped. A new thing gets all of that by itself. What each person has seen is theirs alone, and is only ever compared with what `sceneryOn` answers, so nothing tells of something from an episode they haven't seen.
- **While nothing is on, everyone is in a living room** (`HOME`, `shared/scenery.ts`; drawn in `web/src/room.ts`; the owner's idea, 27 December 2026), and what the group changes in it is there the next time. It's
  only for when nothing is on: a show without scenery still has its picture. As with clothes, it only has what somebody might really have at home.
- **Something in the scenery that's from an episode waits until you've seen it** (`episode`, `THINGS`; the owner's choice, 27 December 2026, over everyone seeing it right away). `sceneryOn` (`server/src/scenery.ts`)
  is the only place that answers with what's there, and it leaves out what waits for you. So does a tap on it that's told to the other phones (`whoKnows`). Anything new that shows or tells one gets a case in `server/test/scenery.test.ts`.
  The owner mostly asks for new things after the group has watched what they're from. When the owner doesn't say which episode that is, ask how far the group has got, and use that. What the place is only like, as ferns are, has none.
- **A card in History shows the whole scene it was left with** (`web/src/still.tsx`; the owner's choice, 27 December 2026), with everyone's boxes standing in it,
  in place of the picture. It's only to look at: its own page is where it's tapped and moved.
- **The cards on the shelf are lively** (`web/src/lively.tsx`; the owner's choice, 27 December 2026, over standing them on a drawn shelf as cases): the box on top sways
  and throws popcorn when poked, an idea that has waited `DUSTY_WEEKS` has a cobweb, and one that isn't out is behind a curtain. Nothing is sent or saved.
- **The show's picture is always somewhere on Now** (the owner's choice, 27 December 2026). While there's scenery where it usually is, it's at the top of the card about how far everyone is. The scenery was tried in front
  of the picture first, and covered most of it.
- **On a phone that's held upright, the scenery in full screen is further back** (`backBy`, `shared/scenery.ts`; the owner's choice, 27 December 2026, over making it bigger and swiping to see the sides, and over leaving it as a strip
  along the bottom). Everything behind the front row goes up in one piece, so what the group has placed never moves in relation to anything else. Spreading it out to fill the screen better was tried, and the owner said that it moved the
  furniture around. The ground or floor of a place is drawn by how far back it goes (`floor`, `behindIn`), and something new that's drawn over the scenery asks `sceneIn` where it is, or it's too low there.
- **Only the canoe can come in front of the boxes** (`settled`, `shared/scenery.ts`), because how full a box is and its face are somebody's answer. It stops between two people, and
  whoever is in it sits up high enough that its side is under their mouth, and it's big enough that their feet don't show under it (`boat`), however wide the screen is. It's a shape that's seen from any side as it goes around (`web/src/canoe.ts`), because
  a drawing of its side that was only made narrower looked like a cup when it was end on.
- **A tap on the scenery does the same on every phone** (`Volley.touched`; `touch`, `shared/toss.ts`), by the clock in `toss.ts`, so a remote stops it too. A crab that's off its
  tree is a small `Hat`, as one that's off a box is, so it falls to the bottom of the page as everything loose does (the owner asked for that, 27 December 2026), lies there and jumps back. One can also be pulled off
  and taken anywhere on the page: it's only where somebody dropped it on their own phone, and on the others it drops off the tree. Popcorn goes past the crab tree as if it weren't there,
  and only knocks crabs off, or a throw would end differently on another phone. None may be left lying on the lean-to's roof, because the lean-to can be moved.
- **Everyone in the scenery reacts to the rain** (`shared/wet.ts`, tested; faces in `web/src/wet.ts`; the owner's choice, 27 December 2026, all five of the ideas in a mock). A face takes it the way its eyes
  say, or else its mouth (`takesRain`): it catches drops, enjoys it, glares or shivers. So new eyes or a new mouth that's cross or scared goes in the lists there, or it catches drops like any other. Popcorn goes limp, but
  stays well over the rim, because how full a box is is somebody's answer. A coconut's umbrella opens by itself, and whoever is beside it leans in. Crabs dance, frogs ribbit, and when it's over they shake it off one after another. Water
  is a `Prop`, so none of it is ever a hit. Everything new that's out in the rain has to be as it was once it's over (`server/test/rain.test.ts`).
- **One popcornhead has a nap in the lean-to now and then, and one goes under it when it rains** (`shared/hut.ts`, tested; `web/src/lodger.ts`, `hut.tsx`; the owner's idea, 27 December 2026). There's room for one. Who naps goes by the clock,
  the group and what's on (`napAt`), so it's the same person on every phone, nothing is sent for it, and it never shows who has the app open. A tap on them or on the lean-to wakes them for everyone (`out`, `Touched`), and so does anything that hits
  them. Who gets out of the rain is up to the phone it was tapped on (`under`). Nobody goes when they'd be mostly behind the others (`seenIn`), and nobody else's place changes. Asleep, their eyes are shut, which otherwise means that they can't make
  it, so what's over their head stays in view, there are Zs, and nobody may be drawn asleep without them. Behind the front row there are layers for this (`.layer-of`, `styles.css`), and only the lean-to's hanging leaves are in front of whoever is in it.
  What moves somebody away from their place first asks `clear`, as the helicopter does.
- **The rain puts out every fire in the scenery**, a torch in somebody's hand too (`weather`, `shared/toss.ts`; the owner asked for the campfire, 27 December 2026). It smokes, pops nothing, and catches again by itself about two seconds after. A new
  thing with a flame asks `burning`.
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
- **A page or card about one show or game takes its colors from the picture** (`shared/look.ts`, `inLook`). Everything else is the app's own butter
  yellow, with the main button in cherry. Screens use the names at the top of `web/src/styles.css`, never a color, so a piece works on either.
  `server/test/look.test.ts` checks that any picture's page can be read.
- **A household is only the people who say they watch in the same room** (the owner's choice: where someone is doesn't matter, so nobody is asked).
  It has a number and no name, so a sentence about one names the people ("Cam and Dee don't have HBO Max").
- **The group is often called the same as the app**, so only one of the two names is ever on a screen, and copy says "this app" where it can.
- **Everyone in the group adds themselves** from the invite link (`join`, `members.ts`). Nobody makes a place for somebody else, and the others are told.
- **A device can be signed in to several groups, with one open at a time** (`server/src/keys.ts`, `web/src/groups.tsx`). Its cookie has a key for each, the open one
  first, and only `keys.ts` reads or writes it. A connection that stays open is held to the one key it was opened with, or somebody who's removed would go on
  hearing that group through another they're in. Opening another group loads the page again. Anything a device keeps for itself about a group goes under who it's
  for (`keyOf`, `Paste.tsx`), and a link in a message says who it's for (`as`, `notices.ts`), so it opens the group it's about.
- **Notifications come from the group that's open on a device** (`bringPush`, `web/src/push.ts`), so tapping one never opens the wrong group. The others' go to email.
- **Only the last person in a group can delete it** (`deleteGroup`, `members.ts`), so nobody's History goes with somebody else's tap. A new table goes with its group
  by `ON DELETE CASCADE`, and `server/test/groups.test.ts` says so when something is left behind.
- **A guest comes for one night and is never in the group** (`server/src/guests.ts`, the owner's choice, 27 December 2026). They get in with that night's
  link and a name (over signing in with an email, so anyone who has the link can come), and they have only that night: no shelf, votes, History or Settings
  (over letting them look around). They're a row in `people` with `guest` set, so `getPeople` leaves them out, and `thereOn` and `guestsOf` are who's there on a night.
  Count, message or show everyone with `getPeople`, and use `thereOn` only for what happens during a night. A new route refuses a guest unless it's in `FOR_GUESTS` (`app.ts`,
  tested), and what a guest is sent is written out on its own in `guestState` (`views.ts`), never the group's with things taken out.
- **A guest's link lasts through the day after the night, and removing a guest makes a new one**, so whoever else had it can't come either. Anyone in the
  group can invite and remove. A guest gets no messages at all, so whatever moves or calls off a night says to let them know (`tellOfGuests`, `actions.ts`, and
  `untold`, `web/src/guests.tsx`). They're on their own line under everyone's answers, never in the front row of boxes on Now. All of this is the owner's choice, 27 December 2026.
- **An email and its code are the one way in** (`EmailCode`, `web/src/email.tsx`; `codes.ts`), for signing in, joining, starting a group and
  changing an address. It used to take a link made on a device that was already in, which was too confusing. An address is only saved once
  it has given its code. The email has no link, because an iPhone would open it in Safari, never in the Home Screen app, which
  starts signed out and is the only place notifications work there.
- **For the group, two links still sign someone in** (`/in/:token`), and both wait for a tap, because chat and email apps open links to preview them: the
  button in a message by email, and the one others can make for somebody who joined before signing in took an email and hasn't added theirs.
- **A phone gets one column, and a wide window gets a layout of its own**, never the phone's column in the middle of an empty page. Which one is
  `Page`'s `lay` (`web/src/ui.tsx`), and what it does is the last block of `web/src/styles.css`. Pick one for a new screen.
- There are no tests for screens. Check a change in a browser at 320px, 390px, 900px and 1440px, dark, and with large text
  (`html { font-size: 24px }`).

## Copy

Plain and literal. Say what happened, then what to do. Buttons say what they do. American English. No em dashes in anything a person reads,
commit messages and PR descriptions included. One fact per line, never joined with a dot. An optional field says "(optional)", and its
placeholder is only an example ("e.g. Severance").

## Pull requests

Merge `origin/main` into your branch and run `npm run verify` before every push. Open every PR against `main`, never against another PR's
branch. `.githooks/pre-push` (set up by `npm install`) refuses a push to a branch whose PR has already merged. A merge to `main` goes
online by itself once the repository has a `FLY_API_TOKEN`.
