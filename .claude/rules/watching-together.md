---
paths:
  - "shared/acting.ts"
  - "shared/credits.ts"
  - "shared/links.ts"
  - "shared/pics.ts"
  - "shared/talk.ts"
  - "shared/together.ts"
  - "server/src/bucket.ts"
  - "server/src/files.ts"
  - "server/src/hearing.ts"
  - "server/src/live.ts"
  - "server/src/photos.ts"
  - "server/src/pings.ts"
  - "server/src/places.ts"
  - "server/src/previews.ts"
  - "server/src/talk.ts"
  - "server/src/together.ts"
  - "server/src/videos.ts"
  - "web/src/answers.tsx"
  - "web/src/attach.tsx"
  - "web/src/behind.tsx"
  - "web/src/credits.tsx"
  - "web/src/fun.tsx"
  - "web/src/keyboard.ts"
  - "web/src/landing.ts"
  - "web/src/linked.tsx"
  - "web/src/live.ts"
  - "web/src/pics.tsx"
  - "web/src/reactions.tsx"
  - "web/src/saying.tsx"
  - "web/src/stage.tsx"
  - "web/src/talk.ts"
  - "web/src/screens/After.tsx"
  - "web/src/screens/Talk.tsx"
  - "web/src/screens/Together.tsx"
  - "server/test/acting.test.ts"
  - "server/test/credits.test.ts"
  - "server/test/links.test.ts"
  - "server/test/pics.test.ts"
  - "server/test/play.test.ts"
  - "server/test/previews.test.ts"
  - "server/test/talk.test.ts"
  - "server/test/together.test.ts"
---

# Start together, the chat and the credits

- **Start together** (`shared/together.ts` has its rules) shows everyone the same thing: `liveFor` (`views.ts`) sends one answer to every open phone,
  so nothing that's only for one person goes in it.
  A guest is sent the same thing, but only on their own night (`app.ts`). Times are the server's: a phone's clock can be wrong by a minute, so a screen asks
  `useOffset` (`web/src/live.ts`) and never uses its own `Date.now()` as it is. A pause goes out with `pushNow`, not `tell`, because it's no use a minute later.
- **Who has finished an episode goes by their own TV, not by when somebody wrote it down** (`whoIsDone`, `server/src/places.ts`; `finished`, `shared/talk.ts`). A home that stopped for ads can be minutes behind, and saving how far
  the group is used to send that home the end of the episode. So they're still watching until their TV gets to the end, and can go back to what everybody says from Start together. When it went up is in `overs`. Nobody is
  told that somebody is still watching, because that says who has finished. So a home that's through with it isn't paused or waited for (`homesThrough`, `places.ts`), and whoever isn't gets its TV as if it's beside
  their own (`talkFor`): "Not started" and "Finished" under somebody's name both gave it away.
- **Talking during it never gives anything away** (`shared/talk.ts` has its rules). What someone says is kept at the minute of the episode, and
  `talkFor` (`views.ts`) is the only place that answers with it: up to where that person's own TV is (`places`, `places.ts`), or all of it once
  they've seen it. A phone is never told that something is waiting, not even how much, because that's a clue too. So it has a connection of its own for each
  person (`hearing.ts`), separate from Start together's. A reaction is a clue as well, so it's kept at the minute and heard the same way. Changing one or taking
  it back adds a row to `reactions` instead of changing one, because someone who's behind still has the one from before. Anything new that shows, counts or sends a message about what was said gets a case in
  `server/test/talk.test.ts`.
- **A popcornhead beside something that was said is a picture** (`Small`, `web/src/small.tsx`), made once for each outfit. As drawings, each was about 200 shapes: with 155 messages, WebKit stopped for 320 ms at every new one. Now it's
  about 70, and 110 with 305 of them. So nothing that's in every message may be a whole `Box`, move by itself, or be measured after something has been written (`place`, `stage.tsx`).
