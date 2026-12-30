import { useState } from "react";
import { useApp } from "../app.tsx";
import { PrizeLine, askPath, canAsk, nextLock, questionPath, titleIn } from "../asking.tsx";
import { KindList, KindMark, ThingsField, Wins, WordsField, enoughThings, useKinds } from "../kinds.tsx";
import { Prompt } from "../prompt.tsx";
import { go } from "../route.tsx";
import { Back, Choice, Field, Page, Stepper, title } from "../ui.tsx";
import { KINDS, STARTER, isKind, prizeWords } from "../../../shared/kinds.ts";
import { type AnswerKind, FEWEST_CHOICES, MOST_CHOICES, isNames, lastLock, linesOf } from "../../../shared/questions.ts";
import type { Title } from "../../../shared/types.ts";
import { MOST_PEOPLE } from "../../../shared/weekly.ts";
import { Waiting } from "../waiting.tsx";

/** Everything but who leaves, which only comes up every episode. Nothing is so many minutes into a game, which is played over nights, or into a whole season. */
const kindsOn = (t: Title, season: boolean) => (Object.keys(KINDS) as AnswerKind[]).filter((k) => k !== "leaves" && (k !== "when" || (t.kind === "show" && !season) || t.kind === "movie"));

/** `/ask/:title`: what kind of question to ask everyone about what's on, and `/ask/:title/:kind` for writing it, where "answers" is one with answers of its own. With `prize`, it starts as the one for its prize, with `season` as one about the whole season, and otherwise as one about the next episode. */
export function Ask({ id, kind, prize, season, back }: { id: string; kind?: string; prize: boolean; season: boolean; back: string }) {
  const { s } = useApp();
  const t = titleIn(s, id), kinds = useKinds(t);
  if (!t || !canAsk(s, t)) {
    return (
      <Page of={t}>
        <Back title="Ask a question" to={back} />
        <main><p>You can only ask about something while it's on, and before the last of it has started.</p></main>
      </Page>
    );
  }
  const more = { ...(prize ? { prize: "" } : {}), ...(season ? { season: "" } : {}), back }, to = (k: string) => askPath(t, more, k), all = kindsOn(t, season || prize);
  const picked = kind === "answers" ? null : isKind(kind) && all.includes(kind) ? kind : undefined;
  if (picked !== undefined) return <Write t={t} kind={picked} forPrize={prize} forSeason={season} minutes={kinds?.minutes ?? null} back={back} from={askPath(t, more)} />;
  return (
    <Page of={t}>
      <Back title="What kind of question?" to={back} label="Cancel" />
      <main>
        {kinds ? (
          <KindList kinds={all} fits={kinds.fits} kind={t.kind} to={to} lead={<section className="prompts" aria-label="With your own answers"><Prompt href={to("answers")} left={<KindMark kind="answers" />} head="Pick an answer" text="You type what there is to pick from" /></section>} />
        ) : <Waiting />}
      </main>
    </Page>
  );
}

function Write({ t, kind, forPrize, forSeason, minutes, back, from }: { t: Title; kind: AnswerKind | null; forPrize: boolean; forSeason: boolean; minutes: number | null; back: string; from: string }) {
  const { s, act, busy, name } = useApp();
  const first = nextLock(s, t), last = lastLock(t), taken = s.questions.find((q) => q.title === t.id && q.prize);
  const [words, setWords] = useState("");
  // The names that are asked about every episode are most likely who this is about too.
  const [answers, setAnswers] = useState(kind === "list" ? STARTER.join("\n") : isNames(kind) ? (t.weekly?.people.join("\n") ?? "") : "");
  const [one, setOne] = useState(true);
  const [prize, setPrize] = useState(forPrize && !taken);
  const [whole, setWhole] = useState(forSeason);
  const [picked, setPicked] = useState<number | null>(null);
  // The next one for a small question, and the last for the prize, when it's known how many there are.
  const locks = Math.max(first, picked ?? (prize && last ? last : first)), choices = linesOf(answers), most = isNames(kind) ? MOST_PEOPLE : MOST_CHOICES;
  // The one for a show's prize is about the whole season, so one that can't be about that can't be for the prize either.
  const show = t.kind === "show", oneOnly = show && kind === "when", season = show && (prize || whole);
  const typed = kind === null || isNames(kind), ready = typed ? choices.length >= FEWEST_CHOICES && choices.length <= most : kind !== "list" || enoughThings(answers), wins = prizeWords(kind, one);
  const save = async () => {
    const next = await act(`/titles/${t.id}/ask`, { words, choices, one, locks, prize, season, ...(kind ? { kind, minutes } : {}) });
    const mine = next?.questions.filter((q) => q.title === t.id && q.by === s.me.id).at(-1);
    if (mine) go(questionPath(mine, back), true);
  };
  return (
    <Page of={t}>
      <Back title={kind ? KINDS[kind].name : "Pick an answer"} to={from} />
      <main>
        <span className="b">{title(t)}</span>
        <WordsField kind={kind} words={words} onWords={setWords} season={season} example={(prize || season) && (kind === null || kind === "person") ? "Who wins?" : kind === null ? "Who has the first fight?" : undefined} />
        {show && !oneOnly && <Choice label="When will everyone know?" value={season ? "season" : "episode"} options={[["episode", "After one episode"], ["season", "At the end of the season"]]} onPick={(v) => { setWhole(v === "season"); if (v === "episode") setPrize(false); }} />}
        {typed && <Field label={kind ? "Names to pick from" : "Answers to pick from"} hint="Put each one on its own line.">{(x) => <textarea id={x} rows={5} value={answers} onChange={(e) => setAnswers(e.target.value)} />}</Field>}
        {typed && choices.length > most && <p>That's {choices.length} {kind ? "names" : "answers"}. The most there can be is {most}.</p>}
        {kind === "list" && <ThingsField list={answers} onList={setAnswers} />}
        {kind === null && (
          <>
            <Choice label="People can pick" value={one ? "one" : "any"} options={[["one", "Only one"], ["any", "Any number"]]} onPick={(v) => setOne(v === "one")} />
            <p>Everyone can also pick "None of these".</p>
          </>
        )}
        {t.kind === "show" || t.kind === "game" ? <Stepper label={`Guesses close at the start of ${t.kind === "show" ? "episode" : "session"}`} value={locks} min={first} max={last ?? 999} onChange={setPicked} /> : <p>Guesses close when {t.kind === "movie" ? "the movie" : "it"} starts.</p>}
        {!prize && kind && <Wins kind={kind} />}
        {oneOnly ? null : taken ? <p>{name(taken.by)} already asked the prize question, so this one has no prize.</p> : (
          <div className="stack">
            <button type="button" role="switch" aria-checked={prize} className="flip" onClick={() => setPrize(!prize)}>
              <span className="tight"><span className="b">This is the prize question</span><span>One question for each {t.kind === "show" ? "season" : t.kind === "game" ? "game" : t.kind === "movie" ? "movie" : "one"}</span></span>
              <i />
            </button>
            {prize && <PrizeLine t={t} head={`Whoever ${wins.wins} wins this`} text={wins.tie} />}
          </div>
        )}
        <button className="btn main tall" disabled={busy || !words.trim() || !ready} onClick={() => void save()}>Ask everyone</button>
        <p>Anyone who hasn't seen as far as you won't see it until they have.</p>
      </main>
    </Page>
  );
}
