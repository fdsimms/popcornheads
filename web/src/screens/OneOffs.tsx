import { useState } from "react";
import { useApp } from "../app.tsx";
import { A, go } from "../route.tsx";
import { Idea } from "../card.tsx";
import { Where } from "../have.tsx";
import { Back, Name, Page, Ticket, Thumb, inLook, kindText, lookOf } from "../ui.tsx";
import type { Night } from "../../../shared/types.ts";
import { dayText, listText, timeText } from "../../../shared/rules.ts";
import { Head } from "./Shelf.tsx";

// Movies, party games and anything else that takes one night, for when someone can't make it.

export function OneOffs() {
  const { s } = useApp();
  return (
    <Page tab="/shelf" lay="cards">
      <Head on="/spare" />
      <main>
        <p>For a night when someone can't make it. The others can do one of these, and nobody misses an episode.</p>
        <A href="/add?to=spare" className="btn main add">Add a movie or game</A>
        {s.spare.length > 0 && <div className="shelf">{s.spare.map((t) => <Idea key={t.id} t={t} />)}</div>}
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
          <div className="stack" style={{ margin: "0 -7px" }}>
            {s.spare.map((t) => (
              <button key={t.id} className="pick look" style={inLook(lookOf(t))} aria-pressed={t.id === id} onClick={() => setId(t.id)}>
                <Thumb t={t} />
                <span className="body">
                  <Name as="span" most={1.6}>{t.name}</Name>
                  <span className="lines">
                    <span className="b">{kindText(t)}</span>
                    <Where t={t} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p>There's nothing in One-offs yet.</p>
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
    <Ticket stub={<div className="tight"><span className="b">{dayText(n.on, s.today)} at {timeText(n.at)}</span><h2 className="big">Did you do {t.name}?</h2></div>}>
      <div className="row">
        <button className="btn main" disabled={busy} onClick={say(true)}>Yes</button>
        <button className="btn" disabled={busy} onClick={say(false)}>No, keep it for later</button>
      </div>
    </Ticket>
  );
}
