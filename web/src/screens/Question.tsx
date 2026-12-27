import { type ReactNode, useEffect, useState } from "react";
import { useApp } from "../app.tsx";
import { Picks, noneOf, picked, PrizeAlone, PrizeLine, Tally, askPath, called, canAsk, prizeFor, questionPath, titleIn } from "../asking.tsx";
import { Box, Flying } from "../popcorn.tsx";
import { Mark, Prompt } from "../prompt.tsx";
import { Reveal, canReveal } from "../reveal.tsx";
import { A, go } from "../route.tsx";
import { Back, ICONS, Name, Page, People, Poster, Sure, title } from "../ui.tsx";
import { isRight, locksText, rightOf } from "../../../shared/questions.ts";
import { listText } from "../../../shared/rules.ts";
import { showFor } from "../../../shared/outfit.ts";
import { itemFor, itemName } from "../../../shared/weekly.ts";
import type { Question as Asked, Title } from "../../../shared/types.ts";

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
  // Seeing who won is played once they've asked to be told, or have just said what happened, and again whenever they like (reveal.tsx).
  const [playing, setPlaying] = useState(!says && toPlay === id);
  useEffect(() => { if (!says) toPlay = null; }, [says]);
  if (!q || !t) return <Gone back={from ?? "/"} />;
  const back = from ?? (s.questions.filter((x) => x.title === t.id).length > 1 ? `/questions/${t.id}` : "/");
  if (says && q.locked === "all") return <Happened q={q} t={t} back={questionPath(q, from ?? undefined)} />;
  // It starts again when what happened is put right, or it would go on to say that the wrong people won.
  if (q.answer && playing && canReveal(q)) return <Reveal key={q.answer.join()} q={q} t={t} onDone={() => { setPlaying(false); scrollTo(0, 0); }} />;
  if (q.answer) return <Result q={q} t={t} happened={q.answer} back={back} onPlay={canReveal(q) ? () => setPlaying(true) : null} />;
  return (
    <Page of={t}>
      <Back title={q.words} to={back} />
      <main>{q.answered ? <Waiting q={q} t={t} onLook={() => setPlaying(true)} /> : q.locked ? <Locked q={q} t={t} back={from} /> : <Guess q={q} t={t} back={back} />}</main>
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
const toWin = (q: Asked) => (q.one ? "Guess right to win this" : `Get all ${q.choices.length} right to win this`);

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
      {q.prize && <PrizeLine t={t} head={toWin(q)} text="It's only for people who guess right" />}
      <People mood={(p) => (q.guessed.includes(p.id) ? "in" : "wait")} word={(p) => (q.guessed.includes(p.id) ? "Guessed" : "Not yet")} />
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

/** For someone who hasn't seen as far as this goes, as far as the app knows. */
function CaughtUp({ t, to, text }: { t: Title; to: number; text: string }) {
  const { act, busy } = useApp();
  return (
    <div className="note stack">
      <p>{text}</p>
      <button className="btn" disabled={busy} onClick={() => void act(`/titles/${t.id}/caught-up`, { episode: to })}>{t.kind === "show" ? `I've seen ${to > 1 ? "up to " : ""}episode ${to}` : "I've seen it"}</button>
    </div>
  );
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
      {q.prize && <PrizeLine t={t} head="Still to be won" text={q.one ? "It goes to whoever guessed right" : "It goes to whoever got all of it right"} />}
      {/* How it all turns out isn't known until it's over, and somebody who's behind doesn't know yet either. */}
      <A href={`/question/${q.id}/happened${back ? `?${new URLSearchParams({ back })}` : ""}`} className={`btn${!q.guesses || (q.prize && s.now?.id === t.id) ? "" : " main"}`}>Say what happened</A>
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
        <p>If this turns out to be wrong, anyone can change it{q.prize ? ", and the prize goes to whoever was right" : ""}.</p>
      </main>
    </Page>
  );
}

