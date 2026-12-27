import { useState } from "react";
import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { go } from "../route.tsx";
import { Back, Choice, Field, Page, title } from "../ui.tsx";
import { showFor } from "../../../shared/outfit.ts";
import { MOST_ASK, linesOf } from "../../../shared/questions.ts";
import { HOME, MOST_OWN, MOST_PEOPLE, PROPOSE, itemFor, itemName } from "../../../shared/weekly.ts";

/** `/weekly/:title`: sets up the questions that ask themselves before every episode. */
export function Weekly({ id }: { id: string }) {
  const { s, act, busy } = useApp();
  const t = titleIn(s, id), was = t?.weekly;
  const [people, setPeople] = useState(was?.people.join("\n") ?? "");
  const [home, setHome] = useState(was?.home ?? true);
  const [ask, setAsk] = useState(was?.ask ?? HOME);
  const [leaves, setLeaves] = useState(was?.leaves ?? true);
  const [propose, setPropose] = useState(was?.propose ?? false);
  const [own, setOwn] = useState(was?.own ?? []);
  if (!t || t.kind !== "show") {
    return (
      <Page>
        <Back title="Weekly questions" />
        <main><p>You can only set these up for a show while it's on.</p></main>
      </Page>
    );
  }
  const names = linesOf(people), asked = own.filter((o) => o.words.trim());
  const needs = home || asked.some((o) => !o.yesno), worded = !home || !!ask.trim(), any = home || propose || asked.length > 0;
  const ready = worded && (!needs || (names.length >= 2 && names.length <= MOST_PEOPLE));
  const running = !!was && (was.home || was.propose || was.own.length > 0);
  const save = async (body: object) => { if (await act(`/titles/${id}/weekly`, body)) go("/"); };
  const flip = (on: boolean, set: (on: boolean) => void, head: string, text: string) => (
    <button type="button" role="switch" aria-checked={on} className="flip" onClick={() => set(!on)}>
      <span className="tight"><span className="b">{head}</span><span>{text}</span></span>
      <i />
    </button>
  );
  return (
    <Page of={t}>
      <Back title="Weekly questions" label="Cancel" />
      <main>
        <span className="b">{title(t)}</span>
        <Field label="Who's on it" hint="One on each line">{(x) => <textarea id={x} rows={6} value={people} onChange={(e) => setPeople(e.target.value)} />}</Field>
        {names.length > MOST_PEOPLE && <p>That's {names.length} people. The most there can be is {MOST_PEOPLE}.</p>}
        <span className="b">Ask before every episode</span>
        {flip(home, setHome, `Pass the ${itemName(itemFor(showFor(t)))} around`, "Whoever gets its question right takes it")}
        {home && (
          <div className="stack">
            <Field label="Its question" hint="Pick from who's on it">{(x) => <input id={x} autoComplete="off" maxLength={MOST_ASK} placeholder={`e.g. ${HOME}`} value={ask} onChange={(e) => setAsk(e.target.value)} />}</Field>
            {running && was.home && ask.trim() !== was.ask && <p>Changing the question clears the guesses that haven't locked.</p>}
            {flip(leaves, setLeaves, "The answer is off the show", "They aren't offered again")}
          </div>
        )}
        {flip(propose, setPropose, PROPOSE, "Just for fun")}
        {own.map((o, i) => (
          <div key={i} className="stack">
            <Field label="Your question">{(x) => <input id={x} autoComplete="off" maxLength={MOST_ASK} placeholder="e.g. Is there a fight?" value={o.words} onChange={(e) => setOwn(own.map((y, n) => (n === i ? { ...y, words: e.target.value } : y)))} />}</Field>
            <Choice label="Answers" value={o.yesno ? "yesno" : "who"} options={[["yesno", "Yes or no"], ["who", "Who's on it"]]} onPick={(v) => setOwn(own.map((y, n) => (n === i ? { ...y, yesno: v === "yesno" } : y)))} />
            <button type="button" className="link" onClick={() => setOwn(own.filter((_, n) => n !== i))}>Remove this question</button>
          </div>
        ))}
        {own.length < MOST_OWN && <button type="button" className="link" onClick={() => setOwn([...own, { words: "", yesno: true }])}>Add your own weekly question</button>}
        <button className="btn main tall" disabled={busy || !any || !ready} onClick={() => void save({ people: names, home, ask: ask.trim() || undefined, leaves, propose, own: asked })}>{running ? "Save changes" : "Start weekly questions"}</button>
        {running && <button type="button" className="btn" disabled={busy} onClick={() => void save({ people: names, home: false, propose: false, own: [] })}>Stop weekly questions</button>}
      </main>
    </Page>
  );
}
