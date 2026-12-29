import { type ReactNode, useEffect, useState } from "react";
import { api } from "./api.ts";
import { useApp } from "./app.tsx";
import { Box } from "./popcorn.tsx";
import { Prompt } from "./prompt.tsx";
import { ICONS, Field, Icon } from "./ui.tsx";
import { KINDS, MOST_SAID, MOST_THROWN, howTo, suits } from "../../shared/kinds.ts";
import { type AnswerKind, FEWEST_LISTED, LIST_PICKS, MOST_ASK, MOST_CHOICES, MOST_COUNT, MOST_MINUTES, type Put, linesOf, minutesText, noneText, stillToPick, takesOne } from "../../shared/questions.ts";
import type { Kind, KindsFor, Person, Question, Title } from "../../shared/types.ts";

// Each kind of question (shared/kinds.ts): what's tapped to answer one, whether that's guessing or saying what happened, and what's filled in to ask one.

/** One for each kind, and one for answers somebody types. */
export const KIND_ICONS: Record<AnswerKind | "answers", string> = {
  answers: "M4 5h16v14H4zM8 10h8M8 14h5",
  many: "M9.5 4l-2 16M16.5 4l-2 16M4.5 9h16M3.5 15h16",
  own: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20ZM14 6.5 17.5 10",
  list: "M3.5 6l1.5 1.500L8 4.500M3.5 12.5 5 14l3-3M12 6h9M12 12.500h9M12 19h9M4 19h3",
  when: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2",
  two: "M8 11a3.3 3.3 0 1 0 0-6.600A3.3 3.3 0 0 0 8 11ZM2 19.500c.5-3.7 2.7-5.3 6-5.300s5.5 1.6 6 5.300M16 11a3.3 3.3 0 0 0 0-6.600M17.5 14.400c2.5.4 4 2 4.5 5.1",
  us: "M5 11h14l-2 10H7L5 11ZM6 10.500a3 3 0 0 1 2.5-4.5 3.6 3.6 0 0 1 7 0A3 3 0 0 1 18 10.5",
  leaves: "M13 4H5v16h8M10 12h11m-4-4 4 4-4 4",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.500c.8-4 3.7-5.7 7.5-5.700s6.7 1.7 7.5 5.7",
  yesno: "M2.5 12.5 6 16l6.5-8M15 9l6.5 6.500m0-6.500L15 15.5",
};
export const KindMark = ({ kind }: { kind: AnswerKind | "answers" }) => <span className="mark"><Icon d={KIND_ICONS[kind]} size={26} /></span>;

// ===== Answering one =====

/** What there is to pick from, with a way to say none of it. `picks` is null while nothing has been picked. With `most`, one more takes the place of the first. */
function Picks({ label, choices, most, picks, onPick, none, gone = [], who }: { label: string; choices: string[]; most: number; picks: number[] | null; onPick: (picks: number[]) => void; none: string | null; gone?: number[]; who?: (Person | undefined)[] }) {
  const has = (n: number) => !!picks?.includes(n);
  const flip = (n: number) => onPick(has(n) ? picks!.filter((x) => x !== n) : [...(picks ?? []).slice(most > (picks?.length ?? 0) ? 0 : 1), n]);
  const row = (key: string, text: string, on: boolean, tap: () => void, of?: Person) => (
    <button key={key} type="button" className={`opt${of ? " ballot" : ""}`} aria-pressed={on} onClick={tap}>{of && <Box of={of} size="2.6rem" />}<span>{text}</span><i><Icon d={ICONS.check} size={18} /></i></button>
  );
  return (
    <div className={`opts${most === 1 ? " one" : ""}`} role="group" aria-label={label}>
      {/* Somebody who has left the group is only there for whoever has picked them. */}
      {choices.map((c, n) => !gone.includes(n) && (!who || who[n] || has(n)) && row(String(n), c, has(n), () => flip(n), who?.[n]))}
      {none !== null && row("none", none, picks?.length === 0, () => onPick([]))}
    </div>
  );
}
/** A number, to tap up and down or to type. For a time there's also a line to drag along, as long as the episode is. */
function Counter({ label, value, most, onPick, unit, along }: { label: string; value: number | null; most: number; onPick: (n: number | null) => void; unit?: string; along?: number }) {
  const to = (n: number) => onPick(Math.min(most, Math.max(0, n)));
  return (
    <div className="counter" role="group" aria-label={label}>
      <div>
        <button type="button" className="btn" aria-label="One less" disabled={value === 0} onClick={() => to((value ?? 1) - 1)}><Icon d={ICONS.minus} size={22} /></button>
        <input className="h" inputMode="numeric" autoComplete="off" aria-label={unit ? `${label}, ${unit}` : label} placeholder="?" value={value ?? ""} onChange={(e) => { const typed = e.target.value.replace(/\D/g, ""); if (typed) to(+typed); else onPick(null); }} />
        <button type="button" className="btn" aria-label="One more" disabled={value === most} onClick={() => to((value ?? 0) + 1)}><Icon d={ICONS.plus} size={22} /></button>
      </div>
      {unit && <span>{unit}</span>}
      {along && <input type="range" min={0} max={along} value={Math.min(value ?? 0, along)} aria-label={`${label}, ${unit}`} onChange={(e) => to(+e.target.value)} />}
    </div>
  );
}
/** How long the line to drag along is when nobody knows how long the episode is, in minutes. */
const AN_HOUR = 60;

