# CLAUDE.md

Popcornheads: a group of friends decides together what to watch or play next, and when. README.md says what it does and how it runs.

## Commands

```bash
npm install
npm run dev:api      # the server on :8787, emails printed instead of sent
npm run dev:web      # the app at http://localhost:5173
npm run verify       # tsc, vitest, vite build, removed decision marks, git status: run it before every commit
```

The iPhone app has its own `package.json` in `phone/`. After a change there, run `npm install` and `npm run typecheck` in it as well.

## Rules

- **How someone voted is never told to anyone else.** `server/src/views.ts` is the only place that answers with votes: your own, and
  counts for the picker alone. Others learn how many ideas are left. Ratings stay hidden until you've given yours. Anything new that
  touches either gets a case in `server/test/visibility.test.ts`, messages and errors included.
- **The rules live in `shared/rules.ts`** (what a vote takes off, whose turn it is, which nights to suggest, what counts as all out),
  pure and tested. A screen that shows what one decides calls it, never a second copy.
- **A day is a date in the group's own time zone** (`server/src/time.ts`). Never cut one out of `toISOString()`.
- **Every change checks permission in `server/src/actions.ts`, `members.ts`, `together.ts`, `talk.ts`, `tossing.ts`, `questions.ts`, `wanted.ts`, `guests.ts`, `busy.ts`, `race.ts`, `exile.ts` or `stickers.ts`**, not in the app.
- **Messages are lined up with `tell`** (`context.ts`), in the same transaction as what they're about, and sent by `notices.ts`. The same
  `about` is never sent to someone twice.
- **The demo is the real app over a database in memory** (`server/src/demo.ts`), at `/demo` with a cookie of its own, so nothing in it can reach the
  real group: no email, no notifications, and no way to send a link. Something new that takes more than one person needs the pretend people to do
  their part (`cast.ts`), or it can't be tried. They only ever use the API, so they're held to the same rules as anyone. One is a guest, because nobody can be sent a link there. Everything they say
  and watch is made up (`script.ts`). A new screen's links go through `A` and `go`, and its requests through `api` or `addressOf`, which keep it inside.
- **Migrations** (`server/src/db.ts`) are append-only once the app is online: add yours at the end and its hash at the end of `SHIPPED` in
  `server/test/migrations.test.ts`.
- **Node runs the server's TypeScript directly**: `.ts` in imports, `import type` for types, no enums or parameter properties.
- **A page can stay open for days, running the code from before.** So don't rename or take away what it reads, sends or calls while one could still
  need it, and give anything new that it can't know about a fallback, as `readAnswer` (`shared/outfit.ts`) does for things to wear. One with no
  drawing for something used to go blank. It's the same for the iPhone app until its next build.
- **What's sent to everyone is worked out for nobody**: in `liveFor` (`server/src/views.ts`), `ctx.me` is null. Whatever it uses that depends on who's
  asking, or on what they've seen, has to work without anyone. Test a change to one with Outlast: The Jungle on, because the most depends on that there.
- **Don't test that a short word is missing from text that has random ids in it.** Its letters turn up in an id now and then, and the test fails for
  nothing. Match whole words (`\b`).

## What gives something away

The full rules are in the files below. This much applies wherever something from a show or somebody's answer is shown, counted or put in a message:

- **One function answers with each kind of thing, and only as far as that person has seen**: `talkFor` (what's said during a show, `watching-together.md`),
  `questionsFor` (`questions-and-prizes.md`), `sceneryOn` and `exileOn` (`scenery.md`, `questions-and-prizes.md`) and `wantsFor` (`popcornheads.md`).
  Read its file before changing `server/src/views.ts` or `server/src/app.ts` around it, and give anything new a case in its test.
- **How full a popcornhead is says what somebody's answer is, and shut eyes say that they can't make it**, so nothing may hide that or look like another
  answer.
- **Which episode something is from is the owner's to say.** Ask, and never ship a guess.

## Screens

- **To people, it's their popcornhead** ("your popcornhead", never "your box"; the owner's choice, 27 December 2026, over "avatar", "character" and keeping "box"). The code, and these
  notes, still say box. "Box" on a screen is only the body with that shape, and the mystery box.
