import { useState } from "react";
import { useApp } from "../app.tsx";
import { titlePath } from "../opening.tsx";
import { A, go } from "../route.tsx";
import { Fix, Where, useMissing } from "../have.tsx";
import { Box } from "../popcorn.tsx";
import type { Mood } from "../../../shared/boxes.ts";
import { Back, Meter, Name, Page, People, Poster, Send, Sure, Thumb, inLook, kindText, lengthText, lookOf, title, useByText } from "../ui.tsx";
import type { Round, Vote as V } from "../../../shared/types.ts";
import { VOTE_SAYS, listText, onlyOn, upForVote } from "../../../shared/rules.ts";

export function Vote() {
  const { s } = useApp();
  const r = s.round;
  if (!r) return <Closed />;
  if (r.state === "voting") return <Voting key={r.id} r={r} />;
  if (r.state === "picking") return r.pickerId === s.me.id ? <Pick key={r.id} r={r} /> : <Picking r={r} />;
  return <Picked r={r} />;
}

/** What the vote is for, when something is on. */
function After() {
  const { s } = useApp();
  const after = onlyOn(s);
  return after && <p className="b">What comes after {after.name}</p>;
}

/** Only while something is on: with nothing on, the vote is how the next thing gets chosen. */
function CallOff({ no }: { no: string }) {
  const { s, act } = useApp();
  return s.now && <Sure ask="Call off the vote" warn="This ends the vote for everyone. Votes already in are thrown away." yes="Call off" no={no} onYes={async () => { if (await act("/round/off")) go("/", true); }} />;
}

