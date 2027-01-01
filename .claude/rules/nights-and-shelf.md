---
paths:
  - "shared/busy.ts"
  - "shared/paste.ts"
  - "shared/rules.ts"
  - "server/src/actions.ts"
  - "server/src/back.ts"
  - "server/src/busy.ts"
  - "server/src/calendar.ts"
  - "server/src/ics.ts"
  - "server/src/details.ts"
  - "server/src/igdb.ts"
  - "server/src/klipy.ts"
  - "server/src/released.ts"
  - "server/src/sources.ts"
  - "server/src/suggest.ts"
  - "server/src/titles.ts"
  - "server/src/tmdb.ts"
  - "server/src/track.ts"
  - "web/src/about.tsx"
  - "web/src/alsoOn.tsx"
  - "web/src/conflicts.tsx"
  - "web/src/found.tsx"
  - "web/src/have.tsx"
  - "web/src/lively.tsx"
  - "web/src/loud.tsx"
  - "web/src/opening.tsx"
  - "web/src/past.tsx"
  - "web/src/thoughts.tsx"
  - "web/src/titleRows.tsx"
  - "web/src/whereOn.tsx"
  - "web/src/screens/Add.tsx"
  - "web/src/screens/History.tsx"
  - "web/src/screens/Instead.tsx"
  - "web/src/screens/Nights.tsx"
  - "web/src/screens/Paste.tsx"
  - "web/src/screens/Shelf.tsx"
  - "web/src/screens/Suggested.tsx"
  - "web/src/screens/Suggestions.tsx"
  - "web/src/screens/Title.tsx"
  - "web/src/screens/Vote.tsx"
  - "server/test/about.test.ts"
  - "server/test/details.test.ts"
  - "server/test/nights.test.ts"
  - "server/test/paste.test.ts"
  - "server/test/released.test.ts"
  - "server/test/rules.test.ts"
  - "server/test/season.test.ts"
  - "server/test/suggest.test.ts"
  - "server/test/titles.test.ts"
  - "server/test/track.test.ts"
---

# The shelf, nights, looking things up, and the page for one title

- **"All out" is counted from the episodes that have aired**, never from a season's end date, which TVmaze often has wrong or missing.
  Specials don't count, and a season with nothing new for a year is over even when more episodes were announced than are listed
  (`seasonDates`). A game in early access isn't out (`gameDates`).
