import { useState } from "react";
import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { Answering, HowTo } from "../kinds.tsx";
import { go } from "../route.tsx";
import { Back, Page, title } from "../ui.tsx";
import { TooLate, isLost } from "./Question.tsx";
import { prizeWords } from "../../../shared/kinds.ts";
import { type Put, closesText, isSaved, putFor, sendOf } from "../../../shared/questions.ts";
import { listText } from "../../../shared/rules.ts";
import { itemName, itemOn } from "../../../shared/weekly.ts";

/** `/week/:title/:episode`: that episode's weekly questions, answered together. */
export function Week({ id, episode }: { id: string; episode: number }) {
  const { s, act, busy, say, name } = useApp();
  const t = titleIn(s, id);
  // The one for the item goes first, as it does where they're set up.
  const open = s.questions.filter((q) => q.title === id && q.locks === episode && q.weekly && !q.locked && !q.answered).sort((a, b) => +b.weekly!.pass - +a.weekly!.pass);
  const [mine, setMine] = useState<Record<string, Put>>({});
  if (!t || !open.length) {
    return (
      <Page of={t}>
        <Back title={`Episode ${episode}`} />
        <main>
          {s.questions.some((q) => q.id in mine && isLost(q, mine[q.id])) && <TooLate />}
          <p>Guesses for this episode are locked.</p>
        </main>
      </Page>
    );
  }
  const has = (q: (typeof open)[number]) => (q.id in mine ? mine[q.id] : putFor(q, false));
  const changed = open.filter((q) => sendOf(q, has(q), false) && !isSaved(q, has(q), false));
  // One that's only started isn't left out without a word: it says how many more to pick, and nothing is saved before that.
  const partly = open.some((q) => has(q) !== null && has(q) !== "" && !sendOf(q, has(q), false));
  const passes = open.find((q) => q.weekly!.pass);
  const item = itemName(itemOn(t));
  const holders = s.people.filter((p) => p.left === itemOn(t));
  const save = async () => {
    for (const q of changed) if (!(await act(`/questions/${q.id}/guess`, sendOf(q, has(q), false)!))) return;
    say(changed.length === 1 ? "Your guess is saved." : "Your guesses are saved.");
    go("/");
  };
  return (
    <Page of={t}>
      <Back title={`Episode ${episode}`} />
      <main>
        <div className="lines">
          <span className="b">{title(t)}</span>
          <span>{closesText(t.kind, episode)}</span>
        </div>
        {passes && (
          <div className="note tight">
            <span className="b">{holders.length ? `${listText(holders.map((p) => name(p.id)))} ${holders.length > 1 || holders[0].id === s.me.id ? "have" : "has"} the ${item}` : `Nobody has the ${item} yet`}</span>
            <span>{prizeWords(passes.kind ?? null, true).win} on “{passes.words}” to take it</span>
          </div>
        )}
        {open.map((q) => (
          <section key={q.id} className="stack">
            <div className="lines">
              <h2>{q.words}</h2>
              <HowTo q={q} />
            </div>
            <Answering q={q} put={has(q)} onPut={(put) => setMine({ ...mine, [q.id]: put })} />
          </section>
        ))}
        <button className="btn main tall" disabled={busy || partly || !changed.length} onClick={() => void save()}>Save my guesses</button>
        <p>You can change them until they lock. Nobody sees yours until then.</p>
      </main>
    </Page>
  );
}
