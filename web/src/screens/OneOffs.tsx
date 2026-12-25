import { useState } from "react";
import { useApp } from "../app.tsx";
import { A, go } from "../route.tsx";
import { Fix, Where } from "../have.tsx";
import { Art, Back, Page, kindText, title, useByText } from "../ui.tsx";
import type { Night } from "../../../shared/types.ts";
import { dayText, listText, timeText } from "../../../shared/rules.ts";
import { Head } from "./Shelf.tsx";

// Movies, party games and anything else that takes one night, for when someone can't make it.

export function OneOffs() {
  const { s, act, busy } = useApp();
  const by = useByText();
  return (
    <Page tab="/shelf">
      <Head on="/spare" />
      <main>
        <p className="g">For a night when someone can't make it. The others can do one of these, and nobody misses an episode.</p>
        <A href="/add?to=spare" className="btn main">Add a movie or game</A>
        {s.spare.length > 0 && (
          <div>
            {s.spare.map((t) => (
              <div className="idea" key={t.id}>
                <Art t={t} size="thumb s" />
                <div className="lines">
                  <h2>{t.name}</h2>
                  <span>{kindText(t)}</span>
                  <Where t={t} />
                  <span>{by(t)}</span>
                  <Fix t={t} always />
                </div>
                {t.addedBy === s.me.id && <button className="link" disabled={busy} onClick={() => void act(`/titles/${t.id}/remove`)} aria-label={`Remove ${title(t)}`}>Remove</button>}
              </div>
            ))}
          </div>
        )}
      </main>
    </Page>
  );
}

/** Picking what to do on a night that someone can't make. */
export function Instead() {
  const { s, act, busy, name } = useApp();
  const n = s.night;
  const [id, setId] = useState<string | null>(n?.instead?.id ?? null);
  if (!n || n.begun) {
    return (
      <Page>
        <Back title="There's no night to change" />
        <main><A href="/" className="btn main">Back to Now</A></main>
      </Page>
    );
  }
  const out = s.people.filter((p) => n.answers[p.id] === false);
  const on = s.spare.find((t) => t.id === id);
  const save = async () => (await act(`/nights/${n.id}/instead`, { title: id })) && go("/");
  return (
    <Page>
      <Back title={`What will you do on ${dayText(n.on, s.today)}?`} />
      <main>
        <p>{out.length ? `${listText(out.map((p) => name(p.id)))} can't make it. ` : ""}Pick something for that night.{s.now ? ` ${s.now.name} waits until the next one.` : ""}</p>
        {s.spare.length > 0 ? (
          <div className="stack" style={{ gap: "0.5rem" }}>
            {s.spare.map((t) => (
              <button key={t.id} className="pick" aria-pressed={t.id === id} onClick={() => setId(t.id)}>
                <Art t={t} size="thumb" />
                <span className="lines">
                  <span className="h" style={{ fontSize: "1.3rem", color: "var(--ink)", marginBottom: "0.2rem" }}>{t.name}</span>
                  <span>{kindText(t)}</span>
                  <Where t={t} />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="g">There's nothing in One-offs yet.</p>
        )}
        <A href="/add?to=spare&then=instead" className={`btn${s.spare.length ? "" : " main"}`}>Add a movie or game</A>
        {s.spare.length > 0 && <button className="btn main tall" style={{ marginTop: "auto" }} disabled={!on || busy || on.id === n.instead?.id} onClick={save}>{on ? `Do ${on.name}` : "Tap one to pick it"}</button>}
      </main>
    </Page>
  );
}

/** The night after it was for a one-off. */
export function DidYou({ n }: { n: Night }) {
  const { s, act, busy } = useApp();
  const t = n.instead!;
  const there = n.answers[s.me.id] !== false;
  const say = (did: boolean) => async () => (await act(`/nights/${n.id}/done`, { did })) && did && there && go(`/finale/${t.id}`);
  return (
    <section className="note stack">
      <div className="tight">
        <span>{dayText(n.on, s.today)} at {timeText(n.at)}</span>
        <h2>Did you do {t.name}?</h2>
      </div>
      <div className="row">
        <button className="btn main" disabled={busy} onClick={say(true)}>Yes</button>
        <button className="btn" disabled={busy} onClick={say(false)}>No, keep it for later</button>
      </div>
    </section>
  );
}
