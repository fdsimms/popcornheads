import { useState } from "react";
import { useApp } from "../app.tsx";
import { useHome } from "../have.tsx";
import { go } from "../route.tsx";
import { Back, Field, Page } from "../ui.tsx";
import { SERVICES, serviceKey } from "../../../shared/rules.ts";

/** What my household can watch, so an idea can say who doesn't have it. */
export function Services() {
  const { s, act, busy, me, say } = useApp();
  const home = useHome();
  const [mine, setMine] = useState<string[]>(s.group.services[me.household] ?? []);
  const [extra, setExtra] = useState("");
  const has = (x: string) => mine.some((m) => serviceKey(m) === serviceKey(x));
  const flip = (x: string) => setMine(has(x) ? mine.filter((m) => serviceKey(m) !== serviceKey(x)) : [...mine, x]);
  // The usual ones, then any others that somebody here has named.
  const all = [...SERVICES, ...s.group.services.flatMap((l) => l ?? []), ...mine].filter((x, i, list) => list.findIndex((y) => serviceKey(y) === serviceKey(x)) === i);
  const add = extra.trim() && !has(extra) ? [...mine, extra.trim()] : mine;
  return (
    <Page>
      <Back title={`What can ${home} watch?`} />
      <main>
        <form className="stack" style={{ gap: "1.5rem" }} onSubmit={async (e) => {
          e.preventDefault();
          if (await act("/services", { services: add })) (say("Saved."), go("/"));
        }}>
          <p>Tap everything you have. An idea that's on something else will say so before you vote.</p>
          <div className="row fit" role="group" aria-label="Streaming services">
            {all.map((x) => <button key={x} type="button" className="btn" aria-pressed={has(x)} onClick={() => flip(x)}>{x}</button>)}
          </div>
          <Field label="Something else" optional>
            {(id) => (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input id={id} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. Crunchyroll" maxLength={30} />
                <button type="button" className="btn" disabled={!extra.trim()} onClick={() => (setMine(add), setExtra(""))}>Add</button>
              </div>
            )}
          </Field>
          <button className="btn main tall" disabled={busy}>{add.length ? "Save" : home === "you" ? "Save, I don't have any" : "Save, we don't have any"}</button>
        </form>
      </main>
    </Page>
  );
}