- **Only say what's certain about who can watch something** (`missingAt`). A household that hasn't answered, or a channel nobody here has
  heard of, means nothing is said. TVmaze names the channel a show first aired on, so where it is can always be changed. It's picked from a dropdown
  (`WhereOnPick`; the owner's choice, 28 December 2026, over buttons and a text box).
- **A pasted name is never added on a guess** (`bestMatch`, `shared/paste.ts`). When it could be more than one thing, the person says which.
  Every line ends up added, left out by them, or still on the screen.
- **More than one thing can be on** (the owner's choice, 28 December 2026, over one at a time), **and each night is for one of them** (`nights.title_id`; the owner's choice,
  29 December 2026, over every night being for the one up front, and over each show having a regular night). One is pinned to the top (`status` `now`), which only gives the page its
  picture and scenery: pinning (`startWatching`, "Pin to top", the owner's words over "Switch" and "Move to Now") moves no nights and tells nobody. The others are `aside`, on Now under Also
  watching, Also playing and On hiatus (`web/src/alsoOn.tsx`; the owner's choice, over a tab for each and over equal cards). Each has one set night at a time, and a new one takes its
  place (`setNight`). Nights asked about are settled for each thing by itself (`settleNights`). Adding to Now while one is pinned leaves it where it is. Finishing or a break only calls
  off that one's nights, and what the vote picked takes the place of whatever finishes next, pinned or not. So anything about a night reads the night's title, never the pinned one.
- **On hiatus is a break somebody took (`titles.on_break`), or a day or month to come when it's back with no other season of it still to watch** (`onHiatus`, `server/src/views.ts`;
  the owner's choice, 29 December 2026). On the day, it's simply on again. Its cards have no button (the owner's choice, over cards like the others). When it's back is looked up from
  TVmaze's date for the next episode, and everyone is told on the day (`server/src/back.ts`), but not between episodes that are two weeks apart or less (`titles.back_weekly`), or it
  would say so every week.
- **The earliest date that everyone can make is set as soon as nobody can still make an earlier one** (`firstThatWorks`, `shared/rules.ts`). It doesn't wait for answers about later ones. A date that moves keeps its
  `calendar_id`, so calendars move it too, where a new one would leave the old one beside it.
- **A vote opened with more than a night left is an early one** (`votingEarly`; the owner's choices, 29 December 2026). Its card waits among the others,
  not under the picture, and says what it's for after. Anyone in the group can call off a vote while something is on (`callOffVote`).
- **Nobody is waited for longer than a day** (`waitedEnough`, `shared/rules.ts`; the owner's choice, 1 January 2027, over only the picker ending the voting or passing). Once a vote has been open that long, anyone who has voted can end it (`canEnd`), and
  once somebody's turn to pick has lasted that long, anyone can pass it on (`passTo`). Both ask first. The page sends whose turn it means, so two people who tap it at once don't pass two.
- **Something finished by mistake can go back on Now until the end of the next day** (`putBack`, `actions.ts`; the owner's choice, 1 January 2027, over only Remove from History). `finish` writes down how it was (`ended_from`), and whatever it starts has to
  be undone there too: what took its place waits again unless they've got a date for it, and a vote that only opened because of it ends unless somebody has voted. Dates that were called off stay off, because people were told.
- **A night can be for something else from the shelf** (`nights.instead_id`, only what takes one night, `oneNight`) while what it was for waits. It isn't deleted when the show is finished or another night is
  set, and it's asked about by itself afterwards. Code that reads a night's title checks `instead_id` first.
  Somebody who said they can't make that night can't pick or undo it (`picksInstead`, `shared/rules.ts`).
- **A night that has begun stays when another is set**, for the same thing or the same time (`takesAway`, `shared/rules.ts`, which the page asks as well before it says what goes). It was deleted, and everybody who was watching lost
  the chat in the middle of an episode. One that was watched together and never written down is finished, not deleted (`setNight`, `actions.ts`).
- **TVmaze and Wikidata are asked politely**: every request goes through the queue in `server/src/sources.ts`, which keeps to their
  limits and waits when told to. The daily lookup is one pass per group.
- **What's on somebody's own calendar is named only to them** (`server/src/busy.ts`, the owner's choice, 27 December 2026). Everyone else gets who is busy
  (`Night.busy`) and never what or when, only for nights that are put to the group or set, because trying times on the page where you suggest them would work
  out somebody's hours. Guests get none of it. A link is as good as a password: it's never logged or sent back, and only calendar hosts are fetched
  (`CALENDAR_HOSTS`). The iPhone app sends times only, and names stay on that phone. Anything new that shows any of it gets a case in `server/test/nights.test.ts`.
- **The cards on the shelf are lively** (`web/src/lively.tsx`; the owner's choice, 27 December 2026, over standing them on a drawn shelf as cases): the box on top sways
  and throws popcorn when poked, a tag beside it always says whose idea it is (the owner's choice, 28 December 2026, over moving the popcornhead beside a From row), an idea that has waited `DUSTY_WEEKS` has a cobweb, and one that isn't out and has no picture has a curtain (the owner's choice, 28 December 2026, over a curtain over the picture too). Nothing is sent or saved.
- **Everything about one show, game or movie is on its own page** (`/title/:id`, `web/src/screens/Title.tsx`), which a tap on its card opens. It's one page that fills in as it goes from the
  Shelf to Now to History, with what everyone thought at the top and how loud each episode got under it (the owner's choice, 28 December 2026, over a ticket for each night and over the
  episodes first). So a card only says what's needed to pick it out of a list, and something new to do with one title goes on its page, under the state it's for. A `/season` link from before still opens it.
- **A show has one card in History, with a button for each season they've finished** (`Finished`, `web/src/screens/History.tsx`; the owner's choice, 28 December 2026, over a card
  that unfolds into a list of them and over a slim row). A button changes the whole card to that season, and a tap on the card opens that season's page. Which seasons go together is
  `Title.show`, never the name, because two shows can have the same one. The show is where its newest season is, or its best one, and that's the one it's on until somebody taps another.
- **What there is to know and change about what's on is rows on cards, as in Settings** (`web/src/titleRows.tsx`; the owner's choice, 29 December 2026, over tiles with the answers
  in big letters, and over one card where every number waits for a tap). A row says how it is now and is where it's changed, so nothing gets a button of its own beside it. "Edit" on an idea's
  page is made of the same ones.
- **What somebody says about it and the episodes they gave a heart are hidden exactly as ratings are** (`pastView`): nobody gets them, or hears that there are any, until they've rated it. Why somebody added an idea
  is for everyone in the group, but not for guests.
- **An episode's name is only shown to somebody who has seen it**, and another season is only its number, length and year (`moreOf`, `server/src/titles.ts`). How loud an episode got (`loudIn`) counts only
  the ones they're done with, and never what was said since. Its bars have no number, because pieces of popcorn are what somebody thinks and never a count.
- **Something suggested has a page too** (`/new/:id`, `web/src/screens/Suggested.tsx`; the owner's choice, 28 December 2026, over a link that opens in place on the
  card and over always saying it on the card). Whoever's reading it may not have seen any of it, so the cast is actors' names without who they play, and a show's
  trailer is that season's, never another's (`sources.more`).
- **The whole card is the link** (`Opens`, `web/src/opening.tsx`), under everything else on it. So anything new that can be tapped on a card goes above it, or a tap opens the page instead.
