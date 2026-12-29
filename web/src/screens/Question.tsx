import { type ReactNode, useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { CaughtUp, Picks, PrizeAlone, PrizeLine, noneOf, picked, Tally, askPath, called, canAsk, prizeFor, questionPath, titleIn } from "../asking.tsx";
import { Box, Flying } from "../popcorn.tsx";
import { Mark, Prompt } from "../prompt.tsx";
import { Reveal, canReveal } from "../reveal.tsx";
import { A, go } from "../route.tsx";
import { Back, ICONS, Icon, Name, Page, People, Poster, Sure, title } from "../ui.tsx";
import { isRight, locksText, rightOf } from "../../../shared/questions.ts";
import { dayText, listText } from "../../../shared/rules.ts";
import type { Question as Asked, Person, Title } from "../../../shared/types.ts";
import { itemName, itemOn } from "../../../shared/weekly.ts";

// A question about what's on, from guessing to seeing who was right (shared/questions.ts). What it shows is what the server has sent, and that
// never has more in it than this person can know.

const Gone = ({ back }: { back: string }) => (
  <Page>
    <Back title="That question isn't here" to={back} />
    <main><p>Somebody may have removed it, or it's about something you haven't seen yet.</p></main>
  </Page>
);

/** What somebody has just said happened, which is still to be played on the question's own page. */
let toPlay: string | null = null;

/** `/question/:id`, and `/question/:id/happened` for saying what happened. */
export function Question({ id, says, back: from }: { id: string; says: boolean; back: string | null }) {
  const { s } = useApp();
  const q = s.questions.find((x) => x.id === id), t = q && titleIn(s, q.title);
  // Seeing who won is played once they've asked to be told, or have just said what happened, and again whenever they like (reveal.tsx). After a vote
  // there's only the end of it left to see (`late`), which waits here until the server has said who won.
  const [playing, setPlaying] = useState<"all" | "late" | null>(!says && toPlay === id ? "all" : null);
  useEffect(() => { if (!says) toPlay = null; }, [says]);
  if (!q || !t) return <Gone back={from ?? "/"} />;
  const back = from ?? (s.questions.filter((x) => x.title === t.id).length > 1 ? `/questions/${t.id}` : "/");
  if (says && q.locked === "all") return <Happened q={q} t={t} back={questionPath(q, from ?? undefined)} />;
  // It starts again when what happened is put right, or it would go on to say that the wrong people won.
  if (q.answer && playing && (playing === "all" || q.won) && canReveal(q)) return <Reveal key={q.answer.join()} q={q} t={t} late={playing === "late"} onDone={() => { setPlaying(null); scrollTo(0, 0); }} />;
  const onPlay = canReveal(q) ? () => setPlaying("all") : null;
  if (q.answer && !q.won) return <Tie q={q} t={t} happened={q.answer} back={back} onPlay={onPlay} onLook={() => setPlaying("late")} />;
  if (q.answer) return <Result q={q} t={t} happened={q.answer} won={q.won!} back={back} onPlay={onPlay} />;
  return (
    <Page of={t}>
      <Back title={q.words} to={back} />
      <main>{q.answered ? <Waiting q={q} t={t} onLook={() => setPlaying("all")} /> : q.locked ? <Locked q={q} t={t} back={from} /> : <Guess q={q} t={t} back={back} />}</main>
    </Page>
  );
}
/** Who asked, and what it's about. */
function About({ q, t }: { q: Asked; t: Title }) {
  const { name } = useApp();
  return (
    <div className="lines">
      <span className="b">{title(t)}</span>
      <span>{q.weekly ? `Episode ${q.locks}` : `${name(q.by)} asked`}</span>
    </div>
  );
}
const Yours = ({ q, children }: { q: Asked; children?: ReactNode }) => q.mine && (
  <div className="note tight">
    <span className="b">Your guess</span>
    {picked(q, q.mine).map((x) => <span key={x}>{x}</span>)}
    {children}
  </div>
);

function Guess({ q, t, back }: { q: Asked; t: Title; back: string }) {
  const { s, act, busy, say } = useApp();
  const [picks, setPicks] = useState(q.mine);
  const same = !!picks && !!q.mine && isRight(picks, q.mine);
  const save = async () => {
    if (!(await act(`/questions/${q.id}/guess`, { picks }))) return;
    say("Your guess is saved.");
    go(back);
  };
  return (
    <>
      <About q={q} t={t} />
      <div className="stack">
        {!q.one && <p>Pick everything you think will happen.</p>}
        <Picks label="Your guess" choices={q.choices} one={q.one} picks={picks} onPick={setPicks} none={noneOf(q)} gone={q.weekly?.gone} />
      </div>
      {q.prize && <PrizeLine t={t} head={q.one ? "Guess right to win this" : "Get the most right to win this"} text={q.one ? "If nobody does, everyone votes on who gets it" : "If it's a tie, everyone votes on who gets it"} />}
      <People mood={(p) => (q.guessed.includes(p.id) ? "in" : "wait")} word={(p) => (q.guessed.includes(p.id) ? "Guessed" : "Not guessed")} />
      <button className="btn main tall" disabled={busy || !picks || same} onClick={() => void save()}>{q.mine ? (same ? "Your guess is saved" : "Change my guess") : "Save my guess"}</button>
      <p>You can change it until guesses lock {locksText(t.kind, q.locks)}. Nobody sees yours until then.</p>
      {!q.weekly && (q.by === s.me.id || !q.by) && <Remove q={q} back={back} />}
    </>
  );
}
function Remove({ q, back }: { q: Asked; back: string }) {
  const { act } = useApp();
  return <Sure ask="Remove this question" warn="This deletes it, and everyone's guesses. It can't be undone." yes="Remove it" no="Keep it" onYes={async () => { if (await act(`/questions/${q.id}/remove`)) go(back); }} />;
}

/** Nobody can change theirs now, and nobody has said what happened. */
function Locked({ q, t, back }: { q: Asked; t: Title; back: string | null }) {
  const { s } = useApp();
  if (q.locked === "me") {
    return (
      <>
        <About q={q} t={t} />
        <p>You're ahead of everyone, so your guess is locked. You'll see theirs once they get that far.</p>
        <Yours q={q} />
      </>
    );
  }
  return (
    <>
      <div className="stack">
        <About q={q} t={t} />
        <p>{q.guessed.length ? "Everyone's guesses are locked." : "Guesses are locked, and nobody made one."}</p>
      </div>
      {q.guesses ? q.guessed.length > 0 && <Tally q={q} guesses={q.guesses} /> : (
        <>
          <CaughtUp t={t} to={Math.max(1, q.locks - 1)} text={`You'll see everyone's guesses here once you've seen ${t.kind === "show" ? `episode ${q.locks - 1}` : "it"}.`} />
          <Yours q={q} />
        </>
      )}
      {q.prize && <PrizeLine t={t} head="Still to be won" text={q.one ? "It goes to whoever guessed right" : "It goes to whoever got the most right"} />}
      {/* How it all turns out isn't known until it's over, and somebody who's behind doesn't know yet either. */}
      <A href={`/question/${q.id}/happened${back ? `?${new URLSearchParams({ back })}` : ""}`} className={`btn${!q.guesses || ((q.season || q.prize) && s.now?.id === t.id) ? "" : " main"}`}>Say what happened</A>
      {!q.weekly && (q.by === s.me.id || !q.by) && <Remove q={q} back={back ?? "/"} />}
    </>
  );
}

/** Somebody has said what happened, and I haven't asked to be told. */
function Waiting({ q, t, onLook }: { q: Asked; t: Title; onLook: () => void }) {
  const { act, busy } = useApp();
  return (
    <>
      <About q={q} t={t} />
      <p>Somebody has said what happened.</p>
      {q.behind !== null && <p className="b">{t.kind === "show" ? `It looks like you haven't seen episode ${q.behind} yet, so this could give it away.` : "It looks like you haven't seen it yet, so this will give it away."}</p>}
      <Yours q={q} />
      <button className={`btn tall${q.behind === null ? " main" : ""}`} disabled={busy} onClick={() => { onLook(); void act(`/questions/${q.id}/look`); }}>{q.behind === null ? "Show me" : "Show me anyway"}</button>
    </>
  );
}

/** Saying what happened, or putting it right. */
function Happened({ q, t, back }: { q: Asked; t: Title; back: string }) {
  const { act, busy } = useApp();
  const [picks, setPicks] = useState(q.answer);
  const same = !!picks && !!q.answer && isRight(picks, q.answer);
  const save = async () => {
    if (!(await act(`/questions/${q.id}/answer`, { picks }))) return;
    toPlay = q.id;
    go(back, true);
  };
  return (
    <Page of={t}>
      <Back title="What happened?" to={back} />
      <main>
        <div className="tight">
          <h2>{q.words}</h2>
          <span>{q.one ? "Pick what happened." : "Pick everything that happened."}</span>
        </div>
        {q.answered && !q.answer && <p>Somebody has already said what happened. Saving this replaces it.</p>}
        <Picks label="What happened" choices={q.choices} one={q.one} picks={picks} onPick={setPicks} none={noneOf(q)} gone={q.weekly?.gone} />
        <button className="btn main tall" disabled={busy || !picks || same} onClick={() => void save()}>Save what happened</button>
        <p>If this turns out to be wrong, anyone can change it{q.prize ? ", and the prize goes to whoever was closest" : ""}.</p>
      </main>
    </Page>
  );
}

/** How somebody did: "You got 3 of 5 right". */
const scoreText = (q: Asked, happened: number[]) => {
  const N = q.choices.length, whole = q.one || !!q.weekly;
  return !q.mine ? null : isRight(q.mine, happened) ? (whole ? "You were right" : `You got all ${N} right`) : whole ? "You were wrong" : `You got ${rightOf(q.mine, happened, N)} of ${N} right`;
};
/** Everyone and how they did, and what was guessed. `holding` puts the prize on whoever won it. */
function Everyone({ q, happened, onPlay, holding = (p) => p }: { q: Asked; happened: number[]; onPlay: (() => void) | null; holding?: (p: Person) => Pick<Person, "box" | "outfit"> }) {
  const { s, name } = useApp();
  const guesses = q.guesses ?? {}, N = q.choices.length;
  // A weekly one is right or wrong: how many names somebody left out says nothing.
  const whole = q.one || !!q.weekly;
  return (
    <>
      {q.guessed.length > 0 && (
        <div className="people">
          {s.people.map((p) => {
            const g = guesses[p.id];
            return (
              <div key={p.id}>
                <Box of={holding(p)} mood={!g ? "wait" : isRight(g, happened) ? "in" : whole ? "out" : "in"} size="min(100%, 4rem)" />
                <span className="b">{name(p.id)}</span>
                <span className="w">{!g ? "Didn't guess" : whole ? (isRight(g, happened) ? "Right" : "Wrong") : `${rightOf(g, happened, N)} of ${N}`}</span>
              </div>
            );
          })}
        </div>
      )}
      <Tally q={q} guesses={guesses} happened={happened} />
      {onPlay && <button type="button" className="btn" onClick={onPlay}>Watch it again</button>}
      <A href={`/question/${q.id}/happened`} className="link">That isn't what happened</A>
    </>
  );
}

/** Nobody got all of it right, and some of them tied, so everyone votes on who gets the prize. Once that's over, it waits for you to ask who won. */
function Tie({ q, t, happened, back, onPlay, onLook }: { q: Asked; t: Title; happened: number[]; back: string; onPlay: (() => void) | null; onLook: () => void }) {
  const { s, me, act, busy } = useApp();
  const prize = prizeFor(t), vote = q.vote, may = !!vote?.voters.includes(me.id);
  const [pick, setPick] = useState(vote?.mine ?? null);
  const rest = s.people.filter((p) => p.id !== me.id && q.tied?.includes(p.id)), waiting = vote ? s.people.filter((p) => p.id !== me.id && vote.voters.includes(p.id) && !vote.voted.includes(p.id)) : [];
  // Whoever has the last vote sees who won right after it.
  const save = async () => { onLook(); await act(`/questions/${q.id}/vote`, { person: pick }); };
  const same = pick !== null && pick === vote?.mine;
  return (
    <Page of={t}>
      <Back title={q.words} to={back} />
      <main>
        <div className="stack">
          <span className="b">{title(t)}</span>
          <h2 className="huge">{vote ? "It's a tie" : "The voting is over"}</h2>
          <div className="prize">
            {prize ? <PrizeAlone prize={prize} /> : <Mark d={ICONS.star} />}
            <span className="tight">
              <span className="b">Nobody {q.one ? "guessed right" : `got all ${q.choices.length} right`}</span>
              <span>{listText([...(q.tied?.includes(me.id) ? ["You"] : []), ...rest.map((p) => p.name)])} tied</span>
            </span>
          </div>
        </div>
        {!vote ? (
          <button className="btn main tall" disabled={busy} onClick={() => { onLook(); void act(`/questions/${q.id}/look`); }}>Show me who won</button>
        ) : (
          <>
            {may ? (
              <>
                <div className="stack">
                  <h2>Who should get {prize ? `the ${called(prize)}` : "the prize"}?</h2>
                  <div className="opts one" role="group" aria-label="Your vote">
                    {rest.map((p) => <button key={p.id} type="button" className="opt ballot" aria-pressed={pick === p.id} onClick={() => setPick(p.id)}><Box of={p} size="2.6rem" /><span>{p.name}</span><i><Icon d={ICONS.check} size={18} /></i></button>)}
                  </div>
                </div>
                <button className="btn main tall" disabled={busy || !pick || same} onClick={() => void save()}>{same ? "Your vote is saved" : vote.mine ? "Change my vote" : "Save my vote"}</button>
              </>
            ) : <p>You're in the tie, so the others decide who gets it.</p>}
            <div className="lines">
              {/* With only one vote, who won says what it was. */}
              {may && vote.voters.length > 1 && <span>Nobody sees how you voted.</span>}
              {waiting.length > 0 && <span>Waiting for {listText(waiting.map((p) => p.name))}.</span>}
              <span>The last day to vote is {dayText(vote.by, s.today)}.</span>
            </div>
          </>
        )}
        <h2>What everyone guessed</h2>
        <Everyone q={q} happened={happened} onPlay={onPlay} />
      </main>
    </Page>
  );
}

/** Who was right, and whoever won with their prize on. */
function Result({ q, t, happened, won, back, onPlay }: { q: Asked; t: Title; happened: number[]; won: string[]; back: string; onPlay: (() => void) | null }) {
  const { s, me, act, busy, name } = useApp();
  const N = q.choices.length, mine = q.prize && won.includes(me.id), prize = q.prize ? prizeFor(t) : null;
  const holding = (p: Person) => (prize && won.includes(p.id) ? { box: p.box, outfit: { ...p.outfit, [prize.part]: prize.id } } : p);
  const score = scoreText(q, happened), others = s.people.filter((p) => p.id !== me.id && won.includes(p.id)), wearing = prize && me.outfit[prize.part] === prize.id;
  // How it went to somebody who hadn't got all of it right.
  const right = Object.values(q.guesses ?? {}).some((g) => isRight(g, happened));
  const why = q.tied ? (won.length > 1 ? "It was a tie, and so was the vote." : "It was a tie, so it went to a vote.") : right || !won.length ? null : `Nobody ${q.one ? "guessed right" : `got all ${N} right`}, so it went to the closest guess.`;
  const rest = <Everyone q={q} happened={happened} onPlay={onPlay} holding={holding} />;
  const item = q.weekly?.pass ? itemOn(t) : null;
  if (item && won.includes(me.id)) {
    const happenedText = happened.length ? listText(happened.map((n) => q.choices[n])) : "nobody";
    const mates = s.people.filter((p) => p.id !== me.id && won.includes(p.id)), from = (q.weekly!.from).filter((id) => id !== me.id);
    return (
      <Page of={t}>
        <Back title={`You took the ${itemName(item!)}`} to={back} />
        <main>
          <div className="passed"><Box of={{ ...me, left: item, spent: undefined }} size="10rem" clear label={`Your popcornhead, holding the ${itemName(item!)}`} /></div>
          <div className="lines">
            <span className="b">{title(t)}, episode {q.locks}</span>
            <span>You had it right: {happenedText}.</span>
            {from.length > 0 && <span>It was with {listText(from.map((id) => name(id)))}.</span>}
            {mates.length > 0 && <span>{listText(mates.map((p) => p.name))} {mates.length === 1 ? "has" : "have"} one too.</span>}
            <span>It's yours until someone takes it.</span>
            {me.left === "scroll" && !me.spent && <span>Tap it in your hand on Now to vote someone off the island.</span>}
          </div>
          <A href={back} className="btn main tall">Done</A>
          <h2>{q.words}</h2>
          {rest}
        </main>
      </Page>
    );
  }
  if (mine) {
    return (
      <Page of={t} lay="show">
        <Poster t={t} more beside>
          <Flying drop />
          <div className="winner">{prize ? <Box of={holding(me)} size="100%" label={`Your popcornhead, holding the ${called(prize)}`} /> : <Box of={me} size="100%" />}</div>
        </Poster>
        <main>
          <div className="stack">
            <h1 className="split-name"><span>{score} about</span> <Name as="span" most={2.6} first>{t.name}</Name></h1>
            <div className="lines">
              <span className="b">{prize ? `You won the ${called(prize)}` : "You won its prize"}</span>
              {why && <span>{why}</span>}
              <span>{prize ? "Only people who have won this prize can have it on." : "It isn't ready yet. You'll have it once it is."}</span>
              {others.length > 0 && <span>{listText(others.map((p) => p.name))} won it too.</span>}
            </div>
          </div>
          {prize && !wearing && <button className="btn main tall" disabled={busy} onClick={async () => { if (await act("/me", { outfit: { ...me.outfit, [prize.part]: prize.id } })) go("/"); }}>Put it on</button>}
          <A href={back} className={`btn${prize && !wearing ? "" : " main"}`}>{wearing ? "Done" : prize ? "Not now" : "Done"}</A>
          <h2>{q.words}</h2>
          {rest}
        </main>
      </Page>
    );
  }
  return (
    <Page of={t}>
      <Back title={q.words} to={back} />
      <main>
        <div className="stack">
          <span className="b">{title(t)}</span>
          {score && <h2 className="huge">{score}</h2>}
          {q.prize && (
            <div className="prize">
              {prize ? <PrizeAlone prize={prize} gray={!others.length} /> : <Mark d={ICONS.star} />}
              <span className="tight">
                <span className="b">{others.length ? `${listText(others.map((p) => p.name))} won ${prize ? `the ${called(prize)}` : "its prize"}` : q.guessed.length ? "Whoever won the prize isn't in the group anymore" : "Nobody guessed, so nobody won the prize"}</span>
                {why && <span>{why}</span>}
              </span>
            </div>
          )}
        </div>
        {rest}
      </main>
    </Page>
  );
}

/** `/questions/:title`: everything asked about one thing. */
export function Questions({ id, back }: { id: string; back: string | null }) {
  const { s } = useApp();
  // Kept on everything opened from here, so coming back doesn't lose where this was opened from.
  const here = `/questions/${id}${back ? `?${new URLSearchParams({ back })}` : ""}`;
  const t = titleIn(s, id), all = s.questions.filter((q) => q.title === id), later = s.later.find((x) => x.title === id);
  if (!t) return <Gone back="/" />;
  const groups: [string, Asked[]][] = [["Open", all.filter((q) => !q.locked)], ["Locked", all.filter((q) => q.locked && !q.answered)], ["Answered", all.filter((q) => q.answered)]];
  const words = (q: Asked): string[] => {
    if (q.answer) return [scoreText(q, q.answer) ?? "You didn't guess", ...(q.won ? [] : [!q.vote ? "See who won the prize" : q.vote.voters.includes(s.me.id) && !q.vote.mine ? "Vote on who gets the prize" : "It's a tie, and the voting isn't over"])];
    if (q.answered) return [q.mine ? "See if you were right" : "See what happened"];
    const locks = q.locked ? "Nobody has said what happened yet" : `Locks ${locksText(t.kind, q.locks)}`;
    const mine = q.mine ? ["You've guessed", locks] : q.locked ? [locks] : ["You haven't guessed yet", locks];
    return q.season ? ["The whole season", ...mine] : mine;
  };
  const prize = prizeFor(t);
  return (
    <Page of={t}>
      <Back title="Questions and guesses" to={back ?? (s.history.some((p) => p.title.id === id) ? "/history" : "/")} />
      <main>
        <div className="tight">
          <Name most={2.2}>{t.name}</Name>
          {t.season && <span className="b">Season {t.season}</span>}
        </div>
        {later && <CaughtUp t={t} to={later.episode ?? 1} text={`There's a question that could give away something you haven't seen. It's for when you've seen ${later.episode ? `episode ${later.episode}` : "it"}.`} />}
        {groups.filter(([, list]) => list.length).map(([label, list]) => (
          <section key={label} className="prompts" aria-label={label}>
            <h2>{label}</h2>
            {list.map((q) => <Prompt key={q.id} href={questionPath(q, here)} left={q.prize && prize ? <span className="mark"><PrizeAlone prize={prize} gray={!!q.won && !q.won.includes(s.me.id)} /></span> : <Mark d={q.prize ? ICONS.star : ICONS.ask} />} head={q.words} text={words(q)} />)}
          </section>
        ))}
        {!all.length && !later && <p>Nobody has asked anything about it yet.</p>}
        {canAsk(s, t) && !all.some((q) => q.prize) && !later && <A href={askPath(t, { prize: "", back: here })} className="btn main">Ask the question for its prize</A>}
        {canAsk(s, t) && <A href={askPath(t, { back: here })} className="btn">{t.kind === "show" ? "Ask about one episode" : "Ask a smaller question"}</A>}
        {canAsk(s, t) && t.kind === "show" && <A href={askPath(t, { season: "", back: here })} className="btn">Ask about the season</A>}
      </main>
    </Page>
  );
}