/** What to tap or type to answer a question, or with `happened`, to say what did. What it says is in `put`, and `sendOf` (shared/questions.ts) says whether that's an answer. */
export function Answering({ q, put, onPut, happened = false }: { q: Question; put: Put; onPut: (put: Put) => void; happened?: boolean }) {
  const { person } = useApp();
  const kind = q.kind ?? null, label = happened ? "What happened" : "Your guess", left = stillToPick(kind, put, happened);
  if (kind === "own") return <textarea rows={2} maxLength={MOST_ASK} aria-label={label} placeholder="e.g. They all go home" value={(put as string | null) ?? ""} onChange={(e) => onPut(e.target.value)} />;
  const picks = put as number[] | null, never = happened && kind === "when" ? "It didn't happen" : noneText(kind);
  if (kind === "many") return <Counter label={label} value={picks?.[0] ?? null} most={MOST_COUNT} onPick={(n) => onPut(n === null ? null : [n])} />;
  if (kind === "when") {
    return (
      <div className="stack">
        <Counter label={label} value={picks?.[0] ?? null} most={MOST_MINUTES} onPick={(n) => onPut(n === null ? null : [n])} unit="minutes in" along={q.minutes ?? AN_HOUR} />
        <Picks label={label} choices={[]} most={1} picks={picks?.length ? null : picks} onPick={onPut} none={never} />
      </div>
    );
  }
  const most = takesOne({ kind, one: q.one }, happened) ? 1 : happened || kind === null ? q.choices.length : kind === "two" ? 2 : LIST_PICKS;
  return (
    <>
      <Picks label={label} choices={q.choices} most={most} picks={picks} onPick={onPut} none={kind === "list" && happened ? "None of these" : never} gone={q.weekly?.gone} who={q.who?.map(person)} />
      {left > 0 && <p role="status">Pick {left} more</p>}
    </>
  );
}
/** What to do about it, for over that. */
export const HowTo = ({ q, happened = false }: { q: Question; happened?: boolean }) => <span>{howTo(q.kind ?? null, q.one, happened)}</span>;

/** For a question about when something happens in what's on right now: a button for when it does, so nobody has to work out the minute later. */
export function JustHappened({ t, episode }: { t: Title; episode: number | null }) {
  const { s, act, busy } = useApp();
  return s.questions.filter((q) => q.title === t.id && q.kind === "when" && q.locks === (episode ?? 1) && !q.answered).map((q) => (
    <div key={q.id} className="note stack">
      <div className="tight">
        <span className="b">{q.words}</span>
        <span role="status">{q.marked === undefined ? "The others won't hear about it until they've seen it." : `You said ${minutesText(q.marked)}.`}</span>
      </div>
      <button className="btn" disabled={busy} onClick={() => void act(`/questions/${q.id}/mark`, q.marked === undefined ? {} : { off: true })}>{q.marked === undefined ? "It just happened" : "Undo"}</button>
    </div>
  ));
}

