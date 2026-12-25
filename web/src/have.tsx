import { useState } from "react";
import { useApp } from "./app.tsx";
import type { Title } from "../../shared/types.ts";
import { PLAY_ON, copiesText, missingText } from "../../shared/rules.ts";

// Whether everyone can watch or play something: the services each household has, and who has a game.

/** "Boston doesn't have Apple TV". Nothing when everyone does, or when it can't be told. */
export function useMissing() {
  const { s } = useApp();
  return (t: Pick<Title, "kind" | "whereOn">) => (t.kind === "game" ? "" : missingText(t.whereOn, s.group.services, s.group.households));
}

/** Where it is, who can't get it there, and who has it. For inside a `lines` or `tight` block. */
export function Where({ t }: { t: Title }) {
  const { s, name } = useApp();
  const missing = useMissing()(t);
  return (
    <>
      {t.whereOn && <span>On {t.whereOn}</span>}
      {missing && <span className="b">{missing}</span>}
      {t.kind === "game" && copiesText(t.copies, s.people.map((p) => ({ id: p.id, name: name(p.id) }))).map((x) => <span key={x}>{x}</span>)}
    </>
  );
}

/** For a game: say whether you have it. For anything else: change where it is, which `always` offers even when everyone can get it there. */
export function Fix({ t, always }: { t: Title; always?: boolean }) {
  const { s, act, busy } = useApp();
  const missing = useMissing()(t);
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(t.whereOn);
  const mine = t.copies[s.me.id];
  if (t.kind === "game") {
    return (
      <select className="small" value={mine === undefined ? "?" : (mine ?? "no")} disabled={busy} aria-label={`Do you have ${t.name}?`} onChange={(e) => void act(`/titles/${t.id}/copy`, { playOn: e.target.value === "no" ? null : e.target.value })}>
        {mine === undefined && <option value="?" disabled>Do you have it?</option>}
        {PLAY_ON.map((x) => <option key={x} value={x}>I have it on {x}</option>)}
        <option value="">I have it on something else</option>
        <option value="no">I don't have it</option>
      </select>
    );
  }
  if (!missing && !open && !always) return null;
  if (!open) return <button className="link" onClick={() => (setOn(t.whereOn), setOpen(true))} aria-label={t.whereOn ? `Change where ${t.name} is` : `Say where ${t.name} is`}>{t.whereOn ? "Change where it is" : "Say where it is"}</button>;
  return (
    <form className="note stack" onSubmit={async (e) => (e.preventDefault(), (await act(`/titles/${t.id}/edit`, { whereOn: on })) && setOpen(false))}>
      <label className="field">
        <span className="b">Where is it?</span>
        <input value={on} onChange={(e) => setOn(e.target.value)} placeholder="e.g. Hulu" maxLength={40} />
      </label>
      <div className="row">
        <button className="btn main" disabled={busy}>Save</button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
