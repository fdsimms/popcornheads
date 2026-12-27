---
paths:
  - "shared/busy.ts"
  - "shared/paste.ts"
  - "shared/rules.ts"
  - "server/src/actions.ts"
  - "server/src/busy.ts"
  - "server/src/calendar.ts"
  - "server/src/ics.ts"
  - "server/src/details.ts"
  - "server/src/igdb.ts"
  - "server/src/klipy.ts"
  - "server/src/released.ts"
  - "server/src/sources.ts"
  - "server/src/suggest.ts"
  - "server/src/tmdb.ts"
  - "server/src/track.ts"
  - "web/src/about.tsx"
  - "web/src/conflicts.tsx"
  - "web/src/found.tsx"
  - "web/src/have.tsx"
  - "web/src/lively.tsx"
  - "web/src/screens/Add.tsx"
  - "web/src/screens/Instead.tsx"
  - "web/src/screens/Nights.tsx"
  - "web/src/screens/Paste.tsx"
  - "web/src/screens/Shelf.tsx"
  - "web/src/screens/Suggestions.tsx"
  - "web/src/screens/Vote.tsx"
  - "server/test/about.test.ts"
  - "server/test/details.test.ts"
  - "server/test/nights.test.ts"
  - "server/test/paste.test.ts"
  - "server/test/released.test.ts"
  - "server/test/rules.test.ts"
  - "server/test/season.test.ts"
  - "server/test/suggest.test.ts"
  - "server/test/track.test.ts"
---

# The shelf, nights and looking things up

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
- **What's on somebody's own calendar is named only to them** (`server/src/busy.ts`, the owner's choice, 27 December 2026). Everyone else gets who is busy
  (`Night.busy`) and never what or when, only for nights that are put to the group or set, because trying times on the page where you suggest them would work
  out somebody's hours. Guests get none of it. A link is as good as a password: it's never logged or sent back, and only calendar hosts are fetched
  (`CALENDAR_HOSTS`). The iPhone app sends times only, and names stay on that phone. Anything new that shows any of it gets a case in `server/test/nights.test.ts`.
- **The cards on the shelf are lively** (`web/src/lively.tsx`; the owner's choice, 27 December 2026, over standing them on a drawn shelf as cases): the box on top sways
  and throws popcorn when poked, an idea that has waited `DUSTY_WEEKS` has a cobweb, and one that isn't out is behind a curtain. Nothing is sent or saved.
