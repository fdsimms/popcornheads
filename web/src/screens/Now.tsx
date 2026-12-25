import { useState } from "react";
import { useApp } from "../app.tsx";
import { A } from "../route.tsx";
import { Fix, Where } from "../have.tsx";
import { DidYou } from "./OneOffs.tsx";
import { Art, ICONS, Icon, Page, People, Send, Stepper, Sure, kindText, title } from "../ui.tsx";
import type { Release, Title } from "../../../shared/types.ts";
import { dayText, daysBetween, halfway, listText, timeText } from "../../../shared/rules.ts";

export function Now() {
  const { s } = useApp();
  return (
    <Page tab="/">
      {s.now && <Art t={s.now} size="hero" />}
      <main>
        {s.now ? <Watching t={s.now} /> : <Nothing />}
        {(s.now || s.night) && <NextNight />}
        <Prompts />
        <div className="bar" style={{ marginTop: "auto" }}>
          <A href="/settings" className="link">
            Settings
          </A>
        </div>
      </main>
    </Page>
  );
}

function Nothing() {
  const { s } = useApp();
  return (
    <div className="stack">
      <h1>{s.group.name}</h1>
      <p>Nothing is on right now.</p>
      <A href="/add?to=now" className="btn main">
        Add what you're watching or playing
      </A>
    </div>
  );
}

function Watching({ t }: { t: Title }) {
  const { s, act, busy } = useApp();
  const [open, setOpen] = useState(false);
  const asking = !!s.night?.begun && !s.night.instead;
  const game = t.kind === "game";
  return (
    <div className="stack">
      <div className="tight">
        <h1>{t.name}</h1>
        <span>{kindText(t)}</span>
        {t.episodes ? (
          <div className="seg" aria-hidden="true">{Array.from({ length: t.episodes }, (_, i) => <i key={i} className={i < t.watched ? "on" : ""} />)}</div>
        ) : null}
        <span className="g">
          {game ? (t.watched === 1 ? "1 night so far" : `${t.watched} nights so far`) : t.episodes ? `${t.watched} of ${t.episodes} episodes watched` : `${t.watched} episodes watched`}
        </span>
        <div className="lines"><Where t={t} /></div>
        <Fix t={t} />
      </div>
      {asking || open ? (
        <HowFar key={`${t.id}:${t.watched}`} t={t} asking={asking} close={() => setOpen(false)} />
      ) : (
        <button className="link" style={{ padding: 0, minHeight: "2.25rem" }} onClick={() => setOpen(true)} disabled={busy}>
          Update how far you are
        </button>
      )}
      {open && !asking && (
        <>
          {!game && <Details t={t} />}
          <Sure ask={`Stop ${game ? "playing" : "watching"} this`} warn={`${t.name} moves to History as something you stopped partway through.`} yes="Stop it" no="Keep going" onYes={() => (setOpen(false), void act("/finish", { quit: true }))} />
        </>
      )}
    </div>
  );
}

