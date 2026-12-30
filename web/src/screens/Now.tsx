import { itemName } from "../../../shared/weekly.ts";
import { DRAWINGS } from "../../../shared/checklist.ts";
import { useState } from "react";
import { useApp } from "../app.tsx";
import { A, DEMO } from "../route.tsx";
import { MyFace } from "../face.tsx";
import { AlsoOn } from "../alsoOn.tsx";
import { ComingUp, nextNight } from "../coming.tsx";
import { Decorates } from "../decorated.tsx";
import { Guests } from "../guests.tsx";
import { Fix, Where, useHome } from "../have.tsx";
import { GroupName } from "../groupName.tsx";
import type { Mood } from "../../../shared/boxes.ts";
import { DidYou } from "./Instead.tsx";
import { Join, useSession } from "../join.tsx";
import { togetherText } from "./Together.tsx";
import { afterPath, talkPath, thing } from "../saying.tsx";
import { ICONS, Icon, LOGO, Meter, Name, Page, Poster, Send, Stepper, Ticket, Sure, kindText, title } from "../ui.tsx";
import { Fan, Mark, Prompt, ShowPrompt, Who } from "../prompt.tsx";
import { RacePrompt } from "../racing.tsx";
import { stopping } from "./Title.tsx";
import { titlePath } from "../opening.tsx";
import { QuestionPrompts, titleIn } from "../asking.tsx";
import { FullArranging } from "../fullArranging.tsx";
import { Arranging, Backdrop, InScenery, useScenery } from "../scenery.tsx";
import { Again, Cover, Uncover, Unveiling, useUnveiling } from "../unveiling.tsx";
import { ByFire, type Casts } from "../shading.tsx";
import { type Rides, Chopper, Passing, Spot, VotedOff, ridden, useRide } from "../exile.tsx";
import { Scroll } from "../scroll.tsx";
import { isAsleep } from "../hut.tsx";
import type { Stay } from "../lodger.ts";
import { Sitting } from "../popcorn.tsx";
import { Tossing, TossBox, TossPeople } from "../toss.tsx";
import type { Light } from "../../../shared/daylight.ts";
import type { BackgroundId, Placed } from "../../../shared/scenery.ts";
import type { Night, Person, Release, State, Title } from "../../../shared/types.ts";
import { dayText, daysBetween, halfway, isNews, listText, nextEpisodeText, onList, onlyOn, timeText, upForVote, votingEarly } from "../../../shared/rules.ts";

/**
 * The first screen, so it opens on the group: their name, then everyone's boxes in front of what's on, like the front row at a movie
 * (the owner's choice, 26 December 2026, over the show as a card and over the next night first).
 */
export function Now() {
  const { s } = useApp(), scenery = useScenery(), unveils = useUnveiling(scenery?.things ?? NONE), moods = useMoods();
  return (
    <Tossing place={unveils.covered ? null : (scenery?.place ?? null)}>
      <Page tab="/" lay="now" of={s.now ?? undefined}>
        <header className="home">
          <img className="logo" src={LOGO} alt="" />
          <GroupName />
          {!DEMO && <A href="/settings" className="corner" aria-label="Settings"><MyFace /></A>}
        </header>
        {/* With nothing on, they're in a living room. Something new is covered up until it's unveiled. */}
        {(s.now || scenery) && (
          <Poster t={s.now} back={unveils.covered ? <Cover of={unveils} /> : scenery && <Backdrop of={scenery.background} light={scenery.light} whole={scenery.full} sea />}>
            {unveils.covered ? <><FrontRow /><Uncover of={unveils} /></> : scenery ? <InScenery of={scenery}>{(aboard, stay, casts) => <RidingRow aboard={aboard} stay={stay} casts={casts} background={scenery.background} light={scenery.light} />}</InScenery> : <><FrontRow /><Again of={unveils} />{s.now && <Decorates t={s.now} />}</>}
            {!unveils.covered && scenery?.full && scenery.editing && <FullArranging of={scenery} />}
          </Poster>
        )}
        {unveils.playing && <Unveiling t={s.now!} place={unveils.place} background={scenery?.background ?? null} light={s.light} things={scenery?.things ?? NONE} moods={moods} repeated={unveils.repeated} onDone={unveils.done} />}
        {/* Not drawn under the full screen, or popcorn would land on boxes nobody can see. */}
        {!scenery?.full && <main>
          {/* One piece, so a wide window keeps it all in the column under the picture. */}
          <div className="lead">
            {/* A night that's set is first under the picture, over the vote too, because it can't wait (the owner's choice, 29 December 2026, over staying with what comes after Watching now). */}
            {!scenery?.editing && <Begun />}
            {!scenery?.editing && nextNight(s) && <NextNight />}
            {!scenery?.editing && <VoteFirst />}
            <RacePrompt />
            {s.now ? <Watching t={s.now} pictured={!!scenery} /> : <Nothing />}
          </div>
          {scenery?.editing ? <Arranging of={scenery} unveils={unveils} /> : (
            <div className="rest">
              {!onCard(s) && <Tonight />}
              {/* With no night set there's nothing to be on time for, so asking for some waits down here. */}
              {onList(s).length > 0 && !s.coming.length && <NextNight />}
              <ComingUp />
              <Prompts />
              <AlsoOn />
            </div>
          )}
        </main>}
      </Page>
    </Tossing>
  );
}

