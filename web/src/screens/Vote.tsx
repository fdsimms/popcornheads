import { useState } from "react";
import { useApp } from "../app.tsx";
import { A, go } from "../route.tsx";
import { Fix, Where, useMissing } from "../have.tsx";
import { Art, Back, Page, People, Send, Sure, kindText, lengthText, title, useByText } from "../ui.tsx";
import type { Round, Vote as V } from "../../../shared/types.ts";
import { listText } from "../../../shared/rules.ts";

export function Vote() {
  const { s } = useApp();
  const r = s.round;
  if (!r) return <Closed />;
  if (r.state === "voting") return <Voting key={r.id} r={r} />;
  if (r.state === "picking") return r.pickerId === s.me.id ? <Pick key={r.id} r={r} /> : <Picking r={r} />;
  return <Picked r={r} />;
}

function Closed() {
  const { s, act, busy, name } = useApp();
  // Picked while nothing was on: it's on now, so there's no vote left to show.
  const what = s.shelf.length;
  return (
    <Page>
      <Back title="Vote on what's next" />
      <main>
        {what ? (
          <>
            <p>{what === 1 ? "There's one thing on the shelf." : `There are ${what} things on the shelf.`} Everyone votes, then {s.nextPickerId === s.me.id ? "you pick from" : `${name(s.nextPickerId)} picks from`} what's left.</p>
            <button className="btn main tall" disabled={busy} onClick={() => void act("/round")}>Open the vote</button>
            <A href="/add?to=shelf" className="btn">Add an idea first</A>
          </>
        ) : (
          <>
            <p>There's nothing on the shelf to vote on.</p>
            <A href="/add?to=shelf" className="btn main tall">Add an idea</A>
          </>
        )}
      </main>
    </Page>
  );
}