- **A page or card about one show or game takes its colors from the picture** (`shared/look.ts`, `inLook`). Everything else is the app's own butter
  yellow, with the main button in cherry. Screens use the names at the top of `web/src/styles.css`, never a color, so a piece works on either.
  `server/test/look.test.ts` checks that any picture's page can be read.
- **The group is often called the same as the app**, so only one of the two names is ever on a screen, and copy says "this app" where it can.
- **A phone gets one column, and a wide window gets a layout of its own**, never the phone's column in the middle of an empty page. Which one is
  `Page`'s `lay` (`web/src/ui.tsx`), and what it does is the last block of `web/src/styles.css`. Pick one for a new screen.
- There are no tests for screens. Check a change in a browser at 320px, 390px, 900px and 1440px, dark, and with large text
  (`html { font-size: 24px }`).
- **`web/src/styles.css` is one sheet for every screen.** Search for a class name before using it, and start a new one with the name of its component.
  `.whole` was used for two things, and saved outfits filled the window.
- **Something that moves or happens by itself starts out rare and slow**, and the PR says how often it happens. The owner had the crabs, the sneezes,
  the helicopter and the canoe's paddle toned down.
- **Now is for what's needed every time it's opened.** Things for one season go on its page (`web/src/screens/Title.tsx`). The row of buttons over
  Make your popcornhead (`Dress.tsx`) is full on a phone, so a new one goes in a tab.
- **An iPhone does some things that Chromium doesn't show.** A bar at the edge of the window is `fixed`, because a `sticky` one goes along when the page
  is pulled past its end. Two drawings that meet overlap by a few pixels, or a line of what's behind them shows. Whatever comes up under a finger that's
  held down can't be selectable, or Copy and Look Up open over it (`body:has(.beside)`, `styles.css`). The PR says what wasn't tried on an iPhone.

## Making it move smoothly

- **Anything that moves is played in WebKit before it's called smooth** (the owner asked for this to be written down, 29 December 2026). Every iPhone draws with it. Chromium had 57 frames a second of a way in
  that was janky on the owner's phone, where WebKit had 8 to 26. The PR has the numbers from before and after.
- **How to run it here:** `apt-get install webkit2gtk-driver xvfb`, and start `WebKitWebDriver` with a `DISPLAY` and `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1`. Then what's drawn is on threads of its own.
- **Measure how much is drawn again, not only frames:** the time that the `SkiaCPUWorker` threads of its page process take (`/proc/<pid>/task`). `llvmpipe` only stands in for a graphics chip, which a phone has. Play it many
  times, because the page isn't the same each time: The Jungle was a lot slower whenever somebody was napping in the lean-to underneath, and at
  night it was more than twice the work. Record it while it plays, too. Stills can all look right.
- **Find the cause by taking one thing away at a time, and check that it's gone.** The app's security policy drops a `<style>` that a test adds, and says nothing. `document.adoptedStyleSheets` works.
- **Moving a whole element costs next to nothing, and anything that moves inside a drawing has all of that drawing drawn again.** So what moves by itself is in a drawing of its own, no bigger than it is.
- **What nobody can see is drawn as well**, behind something else or at `opacity: 0`, so it has to stop. So is an animation from something to the same thing. And `clip-path` isn't moved in step with what's in it.

## Working with the owner

