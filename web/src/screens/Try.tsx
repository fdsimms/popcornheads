import { useApp } from "../app.tsx";
import { OpenDemo } from "../demo.tsx";
import { questionPath } from "../asking.tsx";
import { talkPath } from "../saying.tsx";
import { ICONS, Page, People } from "../ui.tsx";
import { listText, upForVote } from "../../../shared/rules.ts";
import { pictureOf } from "../../../shared/stickers.ts";
import { Fan, Mark, Prompt, ShowPrompt } from "../prompt.tsx";

/** The first page of the demo: what's in it that normally takes a night with everyone there. Each is gone once there's nothing left of it. */
export function Try() {
  const { s } = useApp();
  const them = s.people.filter((p) => p.id !== s.me.id);
  const missed = s.talked.find((x) => !x.done);
  const seen = s.talked.find((x) => x.done);
  const prize = s.questions.find((q) => q.prize && !q.won);
  const talk = (x: { title: string; episode: number | null }) => talkPath({ id: x.title }, x.episode);
  return (
    <Page>
      <header className="top"><h1>What to try</h1></header>
      <main>
        <People mood={() => "in"} />
        <div className="stack">
          <p>{listText([...them, ...s.guests].map((p) => p.name))} aren't real, and neither is what you're watching. They do their part by themselves.</p>
          {s.guests.length > 0 && <p>{s.guests[0].name} is a guest, who's only there tonight.</p>}
          <p>Nobody in your group sees anything you do here.</p>
          <p>You don't need a TV. When you're asked about yours, pretend.</p>
        </div>
        <section className="prompts">
          {s.together && <Prompt href="/together" left={<Mark d={ICONS.play} />} head="Watch an episode together" text="Talk, react, throw popcorn, pause, and stop for ads" />}
          {missed && <Prompt href={talk(missed)} left={<Mark d={ICONS.talk} />} head="Catch up on a night you missed" text="What they said shows up at the right minute" />}
          {seen && <Prompt href={talk(seen)} left={<Mark d={ICONS.history} />} head="Read back what everyone said" text="And find out whose guess was right" />}
          {prize && <Prompt href={questionPath(prize, "/try")} left={<Mark d={ICONS.star} />} head={prize.vote ? "Vote on who gets a prize" : prize.answered ? "See if you won a prize" : prize.locked ? "See what everyone guessed" : "Guess what happens and win a prize"} text={prize.words} />}
          {s.toRate && <ShowPrompt t={s.toRate} href={`/finale/${s.toRate.id}`} head={`Rate ${s.toRate.name}`} text="Then see what everyone else thought" />}
          {(s.round?.state === "voting" || s.round?.state === "picking") && <Prompt href="/vote" left={<Fan of={upForVote(s)} />} head="Vote on what's next" text={s.round.state === "picking" && s.round.pickerId === s.me.id ? "It's your turn to pick, too" : undefined} />}
          {s.now && pictureOf(s.now) && <Prompt href={`/decorate/${s.now.id}?back=/try`} left={<Mark d={ICONS.pencil} />} head="Put stickers on the show's picture" text="Everyone sees them, and can add their own" />}
          <Prompt href="/" left={<Mark d={ICONS.now} />} head="Throw popcorn on Now" text="They throw it back, and use what they're holding" />
        </section>
        <div className="stack">
          <p>Start over to get everything back the way it was.</p>
          <OpenDemo label="Start over" />
        </div>
      </main>
    </Page>
  );
}

/** Nobody has used it for a while, or the server has restarted. */
export function Over() {
  return (
    <Page>
      <header className="top"><h1>The demo is over</h1></header>
      <main>
        <p>It ends when you haven't used it for half an hour, or when you start another one.</p>
        <OpenDemo label="Start it again" main />
        <a href="/" className="btn">Back to your group</a>
      </main>
    </Page>
  );
}
