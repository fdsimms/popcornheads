import { useState } from "react";
import { useApp } from "./app.tsx";
import { Box } from "./popcorn.tsx";
import { Choice } from "./ui.tsx";
import { WhereOnPick } from "./whereOn.tsx";
import type { Title } from "../../shared/types.ts";
import { copiesText, listText, missingText, playOptions } from "../../shared/rules.ts";

// Whether everyone can watch or play something: the services each household has, and who has a game.

/** Everyone, named as they should read in a sentence: "You", then the others. */
export function useNamed() {
  const { s, name } = useApp();
  return [...s.people].sort((a, b) => +(b.id === s.me.id) - +(a.id === s.me.id)).map((p) => ({ ...p, name: name(p.id) }));
}
/** "you", or "you and Dee" for the people who watch in the same room. */
export function useHome() {
  const { me } = useApp();
  return listText(useNamed().filter((p) => p.household === me.household).map((p) => (p.id === me.id ? "you" : p.name)));
}

/** "Cam and Dee don't have Apple TV". Nothing when everyone does, or when it can't be told. */
export function useMissing() {
  const { s } = useApp();
  const people = useNamed();
  return (t: Pick<Title, "kind" | "whereOn">) => (t.kind === "game" ? "" : missingText(t.whereOn, s.group.services, people));
}

/** Where it is, who can't get it there, and who has it. For inside a `lines` or `tight` block. */
export function Where({ t }: { t: Title }) {
  const people = useNamed();
  const missing = useMissing()(t);
  return (
    <>
      {t.whereOn && <span>On {t.whereOn}</span>}
      {missing && <span className="b">{missing}</span>}
      {t.kind === "game" && copiesText(t.copies, people).map((x) => <span key={x}>{x}</span>)}
    </>
  );
}

/** What my household plays on, and what I've already said, if that's something else. */
function useOptions(t: Title) {
  const { s, me } = useApp();
  const mine = t.copies[s.me.id], options = playOptions([s.group.playsOn[me.household] ?? null]);
  if (mine && !options.includes(mine)) options.push(mine);
  return { mine, options };
}
/** On a game's page: say whether you have it, and see who else does. */
export function Have({ t }: { t: Title }) {
  const { s, act, name } = useApp();
  const { mine, options } = useOptions(t);
  const others = s.people.filter((p) => p.id !== s.me.id);
  const said = (id: string) => (!(id in t.copies) ? "Hasn't said" : t.copies[id] === null ? "Doesn't have it" : t.copies[id] ? `On ${t.copies[id]}` : "Has it");
  return (
    <>
      <div className="note">
        <Choice label="Do you have it?" value={mine === undefined ? null : (mine ?? "no")} options={[...options.map((x): [string, string] => [x, x]), ["", "On something else"], ["no", "I don't have it"]]} onPick={(v) => void act(`/titles/${t.id}/copy`, { playOn: v === "no" ? null : v })} />
      </div>
      <ul className="having">{others.map((p) => <li key={p.id}><Box of={p} size="2.5rem" /><span className="b">{name(p.id)}</span><span>{said(p.id)}</span></li>)}</ul>
    </>
  );
}

/** Saying whether you have a game, from a list. `value` is "?" until you have. */
export function useCopy(t: Title) {
  const { act } = useApp();
  const { mine, options } = useOptions(t);
  const choices: [value: string, label: string][] = [...options.map((x): [string, string] => [x, `I have it on ${x}`]), ["", "I have it on something else"], ["no", "I don't have it"]];
  return { value: mine === undefined ? "?" : (mine ?? "no"), choices, pick: (v: string) => void act(`/titles/${t.id}/copy`, { playOn: v === "no" ? null : v }) };
}

/** For a game: say whether you have it. For anything else: change where it is, when somebody can't get it there. */
export function Fix({ t }: { t: Title }) {
  const { busy } = useApp();
  const missing = useMissing()(t);
  const { value, choices, pick } = useCopy(t);
  const [open, setOpen] = useState(false);
  if (t.kind === "game") {
    return (
      <select className="small" value={value} disabled={busy} aria-label={`Do you have ${t.name}?`} onChange={(e) => pick(e.target.value)}>
        {value === "?" && <option value="?" disabled>Do you have it?</option>}
        {choices.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select>
    );
  }
  if (open) return <div className="note"><WhereForm t={t} close={() => setOpen(false)} /></div>;
  return missing ? <button className="link" onClick={() => setOpen(true)} aria-label={`Change where ${t.name} is`}>Change where it is</button> : null;
}
/** Where a show, a movie or anything else is, put right. */
export function WhereForm({ t, close }: { t: Title; close: () => void }) {
  const { act, busy } = useApp();
  const [on, setOn] = useState(t.whereOn);
  return (
    <form className="stack" onSubmit={async (e) => (e.preventDefault(), (await act(`/titles/${t.id}/edit`, { whereOn: on })) && close())}>
      {t.kind === "other" ? (
        <label className="field">
          <span className="b">Where is it?</span>
          <input value={on} onChange={(e) => setOn(e.target.value)} placeholder="e.g. On our video call" maxLength={40} />
        </label>
      ) : <WhereOnPick value={on} onChange={setOn} />}
      <div className="row">
        <button className="btn main" disabled={busy}>Save</button>
        <button type="button" className="btn" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}