- **Mock up a new screen or a layout change, and let the owner pick before building it.** Send the mock as an HTML file in the chat, not as
  an Artifact unless they ask (the owner's choice, 30 December 2026, over publishing an Artifact: the account ran out of room for them). The PR says `Mock: <shown and picked>` or
  `Mock: skipped, <why>`.
- **"The owner's choice" in a comment or a rule marks a decision: ask before changing what it describes.** When the owner picks between options, leave a
  mark where it's built: what was picked, what was turned down, and the date. `npm run verify` prints any such line your branch removes.
- **When a fix applies to one thing, look for others like it and fix them in the same PR.** Popcorn, hats and crabs, tools, and what else flies about
  (`Prop`) each move by code of their own, so something new to land on, roll off or be hit by goes in all of them. The same goes for words: a label
  that's unclear in one place is in others too.
- **This repo is public.** No real person's name, email or story in code, tests, docs, commits or PRs. Use made-up ones.

## Rules that load by path

The rules about one area are in `.claude/rules/`, one file each. Each loads when a file its `paths:` match is read or edited.

| Rules file | Holds |
|---|---|
| `nights-and-shelf.md` | The shelf, voting, nights, calendars, looking shows and games up, the page for one title |
| `groups-and-settings.md` | Joining, signing in, several groups, guests, notifications, Settings |
| `watching-together.md` | Start together, the chat, reactions, what's acted out, the credits |
| `iphone-app.md` | The Lock Screen card, what buzzes |
| `popcornheads.md` | How everything is drawn, what popcornheads wear, a show's set, outfit codes, suggestions, app icons, the checklist |
| `questions-and-prizes.md` | Questions, the prize, weekly questions, the passed item and the scroll, seeing who won |
| `throwing-popcorn.md` | Popcorn, hats and tools on Now, what's in a hand and what a tap on it does, idle faces |
| `scenery.md` | The scenery, its backgrounds and light, unveiling, rain, the lean-to, the ride to the island |
| `race.md` | The race to the supply drop |
| `shaking.md` | What shaking the phone does, and how that's felt |
| `stickers.md` | Stickers on a show's picture |

A new rule about one area goes in its file, and a new file gets `paths:` and a row here. This file is for rules that cut across the app.
`server/test/claudeRules.test.ts` fails when this file passes 20,000 characters or a rules file passes 38,000 (past about 40,000 a session sees only the
start of one), when a path matches nothing, or when this table leaves a file out.

## Model and effort

**Before starting a task, judge whether this session's model and effort fit it** (the owner's choice, 2 January
2027). If they're clearly wrong, say which to switch to and why in a line, then wait for the switch or a go-ahead.
If they fit, start without mentioning it. Never suggest a change of only one effort level on the same model
(e.g. Sonnet low to Sonnet medium). Speak up again if the task turns out much bigger than it looked. In a
scheduled or unattended session, don't wait. Look the current setting up with `get_session` where there is one,
and if you can't tell what it is, don't guess.

## Copy

Plain and literal. Say what happened, then what to do. Buttons say what they do. American English. No em dashes in anything a person reads,
commit messages and PR descriptions included. One fact per line, never joined with a dot. An optional field says "(optional)", and its
placeholder is only an example ("e.g. Severance").

- **Don't add a line that says what a button already shows.** Explain only what can't be seen, such as why a button is off.
- **Don't put "it" in a heading, a button or a label.** Name the thing, or leave the word out: "Details", "Remove", "Where to watch", never "About it", "Remove it"
  or "Where is it?". A sentence that has already named the thing can use it, and so can what people really say ("Can you make it?", "Loved it").
- **A status says what hasn't happened** ("Not rated", "No answer"), never "Not yet".

## Pull requests

**End a PR body with `Model:` and `Effort:` lines** for the session that did most of the work
(`get_session`). Leave out one you can't read or are told not to write.

Merge `origin/main` into your branch and run `npm run verify` before every push. Open every PR against `main`, never against another PR's
branch. `.githooks/pre-push` (set up by `npm install`) refuses a push to a branch whose PR has already merged. A merge to `main` goes
online by itself once the repository has a `FLY_API_TOKEN`.

**The owner merges by hand, often within a minute of a PR opening.** So ask anything that needs an answer before you open it, and never write "to confirm
before merging" in its description. A known bug or a guess isn't a line there either: fix it or ask first.