- **Boxes talk** (`web/src/stage.tsx`): words pop out of the box of whoever said them, and what was said is kept with the show in History (the owner's choice,
  26 December 2026, over a plain list of messages). Apart from that it's used like any other chat, which the owner asked for: on a phone the screen never
  scrolls, only what's said does. What you're typing is at the very bottom or on top of the keyboard, which stays up when you send and when you scroll back
  (the owner's choice, 27 December 2026, over putting it away for more room to read), and the TV's part is at the top. Your own words are on the right, there
  the moment you send them, and say so when they couldn't be sent. Something new that's tapped while typing gets `onMouseDown={keepTyping}`
  (`web/src/keyboard.ts`), or it puts the keyboard away.
- **Pausing everyone is one tap, at the top beside Your TV** (`pause`, `Playing`, `web/src/saying.tsx`; the owner's choice, 1 January 2027, over a row of buttons above what you type, where it's easier to hit by accident, and over
  leaving it behind Your TV). It stops every home, so it stays far from where you type. A wide window has it in words down the side instead.
- **Reactions work as in iMessage, which the owner asked for** (`web/src/reactions.tsx`): hold what someone said or tap it twice, and pick one of six. Each person has one
  on each thing. It's in their box's color, and holding shows who that is with their box and name. They're only on words, photos, videos and GIFs, and go with them. A phone never moves what's
  being read to make room for one, so they sit over a corner. One that's put on lands hard, knocks the words, and does something of its
  own (`web/src/landing.ts`; the owner asked for more than a small pop, 27 December 2026). Yours comes over from where you picked it. A new one needs its moves in `MOVES` there, and a feel.
- **Photos and videos are kept in storage of their own** (`bucket.ts`, anything that speaks S3; the owner's idea, 27 December 2026), or beside the database without it, and then there are no videos (`files.big`,
  `State.videos`). A phone is never given an address in the bucket: `/api/photo/:id` and `/api/video/:id` ask `talkFor` first, because a picture gives away as much as words do. A video is too big for this machine's memory, so
  nothing may read a whole one. It goes through `VideoCleaner` (`videos.ts`), which has to leave its size as it was, because the bucket is told that first. A video is sent before it's said, so a file that no line
  names yet is left alone for a day. It plays only when somebody taps it, and one can be 30 seconds long.
- **The server looks at a link once, when it's sent** (`previews.ts`; the owner's choice, 27 December 2026), and never a phone: the site would learn who's watching. Anyone can paste any address, so every request goes
  through `mayConnect` and `publicLookup`, after each redirect too, and everything read from a page has a limit, because one that's written to can keep a pattern busy for minutes. What it found comes a moment
  after the line, at the same minute (`withPreviews`), and its picture goes through `talkFor` like a photo. The card shows the site's real address, not the name the page gives itself. A link added by an edit has none, and neither has the demo.
