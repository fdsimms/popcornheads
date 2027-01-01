import { type ReactNode, useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { CaughtUp, PrizeAlone, PrizeLine, Tally, askPath, called, canAsk, guessText, happenedText, prizeFor, questionPath, seeText, titleIn } from "../asking.tsx";
import { Answering, HowTo } from "../kinds.tsx";
import { Box, Flying } from "../popcorn.tsx";
import { Mark, Prompt } from "../prompt.tsx";
import { Reveal, canReveal } from "../reveal.tsx";
import { A, go } from "../route.tsx";
import { Back, ICONS, Icon, Name, Page, People, Poster, Sure, title } from "../ui.tsx";
import { prizeWords } from "../../../shared/kinds.ts";
import { type Put, allRight, closesText, isSaved, lockedText, nobodyText, offBy, putFor, scoreText, sendOf, startsText, toldOf } from "../../../shared/questions.ts";
import { isFew, wonText } from "../../../shared/reveal.ts";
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
  // What they've put in so far. It can start while they're here, and then it's too late to save.
  const [put, setPut] = useState<Put | undefined>();
  if (!q || !t) return <Gone back={from ?? "/"} />;
  const back = from ?? (s.questions.filter((x) => x.title === t.id).length > 1 ? `/questions/${t.id}` : "/");
  if (says && q.locked === "all") return <Happened q={q} t={t} back={questionPath(q, from ?? undefined)} />;
  // It starts again when what happened is put right, or it would go on to say that the wrong people won.
  if (q.answer && playing && (playing === "all" || q.won) && canReveal(q)) return <Reveal key={q.answer.join()} q={q} t={t} late={playing === "late"} onDone={() => { setPlaying(null); scrollTo(0, 0); }} />;
  const onPlay = canReveal(q) ? () => setPlaying("all") : null;
  if (q.answer && !q.won) return <Tie q={q} t={t} back={back} onPlay={onPlay} onLook={() => setPlaying("late")} />;
  if (q.answer) return <Result q={q} t={t} won={q.won!} back={back} onPlay={onPlay} />;
  return (
    <Page of={t}>
      <Back title={q.words} to={back} />
      <main>{q.answered ? <Waiting q={q} t={t} onLook={() => setPlaying("all")} /> : q.locked ? <>{put !== undefined && isLost(q, put) && <TooLate />}<Locked q={q} t={t} back={from} /></> : <Guess q={q} t={t} back={back} put={put === undefined ? putFor(q, false) : put} onPut={setPut} />}</main>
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
    {guessText(q).map((x) => <span key={x}>{x}</span>)}
    {children}
  </div>
);

/** A guess that was all there, and not saved before it started. */
export const isLost = (q: Asked, put: Put) => !!sendOf(q, put, false) && !isSaved(q, put, false);
export const TooLate = () => <p className="note" role="status">It started before you saved your guess, so your guess doesn't count.</p>;

function Guess({ q, t, back, put, onPut }: { q: Asked; t: Title; back: string; put: Put; onPut: (put: Put) => void }) {
  const { s, act, busy, say } = useApp();
  const body = sendOf(q, put, false), same = isSaved(q, put, false), prize = prizeWords(q.kind ?? null, q.one);
  const save = async () => {
    if (!(await act(`/questions/${q.id}/guess`, body!))) return;
    say("Your guess is saved.");
    go(back);
  };
  return (
    <>
      <About q={q} t={t} />
      <div className="stack">
        <HowTo q={q} />
        <Answering q={q} put={put} onPut={onPut} />
      </div>
      {q.prize && <PrizeLine t={t} head={`${prize.win} to win this`} text={prize.tie} />}
      <People mood={(p) => (q.guessed.includes(p.id) ? "in" : "wait")} word={(p) => (q.guessed.includes(p.id) ? "Guessed" : "Not guessed")} />
      <button className="btn main tall" disabled={busy || !body || same} onClick={() => void save()}>{q.mine ? (same ? "Your guess is saved" : "Change my guess") : "Save my guess"}</button>
      <p>You can change it until {startsText(t.kind, q.locks)}. Nobody sees yours until then.</p>
      {!q.weekly && (q.by === s.me.id || !q.by) && <Remove q={q} back={back} />}
    </>
  );
}
function Remove({ q, back }: { q: Asked; back: string }) {
  const { act } = useApp();
  return <Sure ask="Remove this question" warn="This deletes it, and everyone's guesses. It can't be undone." yes="Remove" no="Keep" onYes={async () => { if (await act(`/questions/${q.id}/remove`)) go(back); }} />;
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
      {q.guesses ? q.guessed.length > 0 && <Tally q={q} /> : (
        <>
          <CaughtUp t={t} to={Math.max(1, q.locks - 1)} text={`You'll see everyone's guesses here once you've seen ${t.kind === "show" ? `episode ${q.locks - 1}` : "it"}.`} />
          <Yours q={q} />
        </>
      )}
      {q.prize && <PrizeLine t={t} head="Still to be won" text={`Goes to whoever ${prizeWords(q.kind ?? null, q.one).won}`} />}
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
  const [put, setPut] = useState(() => putFor(q, true));
  const body = sendOf(q, put, true), same = isSaved(q, put, true);
  const save = async () => {
    if (!(await act(`/questions/${q.id}/answer`, body!))) return;
    toPlay = q.id;
    go(back, true);
  };
  return (
    <Page of={t}>
      <Back title="What happened?" to={back} />
      <main>
        <div className="tight">
          <h2>{q.words}</h2>
          <HowTo q={q} happened />
        </div>
        {q.answered && !q.answer && <p>Somebody has already said what happened. Saving this replaces it.</p>}
        {q.counted && <p>{q.kind === "when" ? "The minute is from when somebody tapped “Just happened”." : "This is what the app counted while you watched."}</p>}
        <Answering q={q} put={put} onPut={setPut} happened />
        <button className="btn main tall" disabled={busy || !body || same} onClick={() => void save()}>Save what happened</button>
        <p>If this turns out to be wrong, anyone can change it{q.prize ? ", and the prize goes to whoever was closest" : ""}.</p>
      </main>
    </Page>
  );
}

/** Everyone and how they did, and what was guessed. `holding` puts the prize on whoever won it. */
function Everyone({ q, onPlay, holding = (p) => p }: { q: Asked; onPlay: (() => void) | null; holding?: (p: Person) => Pick<Person, "box" | "outfit"> }) {
  const { s, name } = useApp();
  const { of } = toldOf(q), guesses = new Map(of.guesses), won = q.won?.length ? q.won : null;
  // Guesses in people's own words have nothing right about them until the voting is over, unless somebody had it word for word.
  const how = (id: string, g: number[]) => (of.kind !== "own" || !offBy(of, g) ? scoreText(of, g, false) : !won ? "" : won.includes(id) ? "Closest" : "Not the closest");
  const good = (id: string, g: number[]) => (isFew(of) && offBy(of, g) < Infinity) || !offBy(of, g) || (won ? won.includes(id) : of.kind === "own");
  return (
    <>
      {q.guessed.length > 0 && (
        <div className="people">
          {s.people.map((p) => {
            const g = guesses.get(p.id);
            return (
              <div key={p.id}>
                <Box of={holding(p)} mood={!g ? "wait" : good(p.id, g) ? "in" : "out"} size="min(100%, 4rem)" />
                <span className="b">{name(p.id)}</span>
                <span className="w">{!g ? "Didn't guess" : how(p.id, g)}</span>
              </div>
            );
          })}
        </div>
      )}
      <Tally q={q} />
      {onPlay && <button type="button" className="btn" onClick={onPlay}>Watch again</button>}
      <A href={`/question/${q.id}/happened`} className="link">That isn't what happened</A>
    </>
  );
}

/** Nobody got all of it right, and some of them tied, so everyone votes on who gets the prize. With guesses in people's own words, they vote on whose was the closest, prize or not. Once that's over, it waits for you to ask who won. */
function Tie({ q, t, back, onPlay, onLook }: { q: Asked; t: Title; back: string; onPlay: (() => void) | null; onLook: () => void }) {
  const { s, me, act, busy } = useApp();
  const prize = prizeFor(t), vote = q.vote, may = !!vote?.voters.includes(me.id);
  const [pick, setPick] = useState(vote?.mine ?? null);
  const rest = s.people.filter((p) => p.id !== me.id && q.tied?.includes(p.id)), waiting = vote ? s.people.filter((p) => p.id !== me.id && vote.voters.includes(p.id) && !vote.voted.includes(p.id)) : [];
  // Whoever has the last vote sees who won right after it.
  const save = async () => { onLook(); await act(`/questions/${q.id}/vote`, { person: pick }); };
  const same = pick !== null && pick === vote?.mine, own = q.kind === "own", winning = prize ? `the ${called(prize)}` : "the prize";
  return (
    <Page of={t}>
      <Back title={q.words} to={back} />
      <main>
        <div className="stack">
          <span className="b">{title(t)}</span>
          <h2 className="huge">{!vote ? "The voting is over" : own ? "Whose is the closest?" : "It's a tie"}</h2>
          {own && (
            <div className="note tight">
              <span className="b">What happened</span>
              {happenedText(q).map((x) => <span key={x}>{x}</span>)}
            </div>
          )}
          {q.prize && (
            <div className="prize">
              {prize ? <PrizeAlone prize={prize} /> : <Mark d={ICONS.star} />}
              <span className="tight">
                <span className="b">{own ? `The closest wins ${winning}` : nobodyText(toldOf(q).of)}</span>
                {!own && <span>{listText([...(q.tied?.includes(me.id) ? ["You"] : []), ...rest.map((p) => p.name)])} tied</span>}
              </span>
            </div>
          )}
        </div>
        {!vote ? (
          <button className="btn main tall" disabled={busy} onClick={() => { onLook(); void act(`/questions/${q.id}/look`); }}>{q.prize ? "Show me who won" : "Show me whose was the closest"}</button>
        ) : (
          <>
            {may ? (
              <>
                <div className="stack">
                  {!own && <h2>Who should get {winning}?</h2>}
                  <div className="opts one" role="group" aria-label="Your vote">
                    {rest.map((p) => <button key={p.id} type="button" className="opt ballot" aria-pressed={pick === p.id} onClick={() => setPick(p.id)}><Box of={p} size="2.6rem" />{own ? <span className="tight"><span className="b">{p.name}</span><span>{q.wrote!.all?.[p.id]}</span></span> : <span>{p.name}</span>}<i><Icon d={ICONS.check} size={18} /></i></button>)}
                  </div>
                </div>
                <button className="btn main tall" disabled={busy || !pick || same} onClick={() => void save()}>{same ? "Your vote is saved" : vote.mine ? "Change my vote" : "Save my vote"}</button>
              </>
            ) : <p>{own ? "Nobody can vote for themselves, so the others decide." : "You're in the tie, so the others decide who gets it."}</p>}
            <div className="lines">
              {/* With only one vote, who won says what it was. */}
              {may && vote.voters.length > 1 && <span>Nobody sees how you voted.</span>}
              {waiting.length > 0 && <span>Waiting for {listText(waiting.map((p) => p.name))}.</span>}
              <span>The last day to vote is {dayText(vote.by, s.today)}.</span>
            </div>
          </>
        )}
        <h2>What everyone guessed</h2>
        <Everyone q={q} onPlay={onPlay} />
      </main>
    </Page>
  );
}

/** Who was right, and whoever won with their prize on. */
function Result({ q, t, won, back, onPlay }: { q: Asked; t: Title; won: string[]; back: string; onPlay: (() => void) | null }) {
  const { s, me, act, busy, name } = useApp();
  const { of } = toldOf(q), mine = q.prize && won.includes(me.id), prize = q.prize ? prizeFor(t) : null;
  const holding = (p: Person) => (prize && won.includes(p.id) ? { box: p.box, outfit: { ...p.outfit, [prize.part]: prize.id } } : p);
  const others = s.people.filter((p) => p.id !== me.id && won.includes(p.id)), right = allRight(of).length > 0, own = q.kind === "own", guess = of.guesses.find(([id]) => id === me.id)?.[1];
  // Who won, for when that isn't everyone who had it right.
  const whose = wonText({ me: won.includes(me.id), others: others.map((p) => p.name), all: won.length === s.people.length, prize: false, near: !right }).replace("!", "");
  const score = !guess ? null : own ? (won.length ? whose : null) : scoreText(of, guess, true), wearing = prize && me.outfit[prize.part] === prize.id;
  // How it went to somebody who hadn't got all of it right.
  const why = q.tied ? (own ? (won.length > 1 ? "Everyone voted, and it was a tie." : "Everyone voted.") : won.length > 1 ? "It was a tie, and so was the vote." : "It was a tie, so it went to a vote.") : right || !won.length ? null : `${nobodyText(of)}, so it went to the closest guess.`;
  const rest = <Everyone q={q} onPlay={onPlay} holding={holding} />;
  const item = q.weekly?.pass ? itemOn(t) : null;
  if (item && won.includes(me.id)) {
    const mates = s.people.filter((p) => p.id !== me.id && won.includes(p.id)), from = (q.weekly!.from).filter((id) => id !== me.id);
    return (
      <Page of={t}>
        <Back title={`You took the ${itemName(item!)}`} to={back} />
        <main>
          <div className="passed"><Box of={{ ...me, left: item, spent: undefined }} size="10rem" clear label={`Your popcornhead, holding the ${itemName(item!)}`} /></div>
          <div className="lines">
            <span className="b">{title(t)}, episode {q.locks}</span>
            <span>{guess && !offBy(of, guess) ? "You had it right" : "You were the closest"}: {listText(happenedText(q))}</span>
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
              <span className="b">{prize ? `You won the ${called(prize)}` : "You won the prize"}</span>
              {why && <span>{why}</span>}
              <span>{prize ? "Only people who have won this prize can have it on." : "It isn't ready yet. You'll have it once it is."}</span>
              {others.length > 0 && <span>{listText(others.map((p) => p.name))} won it too.</span>}
            </div>
          </div>
          {prize && !wearing && <button className="btn main tall" disabled={busy} onClick={async () => { if (await act("/me", { outfit: { ...me.outfit, [prize.part]: prize.id } })) go("/"); }}>Wear this</button>}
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
          {!q.prize && (item || (!right && won.length > 0 && !(own && score))) && (
            <div className="lines">
              {!right && won.length > 0 && !(own && score) && <span>{whose}.</span>}
              {item && <span>{won.length ? `${listText(others.map((p) => p.name))} took the ${itemName(item)}.` : `Nobody was right, so the ${itemName(item)} stays where it is.`}</span>}
            </div>
          )}
          {q.prize && (
            <div className="prize">
              {prize ? <PrizeAlone prize={prize} gray={!others.length} /> : <Mark d={ICONS.star} />}
              <span className="tight">
                <span className="b">{others.length ? `${listText(others.map((p) => p.name))} won ${prize ? `the ${called(prize)}` : "the prize"}` : q.guessed.length ? "Whoever won the prize isn't in the group anymore" : "Nobody guessed, so nobody won the prize"}</span>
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
  const item = itemName(itemOn(t));
  const words = (q: Asked): string[] => {
    if (q.answer) {
      const { of } = toldOf(q), guess = of.guesses.find(([id]) => id === s.me.id)?.[1], due = !q.vote ? "won" : q.vote.voters.includes(s.me.id) && !q.vote.mine ? "vote" : null;
      const how = !guess ? "You didn't guess" : q.kind !== "own" ? scoreText(of, guess, true) : !q.won ? "You've guessed" : q.won.includes(s.me.id) ? "Yours was the closest" : "Somebody else's was the closest";
      return [how, ...(q.won ? [] : [due ? seeText(q, due, item) : `${q.kind === "own" ? "The" : "It's a tie, and the"} voting isn't over`])];
    }
    if (q.answered) return [q.mine && q.kind !== "own" ? "See if you were right" : "See what happened"];
    const locks = q.locked ? lockedText(q) : closesText(t.kind, q.locks);
    const mine = q.mine ? ["You've guessed", locks] : q.locked ? [locks] : ["You haven't guessed", locks];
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
        {canAsk(s, t) && !all.some((q) => q.prize) && !later && <A href={askPath(t, { prize: "", back: here })} className="btn main">Ask the prize question</A>}
        {canAsk(s, t) && <A href={askPath(t, { back: here })} className="btn">{t.kind === "show" ? "Ask about one episode" : "Ask a question with no prize"}</A>}
        {canAsk(s, t) && t.kind === "show" && <A href={askPath(t, { season: "", back: here })} className="btn">Ask about the season</A>}
      </main>
    </Page>
  );
}
