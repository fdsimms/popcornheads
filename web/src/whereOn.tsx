import { useState } from "react";
import { useApp } from "./app.tsx";
import { Field } from "./ui.tsx";
import { whereChoices } from "../../shared/rules.ts";

const ELSE = "?else";

/** Where a show or movie is, picked from the streaming services, with a box for anywhere else. */
export function WhereOnPick({ value, onChange }: { value: string; onChange: (whereOn: string) => void }) {
  const { s } = useApp();
  const [typing, setTyping] = useState(false);
  // What it was on to begin with stays in the list after something else is picked, so it can be picked again.
  const [first] = useState(value);
  const { had, others, own } = whereChoices(first, s.group.services);
  const { picked } = whereChoices(value, s.group.services);
  const options = (list: string[]) => list.map((x) => <option key={x} value={x}>{x}</option>);
  return (
    <Field label="Where to watch" optional>
      {(id) => (
        <>
          <select id={id} value={typing ? ELSE : picked} onChange={(e) => (setTyping(e.target.value === ELSE), onChange(e.target.value === ELSE ? "" : e.target.value))}>
            <option value="">Not sure</option>
            {own && <option value={own}>{own}</option>}
            {had.length ? (
              <>
                <optgroup label="Someone here has">{options(had)}</optgroup>
                {others.length > 0 && <optgroup label="Others">{options(others)}</optgroup>}
              </>
            ) : options(others)}
            <option value={ELSE}>Somewhere else</option>
          </select>
          {typing && <input value={value} onChange={(e) => onChange(e.target.value)} aria-label="Somewhere else to watch" placeholder="e.g. Crunchyroll" maxLength={40} autoFocus />}
        </>
      )}
    </Field>
  );
}