const NONE: readonly Placed[] = [];
/** Whether what there is to start together already has a card up here, with its own way in. */
const onCard = (s: State) => !!s.together && (s.together.title.id === s.now?.id || s.coming.some((n) => n.begun && (n.instead ?? n.of).id === s.together!.title.id));
/** How full each box in the front row is: that person's answer for the next night. With no night coming up, they're all full. */
function useMoods() {
  const { s } = useApp(), answers = nextNight(s)?.answers ?? null;
  return (p: Person) => (answers ? moodFor(answers[p.id]) : "in");
}
/** The front row in its scenery, where somebody can be voted off the island (exile.tsx, scroll.tsx). */
function RidingRow({ aboard, stay, casts, background, light }: { aboard: ReadonlyMap<number, number>; stay: Stay | null; casts: Casts[] | null; background: BackgroundId; light: Light }) {
  const rides = useRide();
  return (
    <>
      <Chopper rides={rides} background={background} light={light} />
      <FrontRow aboard={aboard} casts={casts} rides={rides} stay={stay} />
      <Passing rides={rides} background={background} light={light} />
      <Scroll />
    </>
  );
}
/** Each box is that person's answer for the next night, the same as on its ticket, which says it in words. With no night coming up, they're all full. `aboard` is who's in the canoe (scenery.tsx), `stay` is whoever isn't in their place because of the lean-to (hut.tsx), and `casts` is where everyone's shadow goes at night by the fire. `full` is for a scene from History, which has nothing to do with the next night. */
export function FrontRow({ aboard, casts, full, rides, stay = null }: { aboard?: ReadonlyMap<number, number>; casts?: Casts[] | null; full?: boolean; rides?: Rides; stay?: Stay | null }) {
  const { s } = useApp(), moods = useMoods();
  return (
    <div className="seats">
      {s.people.map((p, i) => {
        const mood = full ? "in" : moods(p), off = rides?.now?.who === p.id ? rides.now : null, stays = stay?.who === p.id ? stay : null;
        // What's in their other hand would be under them.
        const box = <Sitting.Provider value={!!aboard?.has(i) && !off && !stays}><TossBox row="front" p={off ? ridden(p, off) : isAsleep(stays) ? { ...p, left: undefined, asleep: true } : p} mood={mood} size="100%" /></Sitting.Provider>;
        // Out on the water or in the lean-to nobody is in the canoe, and it doesn't move whoever has hold of the ladder.
        return <span key={p.id} className={aboard?.has(i) && !off?.far ? "aboard" : undefined} data-from={off?.held || off?.far || stays ? undefined : aboard?.get(i)}><ByFire casts={(!off && !stays && casts?.[i]) || null}>{aboard ? <Spot p={p} rides={rides}>{box}</Spot> : box}</ByFire></span>;
      })}
    </div>
  );
}

