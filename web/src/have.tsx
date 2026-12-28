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

/** For a game: say whether you have it. For anything else: change where it is, which `always` offers even when everyone can get it there. */
export function Fix({ t, always }: { t: Title; always?: boolean }) {
  const { act, busy } = useApp();
  const missing = useMissing()(t);
  const { mine, options } = useOptions(t);
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(t.whereOn);
  if (t.kind === "game") {
    return (
      <select className="small" value={mine === undefined ? "?" : (mine ?? "no")} disabled={busy} aria-label={`Do you have ${t.name}?`} onChange={(e) => void act(`/titles/${t.id}/copy`, { playOn: e.target.value === "no" ? null : e.target.value })}>
        {mine === undefined && <option value="?" disabled>Do you have it?</option>}
        {options.map((x) => <option key={x} value={x}>I have it on {x}</option>)}
        <option value="">I have it on something else</option>
        <option value="no">I don't have it</option>
      </select>
    );
  }
  if (!missing && !open && !always) return null;
  if (!open) return <button className="link" onClick={() => (setOn(t.whereOn), setOpen(true))} aria-label={t.whereOn ? `Change where ${t.name} is` : `Say where ${t.name} is`}>{t.whereOn ? "Change where it is" : "Say where it is"}</button>;
  return (
    <form className="note stack" onSubmit={async (e) => (e.preventDefault(), (await act(`/titles/${t.id}/edit`, { whereOn: on })) && setOpen(false))}>
      {t.kind === "other" ? (
        <label className="field">
          <span className="b">Where is it?</span>
          <input value={on} onChange={(e) => setOn(e.target.value)} placeholder="e.g. On our video call" maxLength={40} />
        </label>
      ) : <WhereOnPick value={on} onChange={setOn} />}
      <div className="row">
        <button className="btn main" disabled={busy}>Save</button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