// ===== Asking one =====

/** What suits asking about something. Null until it's here, and without a connection it's what suits anything. */
export function useKinds(t: Title | undefined): KindsFor | null {
  const [got, setGot] = useState<KindsFor | null>(null), id = t?.id, called = t?.name ?? "";
  useEffect(() => {
    if (!id) return;
    let current = true;
    api<KindsFor>("GET", `/titles/${id}/kinds`).catch(() => ({ ...suits("", [], called), cast: [], minutes: null })).then((x) => current && setGot(x));
    return () => { current = false; };
  }, [id, called]);
  return got;
}

/** What to pick a kind from: the ones that suit what it's about, and then the rest. `lead` goes before both. */
export function KindList({ kinds, fits, kind: what, to, lead }: { kinds: AnswerKind[]; fits: AnswerKind[]; kind: Kind; to: (kind: AnswerKind) => string; lead?: ReactNode }) {
  const row = (k: AnswerKind) => <Prompt key={k} href={to(k)} left={<KindMark kind={k} />} head={KINDS[k].name} text={KINDS[k].eg[0]} />;
  const good = fits.filter((k) => kinds.includes(k)), rest = kinds.filter((k) => !good.includes(k));
  return (
    <>
      {lead}
      <section className="prompts" aria-label="Good for this one">
        <h2>Good for this {what === "show" || what === "movie" || what === "game" ? what : "one"}</h2>
        {good.map(row)}
      </section>
      {rest.length > 0 && (
        <section className="prompts" aria-label="The rest">
          <h2>The rest</h2>
          {rest.map(row)}
        </section>
      )}
    </>
  );
}
/** The question itself, with some to use as they are. The app counts nothing by itself over a whole season. */
export function WordsField({ kind, words, onWords, example, season = false }: { kind: AnswerKind | null; words: string; onWords: (words: string) => void; example?: string; season?: boolean }) {
  const eg = kind ? KINDS[kind].eg : [];
  return (
    <>
      <Field label="The question">{(x) => <input id={x} autoComplete="off" maxLength={MOST_ASK} placeholder={`e.g. ${example ?? eg[0]}`} value={words} onChange={(e) => onWords(e.target.value)} />}</Field>
      {eg.length > 0 && (
        <div className="field" role="group" aria-label="Questions to use">
          <span>Or use one of these</span>
          <div className="row fit">{eg.map((x) => <button key={x} type="button" className="btn small" aria-pressed={x === words.trim()} onClick={() => onWords(x)}>{x}</button>)}</div>
        </div>
      )}
      {!season && (words.trim() === MOST_THROWN || words.trim() === MOST_SAID) && <p>The app counts this one when you start an episode together.</p>}
      {kind === "when" && <p>While you watch together, anyone can tap “It just happened”, and that fills in the minute.</p>}
    </>
  );
}
/** What could happen, to pick a few from. */
export function ThingsField({ list, onList }: { list: string; onList: (list: string) => void }) {
  const n = linesOf(list).length;
  return (
    <>
      <Field label="Things that could happen" hint={`Put each one on its own line. Everyone picks ${LIST_PICKS}.`}>{(x) => <textarea id={x} rows={7} value={list} onChange={(e) => onList(e.target.value)} />}</Field>
      {n < FEWEST_LISTED && <p>Add at least {FEWEST_LISTED}.</p>}
      {n > MOST_CHOICES && <p>That's {n} things. The most there can be is {MOST_CHOICES}.</p>}
    </>
  );
}
/** Whether there are enough of them. */
export const enoughThings = (list: string) => { const n = linesOf(list).length; return n >= FEWEST_LISTED && n <= MOST_CHOICES; };
export const Wins = ({ kind }: { kind: AnswerKind }) => (
  <div className="tight">
    <span className="b">Who wins</span>
    <span>{KINDS[kind].wins}</span>
  </div>
);