/** Everyone is in the living room over this. */
function Nothing() {
  const { s } = useApp();
  const alone = s.people.length === 1;
  // Until something has been on, there may still be people to come.
  const fresh = !s.history.length && !s.round;
  return (
    <div className="stack" style={{ gap: "1.5rem" }}>
      {alone && (
        <div className="stack">
          <p>You're the only one here. Send the invite link to your group chat so everyone else can join.</p>
          <Send text={`Join ${s.group.name}:`} path={s.group.inviteUrl} label="Send the invite link" main />
        </div>
      )}
      <div className="stack">
        <p>{s.aside.length ? "Nothing is pinned to the top." : "Nothing is on right now."}</p>
        <A href="/add?to=now" className={`btn${alone ? "" : " main"}`}>
          Add what you're watching or playing
        </A>
        {!alone && fresh && <Send text={`Join ${s.group.name}:`} path={s.group.inviteUrl} label="Invite someone else" />}
      </div>
    </div>
  );
}

function Watching({ t, pictured }: { t: Title; pictured: boolean }) {
  const { s, act, busy } = useApp();
  const [open, setOpen] = useState(false);
  const session = useSession(t);
  // While tonight's is still on, how far you got waits behind the button.
  const asking = !session && s.coming.some((n) => n.begun && !n.instead && n.of.id === t.id);
  const game = t.kind === "game";
  // Nothing to count for a movie or anything else that's one night: they did it or they didn't.
  const once = t.kind === "movie" || t.kind === "other";
  return (
    <div className="stack">
      <div className="tight">
        <span className="b">{game ? "Playing now" : t.kind === "other" ? "On now" : "Watching now"}</span>
        <A href={titlePath(t)} className="named"><Name most={2.2} first>{t.name}</Name></A>
      </div>
      <QuestionPrompts only="lead" />
      {/* Where they are with it, grouped in one card (the owner's choice, 27 December 2026, over labeled rows and three columns). */}
      <section className="going stack">
        {pictured && <Poster t={t}><Decorates t={t} /></Poster>}
        {/* The rest of what can be done with it is behind this, so it doesn't take up Now (the owner's choice, 27 December 2026, over rows under the card or a second button beside Update progress). */}
        <div className="head">
          <div className="tight">
            <h3>{kindText(t)}</h3>
            <div className="lines">
              <Where t={t} />
            </div>
          </div>
          <A href={titlePath(t)} className="btn round" aria-label={`Everything about ${t.name}`}><Icon d={ICONS.sliders} size={22} /></A>
        </div>
        <Fix t={t} />
        <Passed />
        <VotedOff />
        <div className="far stack">
          {!once && <div className="stack" style={{ gap: "0.5rem" }}>
            <span className="b">
              {game ? (t.watched === 1 ? "1 night so far" : `${t.watched} nights so far`) : nextEpisodeText(t)}
            </span>
            {t.episodes ? <Meter done={t.watched} of={t.episodes} aria-hidden /> : null}
          </div>}
          {session && <Join x={session} />}
          {asking || open ? (
            once ? <Once t={t} asking={asking} close={() => setOpen(false)} /> : <HowFar key={`${t.id}:${t.watched}`} t={t} asking={asking} close={() => setOpen(false)} />
          ) : (
            <button className="btn" onClick={() => setOpen(true)} disabled={busy}>
              {once ? "Finish or stop" : "Update progress"}
            </button>
          )}
          {open && !asking && once && <Sure {...stopping(t)} onYes={() => (setOpen(false), void act("/finish", { quit: true, title: t.id }))} />}
        </div>
      </section>
    </div>
  );
}

/** Who has the item that the weekly questions pass around. */
function Passed() {
  const { s } = useApp();
  // Once somebody has used the scroll, what they did with it is there instead (`VotedOff`).
  const holders = s.people.filter((p) => p.left && !p.spent);
  if (!holders.length) return null;
  const mine = holders.some((p) => p.id === s.me.id), item = holders[0].left!;
  const has = <span className="b">{listText(holders.map((p) => (p.id === s.me.id ? "You" : p.name)))} {holders.length > 1 || mine ? "have" : "has"} the {itemName(item)}</span>;
  return mine && item === "scroll" ? <div className="tight">{has}<span>Tap it in your hand to vote someone off the island</span></div> : has;
}