function Voting({ r }: { r: Round }) {
  const { act } = useApp();
  const by = useByText();
  // What's been tapped but may not have reached the server yet, so the next one shows right away.
  const [mine, setMine] = useState<Record<string, V>>(r.mine);
  const votes = { ...r.mine, ...mine };
  const [at, setAt] = useState(() => {
    const first = r.options.findIndex((o) => !(o.id in r.mine));
    return first < 0 ? r.options.length : first;
  });
  const t = r.options[at];
  if (!t) return <Voted r={r} change={() => setAt(0)} />;
  const cast = async (vote: V) => {
    setMine({ ...mine, [t.id]: vote });
    setAt(at + 1);
    if (!(await act("/round/vote", { title: t.id, vote }))) {
      setMine(({ [t.id]: _, ...rest }) => rest);
      setAt(at);
    }
  };
  const on = votes[t.id];
  const choice = (v: V, text: string) => (
    <button className={`btn tall${v === "want" && !on ? " main" : ""}`} aria-pressed={on ? on === v : undefined} onClick={() => cast(v)}>
      {text}
    </button>
  );
  return (
    <Page>
      <header className="top" style={{ paddingBottom: "0.75rem", gap: "0.25rem" }}>
        <div className="bar">
          <span className="b">What should we do next?</span>
          <A href="/" className="link">Finish later</A>
        </div>
        <div className="seg" role="img" aria-label={`${at + 1} of ${r.options.length}`}>{r.options.map((o, i) => <i key={o.id} className={i <= at ? "on" : ""} />)}</div>
      </header>
      <Art key={t.id} t={t} size="hero more" />
      <main style={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        <div className="tight" style={{ gap: 0 }}>
          <h1 style={{ marginBottom: "0.5rem" }}>{t.name}</h1>
          <span>{kindText(t)}</span>
          {lengthText(t) && <span>{lengthText(t)}</span>}
          <Where t={t} />
          <span>{by(t)}</span>
        </div>
        <div className="stack" style={{ marginTop: "auto", gap: "0.6rem" }}>
          <p className="g">Nobody sees how you voted. It's off the list this time if anyone vetoes it, or if two of you would rather not.</p>
          <div className="row three">
            {choice("no", "Rather not")}
            {choice("fine", "Fine with it")}
            {choice("want", "Want to")}
          </div>
          <div className="bar">
            <button className="link" onClick={() => cast("veto")}>{on === "veto" ? "You vetoed it" : "Veto it"}</button>
            {at > 0 && <button className="link" onClick={() => setAt(at - 1)}>Change my last vote</button>}
          </div>
        </div>
      </main>
    </Page>
  );
}

function Voted({ r, change }: { r: Round; change: () => void }) {
  const { s, act, name } = useApp();
  const waiting = s.people.filter((p) => p.joined && !r.voted.includes(p.id) && p.id !== s.me.id);
  const picker = r.pickerId === s.me.id;
  return (
    <Page>
      <Back title="You've voted" />
      <main>
        {waiting.length > 0 && <p>Waiting for {listText(waiting.map((p) => p.name))}. Then {picker ? "it's your turn to pick" : `it's ${name(r.pickerId)}'s turn to pick`}.</p>}
        <People word={(p) => (!p.joined ? "Not joined" : r.voted.includes(p.id) || p.id === s.me.id ? "Voted" : "Not yet")} lit={(p) => r.voted.includes(p.id) || p.id === s.me.id} />
        <Send text="Vote on what we do next:" path="/vote" label="Remind the group chat" main />
        <button className="link" style={{ alignSelf: "flex-start" }} onClick={change}>Go through my votes again</button>
        {picker && waiting.length > 0 && (
          <Sure ask="End the voting now" warn={`${listText(waiting.map((p) => p.name))} won't get a say, or a veto, this time.`} yes="End the voting" no="Keep waiting" onYes={() => void act("/round/close")} />
        )}
        <A href="/" className="btn">Back to Now</A>
      </main>
    </Page>
  );
}

/** "3 of 4 want to", or how it did when nobody was keen. */
function wantText(wants: number, nos: number, of: number): string {
  if (wants === of) return `All ${of} want to`;
  if (wants) return `${wants} of ${of} ${wants === 1 ? "wants" : "want"} to`;
  return nos ? "Nobody said they want to" : `All ${of} are fine with it`;
}

function Pick({ r }: { r: Round }) {
  const { s, act, busy } = useApp();
  const missing = useMissing();
  const [id, setId] = useState<string | null>(null);
  const on = r.left.find((l) => l.title.id === id)?.title;
  const { length: of } = r.voted;
  const off = [r.vetoed.length > 0 && `${listText(r.vetoed)} ${r.vetoed.length === 1 ? "was" : "were"} vetoed.`, r.dropped.length > 0 && `Two or more of you would rather not do ${listText(r.dropped)}.`].filter((x) => typeof x === "string");
  const pick = async () => {
    const was = s.now;
    const next = await act("/round/pick", { title: id });
    if (next && !was) go("/nights", true);
  };
  return (
    <Page>
      <header className="top">
        <div className="bar"><A href="/" className="link">Finish later</A></div>
        <h1>{r.left.length ? "It's your turn to pick" : "Nothing made it through this time"}</h1>
        <p>{r.left.length ? `${r.left.length} of ${r.options.length} made it through the vote.` : "Add more ideas to the shelf, then vote again."}</p>
      </header>
      <main>
        <div className="stack" style={{ gap: "0.5rem" }}>
          {r.left.map(({ title: t, wants, nos }) => (
            <button key={t.id} className="pick" aria-pressed={t.id === id} onClick={() => setId(t.id)}>
              <Art t={t} size="thumb" />
              <span className="lines">
                <span className="h" style={{ fontSize: "1.3rem", color: "var(--ink)", marginBottom: "0.2rem" }}>{title(t)}</span>
                {lengthText(t) && <span>{lengthText(t)}</span>}
                <span>{wantText(wants, nos, of)}</span>
                {nos > 0 && <span className="b">{nos} would rather not</span>}
                {missing(t) && <span className="b">{missing(t)}</span>}
              </span>
            </button>
          ))}
        </div>
        {off.map((x) => <p key={x} className="g">{x}</p>)}
        <div className="stack" style={{ marginTop: "auto", gap: "0.25rem" }}>
          {r.left.length > 0 ? (
            <button className="btn main tall" disabled={!on || busy} onClick={pick}>{on ? `Pick ${on.name}` : "Tap one to pick it"}</button>
          ) : (
            <A href="/add?to=shelf" className="btn main tall">Add an idea</A>
          )}
          <div className="bar">
            <button className="link" disabled={busy || !s.shelf.length} onClick={() => void act("/round/again")}>Vote again</button>
            {r.left.length > 0 && <button className="link" disabled={busy} onClick={() => void act("/round/pass")}>Pass my turn</button>}
          </div>
        </div>
      </main>
    </Page>
  );
}

function Picking({ r }: { r: Round }) {
  const { name, act, busy } = useApp();
  return (
    <Page>
      <Back title={r.remaining ? `${name(r.pickerId)} is picking` : "Nothing made it through this time"} />
      <main>
        <p>{r.remaining ? `The voting is over. ${name(r.pickerId)} has ${r.remaining === 1 ? "one thing" : `${r.remaining} things`} to choose from, and you'll hear as soon as it's picked.` : "Add more ideas to the shelf, then vote again."}</p>
        {!r.remaining && (
          <>
            <A href="/add?to=shelf" className="btn main tall">Add an idea</A>
            <button className="btn" disabled={busy} onClick={() => void act("/round/again")}>Vote again</button>
          </>
        )}
        <A href="/" className="btn">Back to Now</A>
      </main>
    </Page>
  );
}

function Picked({ r }: { r: Round }) {
  const { s, name, act, busy } = useApp();
  const t = r.picked;
  if (!t) return <Closed />;
  const mine = r.pickerId === s.me.id;
  return (
    <Page>
      <Art t={t} size="hero more" />
      <main>
        <h1>{name(r.pickerId)} picked {t.name}</h1>
        <div className="tight">
          <span>{kindText(t)}</span>
          {lengthText(t) && <span>{lengthText(t)}</span>}
          <Where t={t} />
          <Fix t={t} />
        </div>
        {s.now && <p>You'll start it when you finish {title(s.now)}.</p>}
        <div className="stack" style={{ marginTop: "auto" }}>
          <Send text={`Next up: ${title(t)}.`} path="/" main={mine} />
          <A href="/" className={`btn${mine ? "" : " main"}`}>Back to Now</A>
          {mine && r.left.length > 1 && <PickAgain r={r} pick={(id) => void act("/round/pick", { title: id })} busy={busy} />}
        </div>
      </main>
    </Page>
  );
}

function PickAgain({ r, pick, busy }: { r: Round; pick: (id: string) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="link" onClick={() => setOpen(true)}>Pick something else</button>;
  return (
    <div className="note stack">
      <span>Everyone gets a message about the new pick.</span>
      {r.left.filter((l) => l.title.id !== r.picked!.id).map((l) => (
        <button key={l.title.id} className="btn" disabled={busy} onClick={() => (setOpen(false), pick(l.title.id))}>{title(l.title)}</button>
      ))}
    </div>
  );
}
