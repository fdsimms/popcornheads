import { useApp } from "./app.tsx";
import { Alone } from "./art.tsx";
import { grayOf } from "./draw.ts";
import { HANDS } from "./parts.ts";
import { Box } from "./popcorn.tsx";
import { ICONS, Icon } from "./ui.tsx";
import { Mark, Prompt } from "./prompt.tsx";
import { type Outfit, type Part, type Thing, prizeOf, showFor } from "../../shared/outfit.ts";
import { answerText, closesText, dueOn, lastLock, noneText, offBy, pickedText, startsText, toldOf } from "../../shared/questions.ts";
import { daysBetween, listText, onList } from "../../shared/rules.ts";
import { itemFor, itemName, itemOn } from "../../shared/weekly.ts";
import type { Person, Question, State, Title } from "../../shared/types.ts";

// Questions about what's on, and what the closest guess wins (shared/questions.ts): the pieces the screens for them share, and where the rest of the
// app sends someone to them. The screens are screens/Question.tsx and screens/Ask.tsx.

/** What a question is about, wherever it is now. */
export const titleIn = (s: State, id: string): Title | undefined => [s.now, ...s.coming.map((n) => n.instead), ...s.history.map((p) => p.title), ...s.shelf, ...s.aside].find((t) => t?.id === id) ?? undefined;
/** Whether there can be a question about it now: it's on, or a coming night is for it. */
const isOn = (s: State, t: Title) => [...onList(s), ...s.coming.map((n) => n.instead)].some((x) => x?.id === t.id);
/** The first thing guesses can lock before: what comes after the last thing they've started. */
export function nextLock(s: State, t: Title): number {
  const on = s.together?.title.id === t.id && (s.together.startsAt !== null || s.together.position > 0);
  return Math.max(t.watched, on ? (s.together!.episode ?? 1) : 0) + 1;
}
/** Whether there's anything left of it to guess about. */
export const canAsk = (s: State, t: Title) => !s.visit && isOn(s, t) && nextLock(s, t) <= (lastLock(t) ?? Infinity);
export const askPath = (t: Title, more: Record<string, string> = {}, kind = "") => `/ask/${t.id}${kind && `/${kind}`}?${new URLSearchParams(more)}`;
export const questionPath = (q: Pick<Question, "id">, back?: string) => `/question/${q.id}${back ? `?${new URLSearchParams({ back })}` : ""}`;
/** The prize for what it's about, once it has been drawn. */
export const prizeFor = (t: Pick<Title, "kind" | "name">) => prizeOf(showFor(t));
/** The prizes you've won for a part, which go with everything else there is to pick from. */
export const wonBy = (s: State, part: Part) => s.prizes.flatMap((z) => { const prize = z.person === s.me.id && prizeOf(showFor(z)); return prize && prize.part === part ? [prize.id] : []; });
/** "gold flare gun", for the middle of a sentence. */
export const called = ({ name }: Thing) => name[0].toLowerCase() + name.slice(1);

/** A prize by itself, as big as fits. All of them are something to hold (shared/outfit.ts). In gray when it hasn't been won. */
export function PrizeAlone({ prize, gray }: { prize: Thing; gray?: boolean }) {
  const svg = HANDS[prize.id as Outfit["hand"]].draw("butter", "in");
  return <Alone svg={gray ? grayOf(svg) : svg} className="alone" />;
}
/** The prize, and what to know about it. */
export function PrizeLine({ t, head, text }: { t: Title; head: string; text?: string }) {
  const prize = prizeFor(t);
  return (
    <div className="prize">
      {prize ? <PrizeAlone prize={prize} /> : <Mark d={ICONS.star} />}
      <span className="tight">
        <span className="b">{head}</span>
        {text && <span>{text}</span>}
        {!prize && <span>Its prize isn't ready yet. Win it now, and you'll have it once it is.</span>}
      </span>
    </div>
  );
}

