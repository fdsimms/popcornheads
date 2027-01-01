import { useState } from "react";
import { useApp } from "../app.tsx";
import { useHome } from "../have.tsx";
import { useTapped } from "../settingsParts.tsx";
import { go } from "../route.tsx";
import { Back, Field, Page } from "../ui.tsx";
import { SERVICES, serviceKey } from "../../../shared/rules.ts";

/** What my household can watch, so an idea can say who doesn't have it. In Settings, and `/services` from Now. */
export function Services({ done }: { /** What Done does, on a page that has one. */ done?: () => void }) {
  const { s, me } = useApp();
  const home = useHome();
  const [mine, save] = useTapped(s.group.services[me.household] ?? null, "/services", (services) => ({ services }));
  const [extra, setExtra] = useState("");
  // Any others that somebody here had named when this opened, or that were added since, so one that's tapped off can be tapped on again.
  const [named, setNamed] = useState(() => s.group.services.flatMap((l) => l ?? []));
  const has = (x: string) => !!mine?.some((m) => serviceKey(m) === serviceKey(x));
  const flip = (x: string) => save(has(x) ? mine!.filter((m) => serviceKey(m) !== serviceKey(x)) : [...(mine ?? []), x]);
  const all = [...SERVICES, ...named, ...(mine ?? [])].filter((x, i, list) => list.findIndex((y) => serviceKey(y) === serviceKey(x)) === i);
  const add = (e?: React.FormEvent) => {
    e?.preventDefault();
    const x = extra.trim();
    if (!x) return;
    setNamed([...named, x]);
    if (!has(x)) flip(x);
    setExtra("");
  };
  return (
    <>
      <section className="stack">
        <p>Tap the ones {home} have, so the group knows what {home} can watch.</p>
        <div className="row fit" role="group" aria-label="Streaming services">
          {all.map((x) => <button key={x} type="button" className="btn" aria-pressed={has(x)} onClick={() => flip(x)}>{x}</button>)}
          <button type="button" className="btn" aria-pressed={mine?.length === 0} onClick={() => save([])}>{home === "you" ? "I don't have any" : "We don't have any"}</button>
        </div>
      </section>
      <form onSubmit={add}>
        <Field label="Something else" optional>
          {(id) => (
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input id={id} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. Crunchyroll" maxLength={30} />
              <button className="btn" disabled={!extra.trim()}>Add</button>
            </div>
          )}
        </Field>
      </form>
      {/* One that's typed and not added yet is meant too. */}
      {done && <button type="button" className="btn main tall" onClick={() => (add(), done())}>Done</button>}
    </>
  );
}

/** `/services`, for whoever hasn't said yet and tapped that on Now. */
export const FirstServices = () => (
  <Page>
    <Back title="Streaming services" />
    <main className="loose">
      <Services done={() => go("/")} />
    </main>
  </Page>
);