/** What has a night that has begun: something else than planned is asked about here, and so is anything that isn't pinned. */
function Begun() {
  const { s } = useApp();
  return s.coming.filter((n) => n.begun && (n.instead || n.of.id !== s.now?.id)).map((n) => (n.instead ? <DidYou key={n.id} n={n} /> : <Ask key={n.id} n={n} />));
}
function Ask({ n }: { n: Night }) {
  const t = n.of;
  const once = t.kind === "movie" || t.kind === "other";
  const session = useSession(t);
  const [open, setOpen] = useState(false);
  return (
    <div className="stack">
      <span className="h" style={{ fontSize: "1.45rem" }}>{title(t)}</span>
      {session && <Join x={session} />}
      {session && !open ? (
        <button className="btn" onClick={() => setOpen(true)}>{once ? "Finish or stop" : "Update progress"}</button>
      ) : once ? <Once t={t} asking close={() => {}} /> : <HowFar key={`${t.id}:${t.watched}`} t={t} asking close={() => {}} />}
    </div>
  );
}

/** For a movie or anything else that's one night. */
export function Once({ t, asking, close }: { t: Title; asking: boolean; close: () => void }) {
  const { act, busy } = useApp();
  return (
    <div className="note stack">
      {asking && <h2>Did you do {t.name}?</h2>}
      <div className="row">
        <button className="btn main" disabled={busy} onClick={() => void act("/finish", { title: t.id })}>{asking ? "Yes" : "We're done"}</button>
        {asking ? <button className="btn" disabled={busy} onClick={() => void act("/progress", { watched: t.watched, title: t.id })}>No, not yet</button> : <button className="btn" onClick={close}>Cancel</button>}
      </div>
    </div>
  );
}