/** Who was right, and whoever won with their prize on. */
function Result({ q, t, happened, back, onPlay }: { q: Asked; t: Title; happened: number[]; back: string; onPlay: (() => void) | null }) {
  const { s, me, act, busy, name } = useApp();
  const guesses = q.guesses ?? {}, N = q.choices.length;
  // A weekly one is right or wrong: how many names somebody left out says nothing.
  const whole = q.one || !!q.weekly;
  const right = s.people.filter((p) => guesses[p.id] && isRight(guesses[p.id], happened));
  const mine = q.mine, won = q.prize && right.some((p) => p.id === me.id), prize = q.prize ? prizeFor(t) : null;
  const holding = (p: typeof me) => (prize && right.includes(p) ? { box: p.box, outfit: { ...p.outfit, [prize.part]: prize.id } } : p);
  const score = !mine ? null : isRight(mine, happened) ? (whole ? "You were right" : `You got all ${N} right`) : whole ? "You were wrong" : `You got ${rightOf(mine, happened, N)} of ${N} right`;
  const item = q.weekly?.pass ? itemFor(showFor(t)) : null, took = !!item && right.some((p) => p.id === me.id);
  const others = right.filter((p) => p.id !== me.id), wearing = prize && me.outfit[prize.part] === prize.id;
  const rest = (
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
  if (took) {
    const mates = right.filter((p) => p.id !== me.id), from = (q.weekly!.from).filter((id) => id !== me.id);
    const what = happened.length ? `${listText(happened.map((n) => q.choices[n]))} went home.` : "Nobody went home.";
    return (
      <Page of={t}>
        <Back title={`You took the ${itemName(item!)}`} to={back} />
        <main>
          <div className="passed"><Box of={{ ...me, left: item! }} size="10rem" label={`Your box, holding the ${itemName(item!)}`} /></div>
          <div className="lines">
            <span className="b">{title(t)}, episode {q.locks}</span>
            <span>You had it right: {what}</span>
            {from.length > 0 && <span>It was with {listText(from.map((id) => name(id)))}.</span>}
            {mates.length > 0 && <span>{listText(mates.map((p) => p.name))} {mates.length === 1 ? "has" : "have"} one too.</span>}
            <span>It's yours until someone takes it.</span>
          </div>
          <A href={back} className="btn main tall">Done</A>
          <h2>{q.words}</h2>
          {rest}
        </main>
      </Page>
    );
  }
  if (won) {
    return (
      <Page of={t} lay="show">
        <Poster t={t} more beside>
          <Flying drop />
          <div className="winner">{prize ? <Box of={holding(me)} size="100%" label={`Your box, holding the ${called(prize)}`} /> : <Box of={me} size="100%" />}</div>
        </Poster>
        <main>
          <div className="stack">
            <h1 className="split-name"><span>{score} about</span> <Name as="span" most={2.6} first>{t.name}</Name></h1>
            <div className="lines">
              <span className="b">{prize ? `You won the ${called(prize)}` : "You won its prize"}</span>
              <span>{prize ? "This prize is only for people who guessed right." : "It isn't ready yet. You'll have it once it is."}</span>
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
              <span className="b">{others.length ? `${listText(others.map((p) => p.name))} won ${prize ? `the ${called(prize)}` : "its prize"}` : `Nobody ${q.one ? "guessed right" : "got all of it right"}, so nobody won the prize`}</span>
            </div>
          )}
        </div>
        {rest}
      </main>
    </Page>
  );
}

/** `/questions/:title`: everything asked about one thing. */
export function Questions({ id }: { id: string }) {
  const { s } = useApp();
  const t = titleIn(s, id), all = s.questions.filter((q) => q.title === id), later = s.later.find((x) => x.title === id);
  if (!t) return <Gone back="/" />;
  const groups: [string, Asked[]][] = [["Open", all.filter((q) => !q.locked)], ["Locked", all.filter((q) => q.locked && !q.answered)], ["Answered", all.filter((q) => q.answered)]];
  const words = (q: Asked): string[] => {
    if (q.answer) return q.mine ? [isRight(q.mine, q.answer) ? "You were right" : q.one || q.weekly ? "You were wrong" : `You got ${rightOf(q.mine, q.answer, q.choices.length)} of ${q.choices.length} right`] : ["You didn't guess"];
    if (q.answered) return [q.mine ? "See if you were right" : "See what happened"];
    const locks = q.locked ? "Nobody has said what happened yet" : `Locks ${locksText(t.kind, q.locks)}`;
    return q.mine ? ["You've guessed", locks] : q.locked ? [locks] : ["You haven't guessed yet", locks];
  };
  const prize = prizeFor(t);
  return (
    <Page of={t}>
      <Back title="Questions and guesses" to={s.history.some((p) => p.title.id === id) ? "/history" : "/"} />
      <main>
        <div className="tight">
          <Name most={2.2}>{t.name}</Name>
          {t.season && <span className="b">Season {t.season}</span>}
        </div>
        {later && <CaughtUp t={t} to={later.episode ?? 1} text={`There's a question that could give away something you haven't seen. It's for when you've seen ${later.episode ? `episode ${later.episode}` : "it"}.`} />}
        {groups.filter(([, list]) => list.length).map(([label, list]) => (
          <section key={label} className="prompts" aria-label={label}>
            <h2>{label}</h2>
            {list.map((q) => <Prompt key={q.id} href={questionPath(q, `/questions/${id}`)} left={q.prize && prize ? <span className="mark"><PrizeAlone prize={prize} gray={!!q.answer && !(q.mine && isRight(q.mine, q.answer))} /></span> : <Mark d={q.prize ? ICONS.star : ICONS.ask} />} head={q.words} text={q.weekly ? [`Episode ${q.locks}`, ...words(q)] : words(q)} />)}
          </section>
        ))}
        {!all.length && !later && <p>Nobody has asked anything about it yet.</p>}
        {canAsk(s, t) && !all.some((q) => q.prize) && !later && <A href={askPath(t, { prize: "", back: `/questions/${id}` })} className="btn main">Ask the question for its prize</A>}
        {canAsk(s, t) && <A href={askPath(t, { back: `/questions/${id}` })} className="btn">Ask a smaller question</A>}
      </main>
    </Page>
  );
}