function Closed() {
  const { s, act, busy, name } = useApp();
  // Picked while nothing was on: it's on now, so there's no vote left to show.
  const what = upForVote(s).length;
  return (
    <Page>
      <Back title="Vote on what's next" />
      <main>
        <After />
        {what ? (
          <>
            <p>{what === 1 ? "There's one thing on the shelf." : `There are ${what} things on the shelf.`} Everyone votes, and the winner is picked. If it's a tie, {s.nextPickerId === s.me.id ? "you pick" : `${name(s.nextPickerId)} picks`}.</p>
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

/** Your own box says how you feel about it. */
const CHOICES: [V, string, Mood][] = [["no", VOTE_SAYS.no, "out"], ["fine", VOTE_SAYS.fine, "wait"], ["want", VOTE_SAYS.want, "in"]];

function Voting({ r }: { r: Round }) {
  const { s, act, me, person } = useApp();
  const by = useByText();
  // What's been tapped but may not have reached the server yet, so the next one shows right away.
  const [mine, setMine] = useState<Record<string, V>>(r.mine);
  const votes = { ...r.mine, ...mine };
  // By its id and not by where it is, because an idea can be removed during the vote, and the ones after it move up.
  const [id, setId] = useState<string | null>(null);
  const t = r.options.find((o) => o.id === id) ?? r.options.find((o) => !(o.id in votes));
  if (!t) return <Voted r={r} change={() => setId(r.options[0]?.id ?? null)} />;
  const at = r.options.indexOf(t);
  const show = (to: string | null) => (setId(to), scrollTo(0, 0));
  const cast = async (vote: V) => {
    setMine({ ...mine, [t.id]: vote });
    show(r.options[at + 1]?.id ?? null);
    const was = s.now;
    const next = await act("/round/vote", { title: t.id, vote });
    // With nothing on, a winner goes straight on, and the next thing to say is which nights.
    if (next && !was && next.now) go("/nights", true);
    else if (!next) {
      setMine(({ [t.id]: _, ...rest }) => rest);
      show(t.id);
    }
  };
  const on = votes[t.id];
  const adder = person(t.addedBy);
  return (
    <Page of={t} lay="show">
      <Poster key={t.id} t={t} more beside>
        <div className="pillbar">
          <Meter done={at} of={r.options.length} role="img" aria-label={`${at + 1} of ${r.options.length}`} />
          <A href="/" className="link">Finish later</A>
        </div>
      </Poster>
      <main>
        <After />
        <div style={{ display: "flex", alignItems: "flex-end", gap: "1rem" }}>
          <div className="tight" style={{ flex: 1, gap: "0.5rem" }}>
            {/* What's been voted on so far is kept, so coming back is to the same one. */}
            <A href={titlePath(t, "/vote")} className="named"><Name as="h1" most={3.6} first>{t.name}</Name></A>
            <div className="lines">
              <span className="b">{kindText(t)}</span>
              {lengthText(t) && <span>{lengthText(t)}</span>}
              <Where t={t} />
              {by(t) && <span>{by(t)}</span>}
            </div>
          </div>
          {adder && <Box of={adder} size="5rem" />}
        </div>
        <div className="stack" style={{ marginTop: "auto", gap: "1rem" }}>
          <div className="votes" role="group" aria-label="Your vote">
            {CHOICES.map(([v, text, mood]) => (
              <button key={v} className={v === "want" && (!on || on === v) ? "yes" : ""} aria-pressed={on ? on === v : undefined} onClick={() => cast(v)}>
                <Box of={me} mood={mood} size="min(100%, 3.2rem)" />
                {text}
              </button>
            ))}
          </div>
          <p>Nobody sees how you voted.{at === 0 && " An idea is out of this vote if anyone vetoes it, or if two people say Rather not."}</p>
          <div className="bar">
            <button className="link" onClick={() => cast("veto")}>{on === "veto" ? "You vetoed this" : "Veto"}</button>
            {at > 0 && <button className="link" onClick={() => show(r.options[at - 1].id)}>Change my last vote</button>}
          </div>
          <CallOff no="Keep voting" />
        </div>
      </main>
    </Page>
  );
}

function Voted({ r, change }: { r: Round; change: () => void }) {
  const { s, act, name } = useApp();
  const has = (id: string) => r.voted.includes(id) || id === s.me.id;
  const waiting = s.people.filter((p) => !has(p.id));
  const picker = r.pickerId === s.me.id;
  return (
    <Page>
      <Back title="You've voted" />
      <main>
        <After />
        {waiting.length > 0 && <p>Waiting for {listText(waiting.map((p) => p.name))}. If it's a tie, {picker ? "you pick" : `${name(r.pickerId)} picks`}.</p>}
        <People mood={(p) => (has(p.id) ? "in" : "wait")} word={(p) => (has(p.id) ? "Voted" : "Not voted")} size="4.5rem" />
        <Send text="Vote on what we do next:" path="/vote" label="Remind the group chat" main />
        <button className="link" onClick={change}>Change my votes</button>
        <CallOff no="Keep voting" />
        {/* Whoever picks at any time, and everyone once it has been open for a day (`canEnd`, server/src/actions.ts). */}
        {r.canEnd && waiting.length > 0 && (
          <Sure ask="End the voting now" warn={`${listText(waiting.map((p) => p.name))} won't be able to vote or veto this time.`} yes="End the voting" no="Keep waiting" onYes={async () => { const was = s.now; const next = await act("/round/close"); if (next && !was && next.now) go("/nights", true); }} />
        )}
        <A href="/" className="btn">Back to Now</A>
      </main>
    </Page>
  );
}

/** "3 of 4 want to", or how it did when nobody was keen. */
function wantText(wants: number, nos: number, of: number): string {
  if (wants === of && of > 1) return `All ${of} want to`;
  if (wants) return `${wants} of ${of} ${wants === 1 ? "wants" : "want"} to`;
  return nos ? "Nobody said they want to" : of > 1 ? `Fine with all ${of}` : "Fine with the one who voted";
}

function Pick({ r }: { r: Round }) {
  const { s, act, busy } = useApp();
  const missing = useMissing();
  const [id, setId] = useState<string | null>(null);
  const on = r.left.find((l) => l.title.id === id)?.title;
  const { length: of } = r.voted;
  const off = [r.vetoed.length > 0 && `${listText(r.vetoed)} ${r.vetoed.length === 1 ? "was" : "were"} vetoed.`, r.dropped.length > 0 && `${listText(r.dropped)} got two or more "Rather not" votes.`].filter((x) => typeof x === "string");
  const pick = async () => {
    const was = s.now;
    const next = await act("/round/pick", { title: id });
    if (next && !was) go("/nights", true);
  };
  return (
    <Page>
      <header className="top">
        <div className="bar"><A href="/" className="link">Finish later</A></div>
        <h1>{!r.left.length ? "Every idea was voted out" : r.left.length > 1 ? "You break the tie" : "It's your turn to pick"}</h1>
        <p>{!r.left.length ? "Add more ideas to the shelf, then vote again." : r.left.length > 1 ? `These ${r.left.length} came out even. The one you pick is next.` : r.left[0].wants ? "This one won the vote." : "This one did best, but nobody said they want to."}</p>
      </header>
      <main>
        <After />
        <div className="stack" style={{ margin: "0 -7px" }}>
          {r.left.map(({ title: t, wants, nos }) => (
            <button key={t.id} className="pick look" style={inLook(lookOf(t))} aria-pressed={t.id === id} onClick={() => setId(t.id)}>
              <Thumb t={t} />
              <span className="body">
                <Name as="span" most={1.6}>{t.name}</Name>
                <span className="lines">
                  {t.season && <span>Season {t.season}</span>}
                  {lengthText(t) && <span>{lengthText(t)}</span>}
                  <span className="b">{wantText(wants, nos, of)}</span>
                  {nos > 0 && <span className="b">{nos} would rather not</span>}
                  {missing(t) && <span className="b">{missing(t)}</span>}
                </span>
              </span>
            </button>
          ))}
        </div>
        {off.map((x) => <p key={x}>{x}</p>)}
        <div className="stack" style={{ marginTop: "auto" }}>
          {r.left.length > 0 ? (
            <button className="btn main tall" disabled={!on || busy} onClick={pick}>{on ? `Pick ${on.name}` : "Tap one to pick"}</button>
          ) : (
            <A href="/add?to=shelf" className="btn main tall">Add an idea</A>
          )}
          <div className="bar">
            <button className="link" disabled={busy || !upForVote(s).length} onClick={() => void act("/round/again")}>Vote again</button>
            {r.left.length > 0 && <button className="link" disabled={busy} onClick={() => void act("/round/pass")}>Pass my turn</button>}
          </div>
          <CallOff no="Keep the vote" />
        </div>
      </main>
    </Page>
  );
}

function Picking({ r }: { r: Round }) {
  const { s, name, act, busy, person } = useApp();
  const picker = person(r.pickerId);
  return (
    <Page>
      <Back title={!r.remaining ? "Every idea was voted out" : `${name(r.pickerId)} is ${r.remaining > 1 ? "breaking the tie" : "picking"}`} />
      <main>
        <After />
        {r.remaining > 0 && picker && <Box of={picker} size="9rem" clear />}
        <p>{r.remaining ? r.remaining > 1 ? `${r.remaining} ideas came out even. ${name(r.pickerId)} picks one of them, and we'll tell you which.` : `The voting is over. ${name(r.pickerId)} has one thing to choose from. We'll tell you what they pick.` : "Add more ideas to the shelf, then vote again."}</p>
        {!r.remaining && (
          <>
            <A href="/add?to=shelf" className="btn main tall">Add an idea</A>
            <button className="btn" disabled={busy} onClick={() => void act("/round/again")}>Vote again</button>
          </>
        )}
        {r.passTo && (
          <Sure ask={`Skip ${name(r.pickerId)}'s turn`} warn={`${name(r.pickerId)} hasn't picked for a day. ${r.passTo === s.me.id ? "You pick" : `${name(r.passTo)} picks`} instead.`} yes="Skip this turn" no="Keep waiting" onYes={() => void act("/round/pass", { of: r.pickerId })} />
        )}
        <CallOff no="Keep the vote" />
        <A href="/" className="btn">Back to Now</A>
      </main>
    </Page>
  );
}

function Picked({ r }: { r: Round }) {
  const { s, name, act, busy } = useApp();
  const t = r.picked;
  if (!t) return <Closed />;
  const mine = !r.byVote && r.pickerId === s.me.id;
  return (
    <Page of={t} lay="show">
      <Poster t={t} more beside />
      <main>
        <h1 className="split-name"><span>{r.byVote ? "The vote picked" : `${name(r.pickerId)} picked`}</span> <Name as="span" most={3.6} first>{t.name}</Name></h1>
        <div className="lines">
          <span className="b">{kindText(t)}</span>
          {lengthText(t) && <span>{lengthText(t)}</span>}
          <Where t={t} />
        </div>
        <Fix t={t} />
        {s.now && <p>You'll start it when you finish {onlyOn(s) ? title(s.now) : "something that's on"}.</p>}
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