/** What I guessed, in words. */
export const guessText = (q: Question) => (q.kind === "own" ? [q.wrote!.mine!] : pickedText(q.kind ?? null, q.choices, q.mine!, false));
/** What happened, in words, once that's known. */
export const happenedText = (q: Question) => (q.kind === "own" ? [q.wrote!.happened!] : pickedText(q.kind ?? null, q.choices, q.answer!, true));
/** A few boxes in a row, beside words that say how many. */
export const Boxes = ({ of }: { of: Person[] }) => <span className="boxes">{of.map((p) => <Box key={p.id} of={p} size="1.9rem" label={p.name} />)}</span>;
/** What each answer got, with the ones that happened marked once that's known. Of a lot of names, or of numbers, it's only the ones somebody said and what it was. */
export function Tally({ q }: { q: Question }) {
  const { s, name } = useApp();
  const { of, choices } = toldOf(q), { kind, happened } = of, known = q.answer !== null, guesses = new Map(of.guesses);
  const all = s.people.filter((p) => guesses.has(p.id)), who = (n: number) => all.filter((p) => guesses.get(p.id)!.includes(n));
  const few = kind === "many" || kind === "when" || kind === "own" || kind === "us" || kind === "leaves" || kind === "person" || kind === "two";
  // What happened first, when what people said was in their own words.
  const said = few ? [...new Set([...(kind === "own" ? happened : []), ...of.guesses.flatMap(([, g]) => g), ...happened])] : choices.map((_, n) => n).filter((n) => !q.weekly?.gone.includes(n) || who(n).length > 0);
  if (few && kind !== "own") said.sort((a, b) => a - b);
  // Whether it happened is what a list is about. The rest are right or wrong, and a number can be close.
  const mark = (n: number, right: boolean): string | null => {
    if (kind === null || kind === "list") return right ? "Happened" : "Didn't happen";
    if (kind === "own") return right ? "What happened" : null;
    const off = kind === "many" || kind === "when" ? offBy(of, n < 0 ? [] : [n]) : 0;
    return right ? "Right" : off && off < Infinity ? `${off} off` : "Wrong";
  };
  const row = (n: number, text: string, people: Person[], right: boolean) => {
    const says = known && mark(n, right);
    return (
      <li key={n}>
        <span className="tight">
          <span className="b">{text}</span>
          {says && <span className="hit">{right && <Icon d={ICONS.check} size={18} />}{says}</span>}
          <span>{!people.length ? (few ? "Nobody said this" : "Nobody picked this") : few ? listText(people.map((p) => name(p.id))) : people.length === s.people.length ? "Everyone picked this" : `${people.length} of ${all.length} picked this`}</span>
        </span>
        <Boxes of={people} />
      </li>
    );
  };
  const nothing = all.filter((p) => !guesses.get(p.id)!.length), none = noneText(kind, known) ?? (kind === "list" ? "None of these" : null);
  return (
    <ul className="tally">
      {said.map((n) => row(n, answerText(kind, choices, n), who(n), happened.includes(n)))}
      {none !== null && (nothing.length > 0 || (known && !happened.length)) && row(-1, none, nothing, known && !happened.length)}
    </ul>
  );
}

/** What there is to see or do about one that has its answer. Guesses in people's own words are voted on, so what happened is all there is to see at first. */
export function seeText(q: Question, what: "look" | "vote" | "won", item: string): string {
  if (what === "vote") return q.prize ? "Vote on who gets the prize" : "Vote on whose guess was the closest";
  if (what === "look" && (q.kind === "own" || (!q.prize && !q.weekly?.pass && !q.mine))) return "See what happened";
  if (q.weekly?.pass) return `See who has the ${item}`;
  if (what === "won") return q.prize ? "See who won the prize" : "See whose guess was the closest";
  return !q.prize ? "See if you were right" : q.mine ? "See if you won" : "See who won";
}

