---
paths:
  - "shared/exile.ts"
  - "shared/kinds.ts"
  - "shared/questions.ts"
  - "shared/reveal.ts"
  - "shared/weekly.ts"
  - "server/src/exile.ts"
  - "server/src/prizes.ts"
  - "server/src/questions.ts"
  - "server/src/weekly.ts"
  - "web/src/asking.tsx"
  - "web/src/kinds.tsx"
  - "web/src/loveisblind.ts"
  - "web/src/passed.ts"
  - "web/src/passing.ts"
  - "web/src/pods.ts"
  - "web/src/reveal.tsx"
  - "web/src/scenes.ts"
  - "web/src/scroll.tsx"
  - "web/src/screens/Ask.tsx"
  - "web/src/screens/Question.tsx"
  - "web/src/screens/Week.tsx"
  - "web/src/screens/Weekly.tsx"
  - "server/test/exile.test.ts"
  - "server/test/questions.test.ts"
  - "server/test/reveal.test.ts"
  - "server/test/weekly.test.ts"
---

# Questions, the prize, the passed item and seeing who won

- **Anyone can ask everyone a question about what's on** (`shared/questions.ts` has its rules, and `server/src/questions.ts`), with an episode that guesses lock before.
  A question gives things away in more ways than its answer: `questionsFor` is the only place that answers with one, and it holds back the question itself from
  somebody who hasn't seen as far as whoever asked, everyone's guesses until they're locked and that person has seen that far, and what happened until they tap to
  look. A message about one never says what it asks. Anything new that shows, counts or sends a message about one gets a case in `server/test/questions.test.ts`.
- **There are nine kinds of question, besides one with typed answers** (`KINDS`, `shared/kinds.ts`; the owner's choice, 29 December 2026, over every one having typed answers, since most shows have
  nobody leaving). One with typed answers has no kind saved, as they all were before. What a guess has to be, who was closest and how to say it are all in `shared/questions.ts`
  (`givenFrom`, `offBy`, `closest`, `scoreText`), and what's tapped to answer one is in `web/src/kinds.tsx`. A new kind goes through each of those, `revealOf`, and `guessOn` in
  `server/src/cast.ts`, and gets a case in `server/test/kinds.test.ts`.
  - When two people leave, naming either is right (the owner's choice, 29 December 2026, over having to name both). The same goes for every kind where one person is picked.
  - What somebody wrote in their own words is as much their answer as a pick is, and `questionsFor` holds it back the same way. They're voted on with or without a prize.
  - What was marked with "Just happened", or counted by the app, gives away what happened. It's only told to whoever marked it, and to anyone who has seen it, for saying what happened.
  - What suits a show comes from what the lookup says it is (`suits`), and never from what has happened in it. The names it fills in can give away who turns up later, so
    that's a button with a warning.
  - A page from before there were kinds gets numbers as answers to pick from, and isn't told of the ones in people's own words (`KNOWS_KINDS`), because it would have nowhere to type.
- **One question for each title is for its prize, which is the only thing anybody wins** (`server/src/prizes.ts`; the owner's choice, 27 December 2026). It's something to
  hold from that show's set, marked `prize` in `shared/outfit.ts`, and only whoever won it can have it on. What's saved is what they guessed right
  about, never the thing, so it can be won before there's a prize, and it's theirs once one is drawn. A new set gets a prize that looks like a better one of something
  in it, as the gold flare gun does. Correcting what happened moves the prize, and takes it off whoever loses it. A prize that's on gives away that its person
  won, so anyone who hasn't looked yet sees what they had on before it (`had_on`).
- **The prize always goes to somebody, as long as anybody guessed** (`closest`, `shared/questions.ts`; the owner's choice, 27 December 2026, over nobody winning it unless they
  got all of it right). Everyone who got all of it right wins. When nobody did, it's whoever got the most right, and when that's a tie, everyone votes on who gets it (over
  all of them sharing it, and over whoever says what happened also saying who was closest). Where a guess is only right or wrong, every wrong one is as wrong as the next, so everyone
  who guessed is tied. Nobody votes for themselves, so between two it's up to the others. It ends once everyone has voted or `VOTE_DAYS` have gone by (`settlePrizes`,
  `server/src/questions.ts`), and when the vote is a tie too, they all win. How somebody voted is never told to anyone else. That there's a vote at all says nobody was right, so nobody
  hears of one before they've looked at what happened, and who won is a second thing to look at (`opened`, 1 and then 2).
- **A show's questions are one list under "Questions" on its page** (`ShowQuestions`, `web/src/screens/Title.tsx`; the owner's choice, 30 December 2026, over a heading each for
  every episode and the whole season). A season question's row says "The whole season". A season
  question (`season`) asks nobody what happened until the show is over, though anyone can still say once it's locked, and a show's prize question is always one. The ones the code
  calls weekly are "Episode questions" on screen, because a group can watch more than once a week.
- **Weekly questions ask themselves** (`shared/weekly.ts`, `server/src/weekly.ts`). They're ordinary questions of any kind, asked by nobody, one of each for the next
  episode, and they never send a message. Who holds the item is never saved: it's worked out from the answers each person has looked at, so someone who's
  behind still sees who had it. Each show words the one that passes the item itself (the owner's choice, 27 December
  2026), and any kind can be it. Their answers list everyone, and `Weekly.gone` hides who has left (only answers to one of the kind `leaves`), again only as far as that person has looked.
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