export function HowFar({ t, asking, close }: { t: Title; asking: boolean; close: () => void }) {
  const { s, act, busy } = useApp();
  const game = t.kind === "game";
  const max = t.episodes ?? 999;
  const night = s.coming.find((n) => n.begun && !n.instead && n.of.id === t.id);
  const [n, setN] = useState(asking ? Math.min(max, t.watched + (game ? 1 : (night?.perNight ?? t.perNight))) : t.watched);
  const save = async (path: string, body: object = {}) => (await act(path, { ...body, title: t.id })) && close();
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

function NextNight() {
  const { s, act, busy } = useApp();
  const n = nextNight(s);
  if (!n) {
    if (s.nights.length) return null;
    return (
      <Ticket stub={<div className="tight"><span className="b">Next night</span><h2 className="huge">Not set yet</h2></div>}>
        <A href="/nights" className="btn main">
          Suggest some nights
        </A>
      </Ticket>
    );
  }
  /** The one after this for the same thing, and whether that thing is still on. */
  const then = s.coming.find((x) => x.id !== n.id && x.of.id === n.of.id && !x.instead && !x.begun), on = onList(s).some((t) => t.id === n.of.id);
  const mine = n.answers[s.me.id];
  const out = s.people.filter((p) => n.answers[p.id] === false);
  return (
    <Ticket
      stub={
        <div className="tight">
          <span className="b">Next night</span>
          <h2 className="huge">{dayText(n.on, s.today)}</h2>
          <div className="split">
            <span className="h" style={{ fontSize: "1.45rem" }}>{timeText(n.at)}</span>
            {n.what && <span>{n.what}</span>}
          </div>
          <span className="b">{title(n.instead ?? n.of)}</span>
        </div>
      }
    >
      <TossPeople mood={(p) => moodFor(n.answers[p.id])} word={(p) => (n.answers[p.id] === undefined ? "No answer" : n.answers[p.id] ? "In" : "Can't")} />
      <div className="row">
        <button className="btn" aria-pressed={mine === true} disabled={busy} onClick={() => void act(`/nights/${n.id}/rsvp`, { can: true })}>
          {mine === true ? "You're in" : "I'm in"}
        </button>
        <button className="btn" aria-pressed={mine === false} disabled={busy} onClick={() => void act(`/nights/${n.id}/rsvp`, { can: false })}>
          {mine === false ? "You can't make it" : "Can't make it"}
        </button>
      </div>
      <Guests night={n.id} on={n.on} at={n.at} guests={n.guests} url={n.guestUrl} what={title(n.instead ?? n.of)} begun={false} />
      {n.instead ? (
        <>
          <div className="lines">
            <Where t={n.instead} />
            {on && <span>{then ? `Then ${n.of.name} on ${dayText(then.on, s.today)} at ${timeText(then.at)}` : `${n.of.name} is on hold until the next night`}</span>}
          </div>
          <div className="bar">
            {on && <button className="link" disabled={busy} onClick={() => void act(`/nights/${n.id}/instead`, { title: null })}>Do {n.of.name} after all</button>}
            <A href={`/instead?night=${n.id}`} className="link">Pick something else</A>
          </div>
        </>
      ) : out.length > 0 && (
        <div className="stack">
          <A href={`/instead?night=${n.id}`} className="btn">Do something else that night</A>
          {!s.nights.length && <A href="/nights" className="btn">Suggest another night</A>}
        </div>
      )}
    </Ticket>
  );
}
/** How someone's box looks for an answer about a night. */
export const moodFor = (can: boolean | undefined): Mood => (can === undefined ? "wait" : can ? "in" : "out");

/** Over everything else about what it's for, since it's what people open this for when a night begins. */
function Tonight() {
  const { s, name } = useApp();
  return s.together && <Prompt href="/together" left={<Mark d={ICONS.play} />} {...togetherText(s.together, name)} />;
}
/** What's new about it, under its name. */
const newsText = (r: Release) => (r.season ? (r.state === "out" ? `All of season ${r.season} is out` : `Season ${r.season} has started`) : r.state === "early" ? "Out now in early access" : "Out now");

/** For someone who missed a night: the first thing they haven't seen that others talked during. After two weeks they've seen it or they won't. */
function CatchUp() {
  const { s } = useApp();
  const x = s.talked.find((x) => !x.done && daysBetween(x.on, s.today) <= 14);
  const t = x && titleIn(s, x.title);
  return t && <Prompt href={talkPath(t, x.episode)} left={<Mark d={ICONS.talk} />} head={x.episode ? `Catch up on episode ${x.episode}` : `Catch up on ${t.name}`} text="What everyone said shows up at the right minute" />;
}

/** For what you've finished, until the group starts the next one. */
function TalkAbout() {
  const { s } = useApp();
  const t = s.chat && titleIn(s, s.chat.title);
  if (!s.chat || !t) return null;
  const { episode, fresh } = s.chat;
  return <Prompt href={afterPath(t, episode)} left={<Mark d={ICONS.talk} />} head={`Talk about ${thing(t, episode)}`} text={fresh ? `${fresh} new ${fresh === 1 ? "message" : "messages"}` : undefined} />;
}

/** A vote that's waiting for you, or with nothing on, one you can start. */
function useVoteCard() {
  const { s, me } = useApp();
  const r = s.round, ideas = upForVote(s);
  return r?.state === "picking" && r.pickerId === s.me.id ? (
    <Prompt href="/vote" left={<Who people={[me]} />} head={r.remaining > 1 ? "You break the tie" : "It's your turn to pick"} text={forAfter(onlyOn(s), r.remaining > 1 ? `${r.remaining} came out even` : r.remaining ? "1 to choose from" : "Every idea was voted out")} />
  ) : r?.state === "voting" && !r.voted.includes(s.me.id) ? (
    <Unvoted voted={s.people.filter((p) => r.voted.includes(p.id))} />
  ) : !r && !s.now && ideas.length > 0 ? (
    <Prompt href="/vote" left={<Fan of={ideas} />} head="Vote on what's next" text={onShelf(ideas)} />
  ) : null;
}
/** Whether that vote was opened before it was due, so it waits with the other cards. */
const useEarly = () => {
  const { s } = useApp();
  return !!s.round && onList(s).length > 0 && onList(s).every((t) => votingEarly(t, t.watched));
};

/** Under the picture, after only a night that's set (the owner's choice, 28 December 2026, over staying among the cards, over being the main button, and over first of the cards).
 * One opened early stays with the cards (the owner's choice, 29 December 2026, over the same place), as does "Vote early" in `Prompts`. */
function VoteFirst() {
  const card = useVoteCard(), early = useEarly();
  return card && !early ? <section className="prompts">{card}</section> : null;
}
function Unvoted({ voted }: { voted: Person[] }) {
  const { s, me } = useApp();
  return <Prompt href="/vote" left={<Who people={voted.length ? voted : [me]} mood={voted.length ? "in" : "wait"} />} head="Vote on what's next" text={forAfter(onlyOn(s), voted.length ? have(voted, "voted") : "Takes about a minute")} />;
}
/** A card's lines about a vote, saying first what it's after when something is on. */
const forAfter = (now: Title | null, ...lines: string[]) => (now ? [`For after ${now.name}`, ...lines] : lines);
const onShelf = (ideas: Title[]) => (ideas.length === 1 ? "1 idea on the shelf" : `${ideas.length} ideas on the shelf`);
const have = (people: Person[], what: string) => `${listText(people.map((p) => p.name))} ${people.length === 1 ? "has" : "have"} ${what}`;

/** What's waiting for you, most pressing first. */
function Prompts() {
  const { s, name, me, person } = useApp();
  const r = s.round;
  const mine = s.shelf.some((t) => t.addedBy === s.me.id);
  const adders = s.people.filter((p) => p.id !== s.me.id && s.shelf.some((t) => t.addedBy === p.id));
  const fresh = s.releases.find((x) => isNews(x, s.today));
  // Halfway through is soon enough to think about it. There's no telling how far along a game is.
  const early = !s.now?.episodes || halfway(s.now, s.now.watched);
  const voted = r?.state === "voting" ? s.people.filter((p) => r.voted.includes(p.id)) : [];
  const unvoted = r?.state === "voting" && !r.voted.includes(s.me.id);
  const myTurn = r?.state === "picking" && r.pickerId === s.me.id;
  const picker = r && person(r.pickerId);
  const ideas = upForVote(s);
  const home = useHome();
  const voteCard = useVoteCard(), earlyVote = useEarly();
  const waitingOn = s.people.filter((p) => !s.answered.includes(p.id));
  return (
    <section className="prompts">
      {!s.me.email && <Prompt href="/settings/name" left={<Mark d={ICONS.mail} />} head="Add your email" text="You'll sign in with it on your other devices" />}
      {s.toRate && <ShowPrompt t={s.toRate} href={`/finale/${s.toRate.id}`} head={`Rate ${s.toRate.name}`} text="See what everyone else thought" />}
      {s.drawings.map((d) => <Prompt key={d.title} href={`/drawings/${d.title}`} left={<Mark d={ICONS.star} />} head={`Ask for art for ${d.name}`} text={d.missing.length === 1 ? `Missing: ${DRAWINGS[d.missing[0]][0].toLowerCase()}` : `${d.missing.length} pieces are missing`} />)}
      <CatchUp />
      <TalkAbout />
      <QuestionPrompts only="rest" />
      {earlyVote && voteCard}
      {s.nights.length > 0 && (
        <Prompt
          href="/nights"
          left={waitingOn.length ? <Who people={waitingOn} mood="wait" /> : <Mark d={ICONS.moon} />}
          head={s.answered.includes(s.me.id) ? "See which nights work" : "Say which nights you can make"}
          text={waitingOn.length ? `Waiting for ${listText(waitingOn.map((p) => (p.id === s.me.id ? "you" : p.name)))}` : "No night works for everyone yet"}
        />
      )}
      {r?.state === "voting" && !unvoted && <Prompt href="/vote" left={<Who people={voted} />} head="You've voted" text={forAfter(onlyOn(s), `${voted.length} of ${s.people.length} have voted`)} />}
      {r?.state === "picking" && !myTurn && picker && <Prompt href="/vote" left={<Who people={[picker]} />} head={`${picker.name} is ${r.remaining > 1 ? "breaking the tie" : "picking what's next"}`} text={forAfter(onlyOn(s))} />}
      {r?.state === "picked" && r.picked && <ShowPrompt t={r.picked} href="/vote" head={`Next: ${title(r.picked)}`} text={r.byVote ? "Won the vote" : r.pickerId === s.me.id ? "Your pick" : `${name(r.pickerId)}'s pick`} />}
      {fresh && <ShowPrompt t={fresh} href="/new" head={fresh.name} text={newsText(fresh)} />}
      {!mine && <Prompt href="/add?to=shelf" left={adders.length ? <Who people={adders} /> : <Mark d={ICONS.plus} />} head="Suggest what to watch or play next" text={adders.length ? have(adders, "suggested something") : undefined} />}
      {!r && s.now && early && ideas.length > 0 && <Prompt href="/vote" left={<Fan of={ideas} />} head="Vote early" text={s.now.kind === "show" ? "Voting opens automatically when there's one night left" : onShelf(ideas)} />}
      {!s.history.length && <Prompt href="/paste" left={<Mark d={ICONS.history} />} head="Add shows and games you've finished" text="Hear about new seasons and sequels" />}
      {!s.group.services[me.household] && <Prompt href="/services" left={<Mark d={ICONS.now} />} head="Which streaming services do you have?" text="So the group knows what you can watch" />}
    </section>
  );
}