/** What's waiting for you about questions. Now has the one for the prize of what's on at the top (`lead`), and the `rest` with everything else. The finale's page has only what's about that. */
export function QuestionPrompts({ of, only }: { of?: Title; only?: "lead" | "rest" }) {
  const { s } = useApp();
  const over = (id: string) => { const past = s.history.find((p) => p.title.id === id); return past ? (past.finishedOn ? daysBetween(past.finishedOn, s.today) : Infinity) : null; };
  const about = s.questions.filter((q) => (!of || q.title === of.id) && (!only || (q.prize && q.title === s.now?.id) === (only === "lead"))), due = (what: ReturnType<typeof dueOn>) => about.filter((q) => dueOn(q, s.me.id, titleIn(s, q.title)?.watched ?? 0, over(q.title)) === what);
  const small = due("guess").filter((q) => !q.prize && !q.weekly);
  // Each episode's weekly ones are answered together.
  const weeks = [...new Set(due("guess").filter((q) => q.weekly).map((q) => `${q.title}/${q.locks}`))];
  const back = of && `/finale/${of.id}`;
  const left = (q: Question) => {
    const t = titleIn(s, q.title), prize = q.prize && t && prizeFor(t);
    return prize ? <span className="mark"><PrizeAlone prize={prize} /></span> : <Mark d={q.prize ? ICONS.star : ICONS.ask} />;
  };
  const kind = (q: Question) => titleIn(s, q.title)?.kind ?? "show";
  const item = (title: string) => { const t = titleIn(s, title); return itemName(t ? itemOn(t) : itemFor(null)); };
  return (
    <>
      {due("look").map((q) => <Prompt key={q.id} href={questionPath(q, back)} left={left(q)} head={seeText(q, "look", item(q.title))} text={q.weekly ? [`Episode ${q.locks}`, q.words] : q.words} />)}
      {weeks.map((key) => {
        const [title, locks] = key.split("/"), n = due("guess").filter((q) => q.weekly && `${q.title}/${q.locks}` === key).length;
        return <Prompt key={key} href={`/week/${key}`} left={<Mark d={ICONS.ask} />} head={`Episode ${locks}: ${n === 1 ? "1 question" : `${n} questions`}`} text={closesText("show", +locks)} />;
      })}
      {due("vote").map((q) => <Prompt key={q.id} href={questionPath(q, back)} left={left(q)} head={seeText(q, "vote", item(q.title))} text={q.words} />)}
      {due("won").map((q) => <Prompt key={q.id} href={questionPath(q, back)} left={left(q)} head={seeText(q, "won", item(q.title))} text={q.words} />)}
      {due("guess").filter((q) => q.prize).map((q) => <Prompt key={q.id} href={questionPath(q, back)} left={left(q)} head={q.words} text={["Closest guess wins a prize", `Guess before ${startsText(kind(q), q.locks)}`]} />)}
      {[...new Set(small.map((q) => q.title))].map((title) => {
        const [q, ...more] = small.filter((x) => x.title === title).sort((a, b) => a.locks - b.locks), starts = startsText(kind(q), q.locks);
        if (!more.length) return <Prompt key={title} href={questionPath(q, back)} left={left(q)} head={q.words} text={closesText(kind(q), q.locks)} />;
        return <Prompt key={title} href={`/questions/${title}`} left={left(q)} head={`${more.length + 1} questions to guess on`} text={`The first one closes when ${starts}`} />;
      })}
      {due("answer").map((q) => <Prompt key={q.id} href={questionPath(q, back)} left={left(q)} head="Say what happened" text={q.weekly ? [`Episode ${q.locks}`, q.words] : q.words} />)}
      {only !== "lead" && s.later.filter((x) => !of || x.title === of.id).map((x) => <Prompt key={x.title} href={`/questions/${x.title}`} left={<Mark d={ICONS.ask} />} head="There's a question for you" text={x.episode ? `For when you've seen episode ${x.episode}` : "For when you've finished"} />)}
    </>
  );
}

/** What to say when it isn't said what it is. */
export const waitingFor = (t: Title, episode: number) => `There's something from ${t.name} that could give away what you haven't seen. It's for when you've seen episode ${episode}.`;
/** For someone who hasn't seen as far as this goes, as far as the app knows. */
export function CaughtUp({ t, to, text }: { t: Title; to: number; text: string }) {
  const { act, busy } = useApp();
  return (
    <div className="note stack">
      <p>{text}</p>
      <button className="btn" disabled={busy} onClick={() => void act(`/titles/${t.id}/caught-up`, { episode: to })}>{t.kind === "show" ? `I've seen ${to > 1 ? "up to " : ""}episode ${to}` : "I've seen this"}</button>
    </div>
  );
}
