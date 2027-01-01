import { useState } from "react";
import { Join, useSession } from "../join.tsx";
import { useApp } from "../app.tsx";
import { A, go } from "../route.tsx";
import { Where } from "../have.tsx";
import { Back, Name, Page, Ticket, Thumb, inLook, kindText, lookOf } from "../ui.tsx";
import type { Night } from "../../../shared/types.ts";
import { dayText, listText, oneNight, picksInstead, timeText } from "../../../shared/rules.ts";

/** Picking what to do on a night that someone can't make. */
export function Instead() {
  const { s, act, busy, name } = useApp();
  const asked = new URLSearchParams(location.search).get("night");
  const n = s.coming.find((x) => x.id === asked) ?? s.coming[0];
  const [id, setId] = useState<string | null>(n?.instead?.id ?? null);
  // Also for a page that was already open when they said they can't make it.
  if (!n || n.begun || !picksInstead(n, s.me.id)) {
    return (
      <Page>
        <Back title="There's nothing to change" />
        <main><A href="/" className="btn main">Back to Now</A></main>
      </Page>
    );
  }
  const out = s.people.filter((p) => n.answers[p.id] === false);
  const ideas = s.shelf.filter((t) => !t.notOut && oneNight(t));
  const on = ideas.find((t) => t.id === id);
  const save = async () => (await act(`/nights/${n.id}/instead`, { title: id })) && go("/");
  return (
    <Page>
      <Back title={`What will you do on ${dayText(n.on, s.today)}?`} />
      <main>
        <p>{out.length ? `${listText(out.map((p) => name(p.id)))} can't make it. ` : ""}Pick something for that day.{` ${n.of.name} is on hold until next time.`}</p>
        {ideas.length > 0 ? (
          <div className="stack" style={{ margin: "0 -7px" }}>
            {ideas.map((t) => (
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
          <p>Nothing on the shelf takes only one session.</p>
        )}
        <A href={`/add?to=shelf&then=instead&night=${n.id}`} className={`btn${ideas.length ? "" : " main"}`}>Add an idea</A>
        {ideas.length > 0 && <button className="btn main tall" style={{ marginTop: "auto" }} disabled={!on || busy || on.id === n.instead?.id} onClick={save}>{on ? `Do ${on.name}` : "Tap one to pick"}</button>}
      </main>
    </Page>
  );
}

/** The night after it was for something else. */
export function DidYou({ n }: { n: Night }) {
  const { s, act, busy } = useApp();
  const t = n.instead!;
  const there = n.answers[s.me.id] !== false;
  const session = useSession(t);
  const say = (did: boolean) => async () => (await act(`/nights/${n.id}/done`, { did })) && did && there && go(`/finale/${t.id}`);
  return (
    <Ticket stub={<div className="tight"><span className="b">{dayText(n.on, s.today)} at {timeText(n.at)}</span><h2 className="big">Did you do {t.name}?</h2></div>}>
      {session && <Join x={session} />}
      <div className="row">
        <button className={`btn${session ? "" : " main"}`} disabled={busy} onClick={say(true)}>Yes</button>
        <button className="btn" disabled={busy} onClick={say(false)}>No, save for later</button>
      </div>
    </Ticket>
  );
}