- **Holding what somebody said also opens Reply and Copy, and Edit and Delete on your own** (`useDoing`, `web/src/answers.tsx`; the owner's choice, 27 December 2026). Swiping it to the
  right replies too. What a reply is to is on one line inside its bubble (over quoting it above, joined by a line, as iMessage does), and a tap on that goes there. A reply is never kept
  at a minute before what it's to, or somebody would hear the answer first.
- **An edit is kept at the minute it was made** (`edits`, `withEdits` in `shared/talk.ts`; the owner's choice, 27 December 2026), so a home that's behind reads the words from before until its TV
  gets there: the new ones could say what's coming. It says "Edited".
- **Words that couldn't be sent because there was no connection are sent by themselves** once there is one, for 5 minutes (`STILL_SENT`, `web/src/talk.ts`). After that it would be about a minute
  that's long gone, so it takes a tap. What's typed and not sent is kept for each show while another page is open (`typed`). A guess that's typed and not sealed when the countdown starts is sealed then (`useSealTyped`, `saying.tsx`).
- **During a show, a tap throws popcorn**: someone else's box throws it at them (the owner's choice, 26 December 2026), and your own uses what you're holding,
  as on Now (the owner's choice, 27 December 2026, over it always throwing popcorn in the air, which it still does with nothing in your hand). A remote does that too
  (`worksHere`, `shared/acting.ts`), because its sign would look as if the show was paused, beside the button that pauses it. Nothing under your box says that it can be tapped, which the owner had taken out.
  It isn't pulled off and flung as on Now, because eyes are on the TV. It belongs to that minute of the episode, so it never hits anyone on Now, and what somebody used is kept and heard
  the same way (`used`, `shared/talk.ts`). A prize looks like what they had on before it to whoever hasn't looked at that question yet (`asSeen`, `views.ts`).
  While everyone gets ready, before the start, there's no minute for it to belong to: a tap throws it live, to Now as well, and it isn't kept in History.
- **What's said during a show acts itself out** (`shared/acting.ts`, tested; `web/src/fun.tsx`; the owner's choice, 27 December 2026, all four of the ideas in a mock). Capitals are a shout that makes
  everyone flinch, a laugh bounces, each repeated letter in "nooooo" is bigger than the one before (every
  run of them, in shouts and laughs too; the owner's choice, 29 December 2026, over the letters pulled wide, a wave, and the first run swelling in the middle), and "awww" lets go of hearts (`actOf`). Popcorn that hits somebody sticks to the last thing they said (`stuckOn`), and when three people are
  loud within ten seconds everyone's popcorn goes up and rains on what was said (`uproars`), at most every minute and a half. None of it is saved: it's worked out from the lines that person has been
  sent and the minute they're at, so it's the same on every phone, still there after opening the page again, and never a clue. Something new here has to work like that too. All of it is short, and
  nothing keeps moving by itself, because eyes are on the TV. More than 48 characters with a laugh in them are drawn as plain words (`drawnAs`), because those are read.
- **Popcorn that's stuck to words is small and behind their edge, all the way round**, away from the corner where reactions go (`spotOf`, `fun.tsx`; `--clear`, `place` in `stage.tsx`). Both are the owner's choice, 27 December
  2026: behind them over big pieces on top, which took away from the reactions, and all the way round over only the top, and over the top and sides.
- **Tricks in the chat run in the same engine as on Now** (`ChatEngine`, `web/src/fun.tsx`, over `Engine`, `toss.tsx`), so a new thing to hold works there by itself. What's left lying about goes back to a box
  that's short of it, or away (`tidyAway`, `shared/toss.ts`), because it would be in front of what's being read.
- **The scenery from Now is behind the chat too** (`web/src/behind.tsx`; the owner's idea, 27 December 2026), only to look at, and dimmed so what's said is easy to read. Whoever is in the canoe sits in it: its near side is in
  front of the bottom of their boxes, under their faces. A show without scenery has the plain window.
- **The chat's notifications come once that person could read it there, and never sooner** (`server/src/pings.ts`; the owner's choice, 30 December 2026, over only replies
  during a show). During a show that's every message, for whoever is watching it or is expected tonight and whoever it replies to, and after the end it's
  everything, for whoever has finished it. `add` (`talk.ts`) writes down who a message is for as it's said, and `talkFor` says when they've got that far. A
  notification that only said there's something to read would be a clue as well. None comes while they have that chat open (`open`, `hearing.ts`), or from after the end while they're watching something. Each kind can be
  turned off, a guest gets none, and none goes by email. Typing dots, read receipts and voice messages were left out on purpose.
- **Nobody gets a message that there's an episode to catch up on** (the owner's choice, 26 December 2026). Now says so when they open the app.
- **The chat goes on after the end** (`web/src/screens/After.tsx`; the owner's choice, 27 December 2026, over a plain list on What everyone said). What's said by somebody who has finished it is
  kept at `AFTER` (`shared/talk.ts`), past every minute there is, and `talkFor` sends it only to others who have finished it too, whenever that is. There's room for a lot more words there,
  because nobody is watching. A page from before this was added isn't sent any of it (`after=1`), because it would put it at a minute that doesn't exist. What works things out from the minute something
  was said at (`moments`, `credits`, `uproars`) leaves it out (`during`). Now has a way to it, with how many are new, until the group starts the next one (`lately`, `server/src/talk.ts`).
- **An episode ends with Roll credits** (`web/src/credits.tsx`, `shared/credits.ts`; the owner's choice, 27 December 2026, over a bow from each box and dumping your popcorn).
  One tap speaks for a home, as I'm ready does (`sawIt`), and shows it everything. The words roll as real credits do while everyone's boxes fade in down the sides (over one box at a
  time in the middle), and then it asks what cosmetics they'd like to see added from that episode, each suggestion a speech bubble from whoever made it, with the boxes of who
  else wants it inside. An award nobody did anything to get isn't shown.
- **On a night with more than one episode, the next one is the first thing after the credits** (`useNext`, `web/src/credits.tsx`; the owner's choice, 1 January 2027, over talking about the one that's over first, and over no way on from there).
  Which one is the last that night is `lastTonight` (`server/src/together.ts`), and once somebody has said how far they got there's no telling. It asks first when there's another home, which may not be at the end, and never says so.
- **Names in the credits are in each person's color, in crooked letters with a box's cream outline** (`Sticker`, `web/src/titles.tsx`; the owner's choice, 27 December 2026, over plain letters on a page that's
  always dark, and over a front row along the bottom). On a pale page the colors by themselves can't be read, and the outline is why none has to be changed. What isn't about a person is never in a color somebody
  could have. Whoever's name goes by the middle hops, and everybody does at "The end", which stops there for a moment. When is worked out as it starts (`useRoll`, `web/src/credits.tsx`), from how far down each name is.
