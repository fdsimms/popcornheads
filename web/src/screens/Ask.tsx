import { useState } from "react";
import { useApp } from "../app.tsx";
import { PrizeLine, canAsk, nextLock, questionPath, titleIn } from "../asking.tsx";
import { go } from "../route.tsx";
import { Back, Choice, Field, Page, Stepper, title } from "../ui.tsx";
import { FEWEST_CHOICES, MOST_ASK, MOST_CHOICES, lastLock, linesOf } from "../../../shared/questions.ts";

/** `/ask/:title`: asks everyone something about what's on. With `prize`, it starts as the one for its prize, with `season` as one about
 * the whole season, and otherwise as one about the next episode. */
export function Ask({ id, prize: forPrize, season: forSeason, back }: { id: string; prize: boolean; season: boolean; back: string }) {
  const { s, act, busy, name } = useApp();
  const t = titleIn(s, id);
  const first = t ? nextLock(s, t) : 1, last = t && lastLock(t);
  const taken = s.questions.find((q) => q.title === id && q.prize);
  const [words, setWords] = useState("");
  const [answers, setAnswers] = useState("");
  const [one, setOne] = useState(true);
  const [prize, setPrize] = useState(forPrize && !taken);
  const [whole, setWhole] = useState(forSeason);
  const [picked, setPicked] = useState<number | null>(null);
  if (!t || !canAsk(s, t)) {
    return (
      <Page of={t}>
        <Back title="Ask a question" to={back} />
        <main><p>You can only ask about something while it's on, and before the last of it has started.</p></main>
      </Page>
    );
  }
  // The next one for a small question, and the last for the prize, when it's known how many there are.
  const locks = Math.max(first, picked ?? (prize && last ? last : first)), choices = linesOf(answers);
  // The one for a show's prize is about the whole season.
  const show = t.kind === "show", season = show && (prize || whole);
  const save = async () => {
    const next = await act(`/titles/${id}/ask`, { words, choices, one, locks, prize, season });
    const mine = next?.questions.filter((q) => q.title === id && q.by === s.me.id).at(-1);
    if (mine) go(questionPath(mine, back), true);
  };
  return (
    <Page of={t}>
      <Back title="Ask a question" to={back} label="Cancel" />
      <main>
        <span className="b">{title(t)}</span>
        <Field label="Question">{(x) => <input id={x} autoComplete="off" maxLength={MOST_ASK} placeholder={prize || season ? "e.g. Who wins?" : "e.g. Who has the first fight?"} value={words} onChange={(e) => setWords(e.target.value)} />}</Field>
        {show && <Choice label="When will everyone know?" value={season ? "season" : "episode"} options={[["episode", "After one episode"], ["season", "At the end of the season"]]} onPick={(v) => { setWhole(v === "season"); if (v === "episode") setPrize(false); }} />}
        <Field label="Answers to pick from" hint="One on each line">{(x) => <textarea id={x} rows={5} value={answers} onChange={(e) => setAnswers(e.target.value)} />}</Field>
        <Choice label="People can pick" value={one ? "one" : "any"} options={[["one", "Only one"], ["any", "Any number"]]} onPick={(v) => setOne(v === "one")} />
        <p>Everyone can also pick "None of these".</p>
        {t.kind === "show" || t.kind === "game" ? <Stepper label={`Guesses lock before ${t.kind === "show" ? "episode" : "night"}`} value={locks} min={first} max={last ?? 999} onChange={setPicked} /> : <p>Guesses lock when it starts.</p>}
        {taken ? <p>{name(taken.by)} already asked the question for its prize, so this one is just for fun.</p> : (
          <div className="stack">
            <button type="button" role="switch" aria-checked={prize} className="flip" onClick={() => setPrize(!prize)}>
              <span className="tight"><span className="b">This is the one for the prize</span><span>One question for each {t.kind === "show" ? "season" : t.kind === "game" ? "game" : t.kind === "movie" ? "movie" : "night"}</span></span>
              <i />
            </button>
            {prize && <PrizeLine t={t} head={one ? "Whoever guesses right wins this" : "Whoever gets the most right wins this"} text={one ? "If nobody does, everyone votes on who gets it" : "If it's a tie, everyone votes on who gets it"} />}
          </div>
        )}
        <button className="btn main tall" disabled={busy || !words.trim() || choices.length < FEWEST_CHOICES || choices.length > MOST_CHOICES} onClick={() => void save()}>Ask everyone</button>
        {choices.length > MOST_CHOICES && <p>That's {choices.length} answers. The most there can be is {MOST_CHOICES}.</p>}
        <p>Anyone who hasn't seen as far as you won't see it until they have.</p>
      </main>
    </Page>
  );
}
