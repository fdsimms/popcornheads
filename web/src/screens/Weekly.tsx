import { useState } from "react";
import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { Box } from "../popcorn.tsx";
import { go } from "../route.tsx";
import { Back, Choice, Field, Page, title } from "../ui.tsx";
import { showFor } from "../../../shared/outfit.ts";
import { MOST_ASK, linesOf } from "../../../shared/questions.ts";
import { HOME, MOST_OWN, MOST_PEOPLE, PROPOSE, itemName, itemOn } from "../../../shared/weekly.ts";

/** `/weekly/:title`: sets up the questions that ask themselves before every episode. */
export function Weekly({ id, back }: { id: string; back: string }) {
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
        <Back title="Episode questions" to={back} />
        <main><p>You can only set these up for a show while it's on.</p></main>
      </Page>
    );
  }
  const names = linesOf(people), asked = own.filter((o) => o.words.trim());
  const needs = home || asked.some((o) => !o.yesno), worded = !home || !!ask.trim(), any = home || propose || asked.length > 0;
  const ready = worded && (!needs || (names.length >= 2 && names.length <= MOST_PEOPLE));
  const running = !!was && (was.home || was.propose || was.own.length > 0);
  const show = showFor(t), item = itemOn(t), called = itemName(item);
  // Only a dating show has proposals. One that's already asking keeps the switch, so it can be turned off.
  const proposals = show === "love-is-blind" || !!was?.propose;
  const save = async (body: object) => { if (await act(`/titles/${id}/weekly`, body)) go(back); };
  const flip = (on: boolean, set: (on: boolean) => void, head: string, text: string) => (
    <button type="button" role="switch" aria-checked={on} className="flip" onClick={() => set(!on)}>
      <span className="tight"><span className="b">{head}</span><span>{text}</span></span>
      <i />
    </button>
  );
  return (
    <Page of={t}>
      <Back title="Episode questions" to={back} label="Cancel" />
      <main>
        <span className="b">{title(t)}</span>
        <p>Everyone guesses the answers before each new episode. You only have to set this up once.</p>
        <Box of={{ ...s.people.find((p) => p.id === s.me.id)!, left: item, spent: undefined }} size="8rem" clear label={`You holding the ${called}`} style={{ alignSelf: "center" }} />
        {flip(home, setHome, `Win the ${called}`, `${item === "scroll" ? "Get this question right and you can vote someone off the island with it, until the next night starts" : `Bragging rights. Get this question right and everyone sees you holding ${item === "outlast" ? "a ferro rod, a fire starter you can tap to throw sparks" : `the ${called}`}`}. It's yours until someone else gets it right`)}
        {home && (
          <div className="stack">
            <Field label="The question">{(x) => <input id={x} autoComplete="off" maxLength={MOST_ASK} placeholder={`e.g. ${HOME}`} value={ask} onChange={(e) => setAsk(e.target.value)} />}</Field>
            {running && was.home && ask.trim() !== was.ask && <p>Changing the question clears the guesses that haven't locked.</p>}
            {flip(leaves, setLeaves, "Remove people who leave", "Once someone is the answer, their name isn't a choice anymore")}
          </div>
        )}
        {proposals && flip(propose, setPropose, PROPOSE, "A yes or no question")}
        {own.map((o, i) => (
          <div key={i} className="stack">
            <Field label="Your question">{(x) => <input id={x} autoComplete="off" maxLength={MOST_ASK} placeholder="e.g. Is there a fight?" value={o.words} onChange={(e) => setOwn(own.map((y, n) => (n === i ? { ...y, words: e.target.value } : y)))} />}</Field>
            <Choice label="How to answer" value={o.yesno ? "yesno" : "who"} options={[["yesno", "Yes or no"], ["who", "Pick a name"]]} onPick={(v) => setOwn(own.map((y, n) => (n === i ? { ...y, yesno: v === "yesno" } : y)))} />
            <button type="button" className="link" onClick={() => setOwn(own.filter((_, n) => n !== i))}>Remove this question</button>
          </div>
        ))}
        {own.length < MOST_OWN && <button type="button" className="link" onClick={() => setOwn([...own, { words: "", yesno: true }])}>Add your own question</button>}
        {needs && (
          <Field label="Who's on the show?" hint="Put each name on its own line. These are the names people pick from.">{(x) => <textarea id={x} rows={6} value={people} onChange={(e) => setPeople(e.target.value)} />}</Field>
        )}
        {needs && names.length > MOST_PEOPLE && <p>That's {names.length} names. The most there can be is {MOST_PEOPLE}.</p>}
        {needs && names.length < 2 && <p>Add at least 2 names to {running ? "save" : "start"}.</p>}
        <button className="btn main tall" disabled={busy || !any || !ready} onClick={() => void save({ people: names, home, ask: ask.trim() || undefined, leaves, propose, own: asked })}>{running ? "Save changes" : "Start episode questions"}</button>
        {running && <button type="button" className="btn" disabled={busy} onClick={() => void save({ people: names, home: false, propose: false, own: [] })}>Stop episode questions</button>}
      </main>
    </Page>
  );
}