function HowFar({ t, asking, close }: { t: Title; asking: boolean; close: () => void }) {
  const { act, busy } = useApp();
  const game = t.kind === "game";
  const max = t.episodes ?? 999;
  const [n, setN] = useState(asking ? Math.min(max, t.watched + (game ? 1 : t.perNight)) : t.watched);
  const save = async (path: string, body?: unknown) => (await act(path, body)) && close();
  return (
    <div className="note stack">
      {asking && <h2>{game ? "Did you play?" : "How far did you get?"}</h2>}
      <Stepper label={game ? "Nights played" : "Episodes watched"} value={n} min={0} max={max} onChange={setN} />
      <div className="row">
        <button className="btn main" disabled={busy} onClick={() => save("/progress", { watched: n })}>
          {t.episodes && n >= t.episodes ? "Save, that's the finale" : "Save"}
        </button>
        {(game || !t.episodes) && (
          <button className="btn" disabled={busy} onClick={() => save("/finish")}>
            We finished it
          </button>
        )}
        {!asking && (
          <button className="btn" onClick={close}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/** For when a season's length is unknown or wrong, or they watch more or fewer at a time. */
function Details({ t }: { t: Title }) {
  const { act } = useApp();
  return (
    <div className="stack">
      <Stepper label="Episodes a night" value={t.perNight} min={1} max={10} onChange={(perNight) => void act(`/titles/${t.id}/edit`, { perNight })} />
      <Stepper label="Episodes in the season" value={t.episodes ?? 0} min={Math.max(1, t.watched)} max={200} onChange={(episodes) => void act(`/titles/${t.id}/edit`, { episodes })} />
    </div>
  );
}

function NextNight() {
  const { s, act, busy } = useApp();
  const n = s.night;
  if (!n) {
    if (s.nights.length) return null;
    return (
      <section className="stack">
        <div className="tight">
          <span className="g">Next night</span>
          <h2 className="big">Not set yet</h2>
        </div>
        <A href="/nights" className="btn main">
          Suggest some nights
        </A>
      </section>
    );
  }
  if (n.begun) return n.instead ? <DidYou n={n} /> : null;
  const mine = n.answers[s.me.id];
  const out = s.people.filter((p) => n.answers[p.id] === false);
  return (
    <section className="stack">
      <div className="split">
        <div className="tight">
          <span className="g">Next night</span>
          <h2 className="big">{dayText(n.on, s.today)}</h2>
          {n.instead && <span className="b">{n.instead.name}</span>}
        </div>
        <div className="lines" style={{ marginLeft: "auto", textAlign: "right" }}>
          <span className="b">{timeText(n.at)}</span>
          {n.what && <span>{n.what}</span>}
        </div>
      </div>
      <People word={(p) => (!p.joined ? "Not joined" : n.answers[p.id] === undefined ? "Not yet" : n.answers[p.id] ? "In" : "Can't")} lit={(p) => n.answers[p.id] === true} />
      <div className="row">
        <button className="btn" aria-pressed={mine === true} disabled={busy} onClick={() => void act(`/nights/${n.id}/rsvp`, { can: true })}>
          {mine === true ? "You're in" : "I'm in"}
        </button>
        <button className="btn" aria-pressed={mine === false} disabled={busy} onClick={() => void act(`/nights/${n.id}/rsvp`, { can: false })}>
          {mine === false ? "You can't make it" : "Can't make it"}
        </button>
      </div>
      {n.instead ? (
        <>
          <div className="lines">
            <Where t={n.instead} />
            {s.now && <span>{s.after ? `Then ${s.now.name} on ${dayText(s.after.on, s.today)} at ${timeText(s.after.at)}` : `${s.now.name} waits until the next night`}</span>}
          </div>
          <div className="bar">
            {s.now && <button className="link" disabled={busy} onClick={() => void act(`/nights/${n.id}/instead`, { title: null })}>Do {s.now.name} after all</button>}
            <A href="/instead" className="link">Pick something else</A>
          </div>
        </>
      ) : out.length > 0 && (
        <div className="stack">
          <A href="/instead" className="btn">Do something else that night</A>
          {!s.nights.length && <A href="/nights" className="btn">Suggest another night</A>}
        </div>
      )}
    </section>
  );
}

function Prompt({ href, left, head, text }: { href: string; left: React.ReactNode; head: string; text?: string }) {
  return (
    <A href={href} className="prompt">
      {left}
      <span className="tight">
        <span className="b">{head}</span>
        {text && <span className="g">{text}</span>}
      </span>
      <Icon d={ICONS.next} size={20} />
    </A>
  );
}
const Mark = ({ d }: { d: string }) => (
  <span className="mark">
    <Icon d={d} size={22} />
  </span>
);

/** Out in the last two months. Something older that they'd missed is on New seasons, but it isn't news. */
function isNews(r: Release, today: string): boolean {
  const on = r.state === "out" ? r.endOn : r.state === "early" || (r.state === "airing" && r.when === "start") ? r.startOn : null;
  return !!on && on.length === 10 && daysBetween(on, today) <= 60;
}

/** What's waiting for you, most pressing first. */
function Prompts() {
  const { s, name, me } = useApp();
  const r = s.round;
  const mine = s.shelf.some((t) => t.addedBy === s.me.id);
  const adders = [...new Set(s.shelf.map((t) => t.addedBy))].filter((id) => id && id !== s.me.id).map((id) => name(id));
  const fresh = s.releases.find((x) => !x.maybe && isNews(x, s.today));
  // Halfway through is soon enough to think about it. There's no telling how far along a game is.
  const early = !s.now || !s.now.episodes || halfway(s.now, s.now.watched);
  const unvoted = r?.state === "voting" && !r.voted.includes(s.me.id);
  const myTurn = r?.state === "picking" && r.pickerId === s.me.id;
  const missing = s.people.filter((p) => !p.joined);
  const home = me.household;
  const waitingOn = s.people.filter((p) => p.joined && !s.answered.includes(p.id));
  return (
    <section className="prompts">
      {missing.length > 0 && (
        <div className="stack" style={{ padding: "1rem 0" }}>
          <div className="lines">
            <h2>Invite {listText(missing.map((p) => p.name))}</h2>
            <span>Send this link to your group chat. Each person opens it and taps their name.</span>
          </div>
          <Send text={`Join ${s.group.name} on Next Up:`} path={s.group.inviteUrl} label="Send the invite link" main />
        </div>
      )}
      {s.toRate && <Prompt href={`/finale/${s.toRate.id}`} left={<Art t={s.toRate} size="thumb xs" />} head={`Rate ${s.toRate.name}`} text="See what everyone else thought" />}
      {s.nights.length > 0 && (
        <Prompt
          href="/nights"
          left={<Mark d={ICONS.moon} />}
          head={s.answered.includes(s.me.id) ? "See which nights work" : "Say which nights you can make"}
          text={waitingOn.length ? `Waiting for ${listText(waitingOn.map((p) => (p.id === s.me.id ? "you" : p.name)))}` : "No night works for everyone yet"}
        />
      )}
      {myTurn && <Prompt href="/vote" left={<Mark d={ICONS.star} />} head="It's your turn to pick" text={r.remaining ? `${r.remaining} to choose from` : "Nothing made it through"} />}
      {unvoted && <Prompt href="/vote" left={<Mark d={ICONS.check} />} head="Vote on what's next" text="It takes about a minute" />}
      {r?.state === "voting" && !unvoted && <Prompt href="/vote" left={<Mark d={ICONS.check} />} head="You've voted" text={`${r.voted.length} of ${s.people.filter((p) => p.joined).length} have voted`} />}
      {r?.state === "picking" && !myTurn && <Prompt href="/vote" left={<Mark d={ICONS.star} />} head={`${name(r.pickerId)} is picking what's next`} />}
      {r?.state === "picked" && r.picked && <Prompt href="/vote" left={<Art t={r.picked} size="thumb xs" />} head={`Next: ${title(r.picked)}`} text={r.pickerId === s.me.id ? "Your pick" : `${name(r.pickerId)}'s pick`} />}
      {fresh && <Prompt href="/new" left={<Art t={fresh} size="thumb xs" />} head={`${fresh.name} is ${fresh.kind === "game" ? "out" : "back"}`} text={fresh.season ? `Season ${fresh.season} ${fresh.state === "out" ? "is all out" : "has started"}` : undefined} />}
      {!mine && <Prompt href="/add?to=shelf" left={<Mark d={ICONS.plus} />} head="Add your idea for what's next" text={adders.length ? `${listText(adders)} ${adders.length === 1 ? "has" : "have"} added theirs` : undefined} />}
      {!r && early && s.shelf.length > 0 && <Prompt href="/vote" left={<Mark d={ICONS.check} />} head={s.now ? "Vote early" : "Pick what's next"} text={s.now?.kind === "show" ? "Voting opens by itself with one night left" : undefined} />}
      {!s.history.length && <Prompt href="/paste" left={<Mark d={ICONS.history} />} head="Paste a list of what you've finished" text="We'll tell you when there's a new season or a sequel" />}
      {!s.group.services[home] && <Prompt href="/services" left={<Mark d={ICONS.now} />} head={`Say what ${s.group.households[home]} can watch`} text="Ideas will say when someone doesn't have the service they're on" />}
    </section>
  );
}
