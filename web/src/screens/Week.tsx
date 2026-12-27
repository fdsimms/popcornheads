import { useState } from "react";
import { useApp } from "../app.tsx";
import { Picks, noneOf, titleIn } from "../asking.tsx";
import { go } from "../route.tsx";
import { Back, Page, title } from "../ui.tsx";
import { showFor } from "../../../shared/outfit.ts";
import { isRight, locksText } from "../../../shared/questions.ts";
import { listText } from "../../../shared/rules.ts";
import { itemFor, itemName } from "../../../shared/weekly.ts";

/** `/week/:title/:episode`: that episode's weekly questions, answered together. */
export function Week({ id, episode }: { id: string; episode: number }) {
  const { s, act, busy, say, name } = useApp();
  const t = titleIn(s, id);
  const open = s.questions.filter((q) => q.title === id && q.locks === episode && q.weekly && !q.locked && !q.answered);
  const [mine, setMine] = useState<Record<string, number[]>>({});
  if (!t || !open.length) {
    return (
      <Page of={t}>
        <Back title={`Episode ${episode}`} />
        <main><p>Guesses for this episode are locked.</p></main>
      </Page>
    );
  }
  const picksFor = (q: (typeof open)[number]) => mine[q.id] ?? q.mine;
  const changed = open.filter((q) => { const picks = picksFor(q); return picks && !(q.mine && isRight(picks, q.mine)); });
  const item = itemName(itemFor(showFor(t)));
  const holders = s.people.filter((p) => p.left === itemFor(showFor(t)));
  const save = async () => {
    for (const q of changed) if (!(await act(`/questions/${q.id}/guess`, { picks: picksFor(q) }))) return;
    say(changed.length === 1 ? "Your guess is saved." : "Your guesses are saved.");
    go("/");
  };
  return (
    <Page of={t}>
      <Back title={`Episode ${episode}`} />
      <main>
        <div className="lines">
          <span className="b">{title(t)}</span>
          <span>Locks {locksText(t.kind, episode)}</span>
        </div>
        {open.some((q) => q.weekly!.pass) && (
          <div className="note tight">
            <span className="b">{holders.length ? `${listText(holders.map((p) => name(p.id)))} ${holders.length > 1 || holders[0].id === s.me.id ? "have" : "has"} the ${item}` : `Nobody has the ${item} yet`}</span>
            <span>Get “{open.find((q) => q.weekly!.pass)!.words}” right to take it</span>
          </div>
        )}
        {open.map((q) => (
          <section key={q.id} className="stack">
            <div className="lines">
              <h2>{q.words}</h2>
              <span>{q.one ? "Pick one" : "Pick everyone you think it will be"}</span>
            </div>
            <Picks label={q.words} choices={q.choices} one={q.one} picks={picksFor(q)} onPick={(picks) => setMine({ ...mine, [q.id]: picks })} none={noneOf(q)} gone={q.weekly!.gone} />
          </section>
        ))}
        <button className="btn main tall" disabled={busy || !changed.length} onClick={() => void save()}>Save my guesses</button>
        <p>You can change them until they lock. Nobody sees yours until then.</p>
      </main>
    </Page>
  );
}
