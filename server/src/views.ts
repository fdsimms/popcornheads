import { NO_CALENDAR, busyOn, myCalendar } from "./busy.ts";
import type { Ctx } from "./context.ts";
import { askedNights, hasBegun, everyone, thereOn } from "./context.ts";
import { canEnd, lastTime, optionIds, passTo, votesIn, wayBack, whoVoted } from "./actions.ts";
import { colorsOf } from "./pictures.ts";
import { prizesFor, seenOn, seenUsing, setsFor } from "./prizes.ts";
import { hasPush } from "./push.ts";
import { questionsFor } from "./questions.ts";
import { exileOn, isSpent } from "./exile.ts";
import { type Held, drawings, fill, heldBy, isKeeper, itemOf, noArt, remind, weeklySetup } from "./weekly.ts";
import { itemOn } from "../../shared/weekly.ts";
import { invited } from "./guests.ts";
import { wantsFor } from "./wanted.ts";
import { type NightRow, type PersonRow, type ReleaseRow, type RoundRow, type TitleRow, answersTo, copiesOf, fromApp, getNow, getRound, getTitle, guestsOf, hitsOn, isOut, nightsIn, outfitsOf, suggestionsOf, pastGuests, perNightOn, playsOnOf, servicesOf, titlesIn, whatOn } from "./rows.ts";
import { canRace } from "./race.ts";
import { lightOn, sceneOf, sceneryOn } from "./scenery.ts";
import { stickersOn } from "./stickers.ts";
import { unveilOn } from "./unveil.ts";
import { dayIn, instantOf } from "./time.ts";
import { cantMakeIt, lastTonight, playOf, tonight } from "./together.ts";
import type { Reading } from "./hearing.ts";
import { type On, doneIn, placesIn, whoIsDone } from "./places.ts";
import { editsIn, previewsIn, guessesIn, lately, linesIn, reactionsIn, talked } from "./talk.ts";
import type { GuestView, Live, Night, Past, Person, Release, Round, State, Title, Visit } from "../../shared/types.ts";
import { addDays, countVotes, fullName, nextPicker, gameNights, topOf } from "../../shared/rules.ts";
import { type Line, heard, lostTrack, nextIn } from "../../shared/talk.ts";

// Everything one person sees. Three things stay hidden here and nowhere else: how anyone else voted (only counts go out, only once
// the voting is over and only to whoever is picking), other people's ratings until you've given your own, with what they say about it and
// their favorite episodes, and what's been said about a minute your TV hasn't got to. What a question gives away is up to `questionsFor` (questions.ts), and who's wearing a prize for one to
// `seenOn` (prizes.ts), and what a suggestion of something to wear does to `wantsFor` (wanted.ts). A guest only sees the night they're here for (`guestState`).

/** Worked out once for each answer, since everyone's box is in it many times over. */
const holding = new WeakMap<Ctx, Map<string, Held>>();
function held(ctx: Ctx, id: string) {
  let all = holding.get(ctx);
  if (!all) holding.set(ctx, (all = heldBy(ctx)));
  return all.get(id);
}
const personView = (ctx: Ctx, p: PersonRow): Person => {
  const left = held(ctx, p.id);
  return { id: p.id, name: p.name, household: p.household, box: p.box, outfit: seenOn(ctx, p), hasEmail: !!p.email, ...(left ? { left: left.item, ...(isSpent(ctx, left, p.id) ? { spent: true as const } : {}) } : {}) };
};

/**
 * One that's waiting for more of it: somebody took a break, or there's a day or month to come when it's back and no other season of it is
 * still to watch. Once that day comes it's simply on again.
 */
function onHiatus(ctx: Ctx, t: TitleRow) {
  if (t.status !== "aside") return false;
  const out = t.back_on?.length === 10 && t.back_on <= ctx.today;
  // A break from something that's on every week goes on when the next episode comes out.
  if (t.on_break && (!out || t.back_weekly)) return true;
  if (out) return false;
  if (!t.back_on || t.back_on < ctx.today.slice(0, 7)) return false;
  const seasons = ctx.db
    .prepare("SELECT * FROM titles WHERE group_id = ? AND id <> ? AND kind = 'show' AND status IN ('shelf', 'picked', 'now', 'aside') AND (CASE WHEN ? IS NULL THEN lower(name) = lower(?) ELSE source_id = ? END)")
    .all(ctx.group.id, t.id, t.source_id, t.name, t.source_id) as unknown as TitleRow[];
  return !seasons.some((x) => isOut(x, ctx.today));
}

/** What it passes around, when that's more than its name says. */
const passedOn = (ctx: Ctx, t: TitleRow) => { const item = itemOf(ctx, t); return item === itemOn(t) ? {} : { item }; };
const titleView = (ctx: Ctx, t: TitleRow): Title => ({
  id: t.id,
  kind: t.kind,
  name: t.name,
  season: t.season,
  // Two shows can have the same name, so that's only for one that was typed in.
  show: t.kind !== "show" ? null : t.source_id ? `${t.source}:${t.source_id}` : t.name.toLowerCase(),
  episodes: t.episodes,
  perNight: t.per_night,
  nights: t.nights ?? (t.kind === "show" && t.episodes ? Math.ceil(t.episodes / t.per_night) : null),
  hours: t.kind === "game" ? t.hours : null,
  whereOn: t.where_on,
  art: t.art,
  wide: t.wide,
  colors: colorsOf(ctx.db, t.art),
  ...(t.weekly ? { weekly: weeklySetup(t)! } : {}),
  ...passedOn(ctx, t),
  addedBy: t.added_by,
  why: t.why,
  fromApp: !t.added_by && fromApp(ctx.db, t.id),
  watched: t.watched,
  back: t.status === "aside" && t.back_on && !(t.on_break && t.back_on <= ctx.today && t.back_on.length === 10) && (t.back_on.length === 10 || t.back_on >= ctx.today.slice(0, 7)) ? t.back_on : null,
  hasAbout: t.source !== null,
  ...(onHiatus(ctx, t) ? { hiatus: true as const } : {}),
  addedOn: dayIn(ctx.group.tz, new Date(t.created_at)),
  notOut: t.status === "shelf" && !isOut(t, ctx.today) ? { on: t.out_on } : null,
  // Who has a game stops mattering once it's finished.
  copies: t.kind === "game" && !t.finished_on ? copiesOf(ctx.db, t.id) : {},
});

/** For what a guest is sent too, and for what everyone gets the same of, so it says nothing about whose idea it was, who has what, or what somebody may not have seen. */
const plainTitle = (ctx: Ctx, t: TitleRow): Title => ({ ...titleView(ctx, t), addedBy: null, why: "", fromApp: false, copies: {}, weekly: undefined, item: undefined });

function nightView(ctx: Ctx, n: NightRow, webUrl: string): Night {
  const t = getTitle(ctx.db, ctx.group.id, n.title_id)!;
  const instead = getTitle(ctx.db, ctx.group.id, n.instead_id);
  return {
    id: n.id,
    of: titleView(ctx, t),
    on: n.on_date,
    at: n.at_time,
    // Once they've said how far they got, that has moved on to the next ones.
    what: instead || n.state === "done" ? "" : whatOn(t, n),
    perNight: perNightOn(t, n),
    answers: answersTo(ctx.db, n.id),
    begun: hasBegun(ctx, n),
    instead: instead ? titleView(ctx, instead) : null,
    guests: guestsOf(ctx.db, n.id).map((p) => personView(ctx, p)),
    guestUrl: n.guest_code && `${webUrl}/guest/${n.guest_code}`,
    busy: busyOn(ctx, everyone(ctx), n.on_date, n.at_time),
  };
}
/** A night as a guest sees it, whether they've joined yet or not. */
function visitView(ctx: Ctx, n: NightRow): Visit {
  const t = getTitle(ctx.db, ctx.group.id, n.instead_id) ?? getTitle(ctx.db, ctx.group.id, n.title_id)!;
  return { title: plainTitle(ctx, t), night: { ...nightView(ctx, n, ""), of: plainTitle(ctx, t), instead: null, guestUrl: null, busy: [] }, startsAt: instantOf(n.on_date, n.at_time, ctx.group.tz).getTime() };
}

function roundView(ctx: Ctx, r: RoundRow): Round {
  const ids = optionIds(ctx, r.id);
  const titles = new Map(ids.map((id) => [id, titleView(ctx, getTitle(ctx.db, ctx.group.id, id)!)]));
  const votes = votesIn(ctx, r.id);
  const none = { left: [], vetoed: [], dropped: [] };
  const counted = r.state === "voting" ? none : countVotes(ids, votes);
  const { left, vetoed, dropped } = r.picker_id === ctx.me?.id ? counted : none;
  const name = (id: string) => fullName(titles.get(id)!);
  return {
    id: r.id,
    state: r.state as Round["state"],
    options: [...titles.values()],
    mine: Object.fromEntries(votes.filter((v) => v.personId === ctx.me?.id).map((v) => [v.titleId, v.vote])),
    voted: whoVoted(ctx, r.id),
    pickerId: r.picker_id,
    canEnd: canEnd(ctx, r),
    passTo: passTo(ctx, r),
    ...(r.by_vote ? { byVote: true } : {}),
    remaining: topOf(counted.left).length,
    left: topOf(left).map((l) => ({ title: titles.get(l.id)!, wants: l.wants, nos: l.nos })),
    vetoed: vetoed.map(name),
    dropped: dropped.map(name),
    picked: r.picked_id ? titleView(ctx, getTitle(ctx.db, ctx.group.id, r.picked_id)!) : null,
  };
}

const ratingsOf = (ctx: Ctx, titleId: string) =>
  ctx.db.prepare("SELECT person_id AS who, stars, line, hearts FROM ratings WHERE title_id = ?").all(titleId) as { who: string; stars: number; line: string; hearts: string }[];

/** Who couldn't make the night it was done instead of what was on. */
const missedBy = (ctx: Ctx, t: TitleRow) =>
  (ctx.db.prepare("SELECT a.person_id FROM night_answers a JOIN nights n ON n.id = a.night_id WHERE n.instead_id = ? AND n.state = 'done' AND a.can = 0").all(t.id) as { person_id: string }[]).map((a) => a.person_id);

function pastView(ctx: Ctx, t: TitleRow): Past {
  const all = ratingsOf(ctx, t.id), way = wayBack(ctx, t);
  const told = all.some((r) => r.who === ctx.me?.id) ? all : [];
  const hearts = told.map((r) => [r.who, JSON.parse(r.hearts) as number[]] as const).filter(([, episodes]) => episodes.length);
  return {
    title: titleView(ctx, t),
    finishedOn: t.finished_on,
    addedBy: t.added_by,
    ratings: Object.fromEntries(told.map((r) => [r.who, r.stars])),
    lines: Object.fromEntries(told.filter((r) => r.line).map((r) => [r.who, r.line])),
    hearts: Object.fromEntries(hearts),
    favorites: Object.fromEntries(hearts.map(([who, [first]]) => [who, first])),
    rated: all.length,
    quit: t.status === "quit",
    putBack: way && { watched: way.was.watched, next: way.next?.name ?? null },
    missed: missedBy(ctx, t),
    scene: sceneOf(ctx, t),
  };
}

function releaseView(ctx: Ctx, r: ReleaseRow): Release {
  const after = r.after_id ? pastView(ctx, getTitle(ctx.db, ctx.group.id, r.after_id)!) : null;
  const stars = Object.values(after?.ratings ?? {});
  return {
    id: r.id,
    kind: r.kind,
    name: r.name,
    season: r.season,
    art: r.art,
    wide: r.wide,
    colors: colorsOf(ctx.db, r.art),
    state: r.state,
    startOn: r.start_on,
    endOn: r.end_on,
    endGuessed: !!r.end_guessed,
    episodes: r.episodes,
    whereOn: r.where_on,
    when: r.ready_when,
    maybe: !!r.maybe,
    onShelf: !!r.title_id,
    liked: stars.length ? [Math.min(...stars), Math.max(...stars)] : null,
    after: r.after_id,
  };
}

/** The same for everyone who's there, whoever is asking. A guest whose night is another one gets nothing (`tonight`). */
export function liveFor(ctx: Ctx, here: string[]): Live {
  const on = tonight(ctx);
  const there = on && thereOn(ctx, on.night.id).map((p) => p.id);
  return {
    sentAt: ctx.now.getTime(),
    together: on && {
      ...playOf(ctx, on),
      night: on.night.id,
      title: plainTitle(ctx, on.title),
      guests: guestsOf(ctx.db, on.night.id).map((p) => personView(ctx, p)),
      here: here.filter((id) => there!.includes(id)),
      out: cantMakeIt(ctx, on.night),
      ownCountdown: !!ctx.group.own_countdown,
      last: lastTonight(on),
    },
  };
}

/** Somebody can have used a prize that I can't know they've won yet, so I see them use what I see in their hand instead. With nothing there, I don't hear of it. */
function asSeen(ctx: Ctx, lines: Line[]): Line[] {
  if (!lines.some((l) => l.used)) return lines;
  const people = new Map([...everyone(ctx), ...pastGuests(ctx.db, ctx.group.id)].map((p) => [p.id, p]));
  return lines.flatMap((l) => {
    const p = people.get(l.by), used = l.used && p ? seenUsing(ctx, p, l.used) : l.used;
    return used === "none" ? [] : used ? [{ ...l, used }] : [l];
  });
}
const soonest = (...times: (number | null)[]) => times.reduce((a, b) => (a === null ? b : b === null ? a : Math.min(a, b)), null);
/** What someone can hear of a talk now. Nothing in it says that there's more: that someone said something is a clue that something happens. */
export function talkFor(ctx: Ctx, on: On): Reading {
  const me = ctx.me!.id;
  const now = ctx.now.getTime();
  const places = placesIn(ctx.db, on);
  const p = places.get(me) ?? null;
  const finished = whoIsDone(ctx, on, places);
  const done = finished.includes(me);
  const all = linesIn(ctx, on);
  const reactions = reactionsIn(ctx, on);
  const edits = editsIn(ctx, on);
  const previews = previewsIn(ctx, on);
  const guesses = guessesIn(ctx, on);
  // A TV that has got to the end is sent as if it's beside mine. That somebody else is through with it says how long it is, to whoever isn't.
  const beside = p && !p.alone && !done ? { position: p.position, startsAt: p.startsAt ?? now } : null;
  return {
    talk: {
      title: plainTitle(ctx, on.title),
      episode: on.episode,
      place: p && { position: p.position, startsAt: p.startsAt, alone: p.alone },
      lost: !!p && lostTrack(p, now),
      done,
      tvs: Object.fromEntries([...places].flatMap(([id, x]) => {
        const tv = x.seen ? beside : { position: x.position, startsAt: x.startsAt };
        return id === me || x.alone || !tv ? [] : [[id, tv]];
      })),
      lines: asSeen(ctx, heard(all, me, p, done, now)),
      reactions: heard(reactions, me, p, done, now),
      edits: heard(edits, me, p, done, now),
      previews: heard(previews, me, p, done, now),
      guesses: done ? guesses : me in guesses ? { [me]: guesses[me] } : {},
      sealed: Object.keys(guesses),
      // For the same reason.
      finished: done ? finished : [],
    },
    next: soonest(nextIn([...all, ...reactions, ...edits], me, p, done, now), doneIn(ctx, on, places)),
    ids: [...all, ...reactions, ...edits, ...previews].map((x) => x.id),
  };
}

/** What a night's link shows whoever opens it. `who` is who their phone says they are, if it knows. */
export function guestView(db: Ctx["db"], code: string, who: PersonRow | undefined, now: Date): GuestView {
  const { ctx, night, state, back } = invited(db, code, who, now);
  const group = ctx.group.name;
  if (state !== "open") return { state, group };
  const joined = (p: PersonRow) => {
    const { id, name, household, box, outfit } = personView(ctx, p);
    return { id, name, household, box, outfit };
  };
  return { state, group, today: ctx.today, visit: visitView(ctx, night), people: thereOn(ctx, night.id).map(joined), back: back && joined(back) };
}

/** What this server can do, by what it was set up with: what can be sent in the chat besides words and photos, and where notifications can go. */
type Can = Pick<State, "gifs" | "videos" | "pushKey" | "pushApp">;
/** All that a guest sees. It's every field, so that something new has to be thought about here before it reaches one. */
function guestState(ctx: Ctx, here: string[], can: Can): State {
  const n = ctx.visit!;
  return {
    ...liveFor(ctx, here),
    me: { id: ctx.me!.id, email: "", emails: false, pushOn: false, pings: { replies: false, after: false }, outfits: [] },
    visit: visitView(ctx, n),
    group: { name: ctx.group.name, tz: ctx.group.tz, inviteUrl: "", calendarUrl: "", services: [], playsOn: [], nightMinutes: ctx.group.night_minutes, ownCountdown: !!ctx.group.own_countdown },
    // Whether somebody has given an email is only for the group, which can help them back in.
    people: everyone(ctx).map((p) => ({ ...personView(ctx, p), hasEmail: true })),
    guests: guestsOf(ctx.db, n.id).map((p) => personView(ctx, p)),
    today: ctx.today,
    talked: talked(ctx),
    now: null, aside: [], night: null, after: null, coming: [], nights: [], nightTime: "", calendar: NO_CALENDAR, answered: [], shelf: [], releases: [], suggestions: [], round: null, nextPickerId: "", toRate: null, hits: [], history: [], chat: null, questions: [], later: [], sets: setsFor(ctx), scenery: null, stickers: {}, light: lightOn(ctx), unveil: null, exile: null, prizes: [], wants: { drawer: null, show: null, list: [], later: [] }, atRiver: [], card: null, ...can, pushKey: null, pushApp: false, checkedAt: null, drawings: [], noArt: [], keeper: false,
  };
}

export function stateFor(ctx: Ctx, webUrl: string, here: string[], card: string | null, atRiver: string[], can: Can): State {
  if (ctx.visit) return guestState(ctx, here, can);
  const { db, group } = ctx;
  const me = ctx.me!;
  // What the calendar has brought around since anyone last looked.
  fill(ctx);
  remind(ctx);
  const now = getNow(db, group.id);
  const round = getRound(db, group.id);
  const asked = askedNights(ctx);
  const answers = asked.map((n) => answersTo(db, n.id));
  const past = (db.prepare("SELECT * FROM titles WHERE group_id = ? AND status IN ('done', 'quit') ORDER BY IFNULL(finished_on, '') DESC, created_at DESC, rowid DESC").all(group.id) as unknown as TitleRow[]).map((t) => pastView(ctx, t));
  // Only something finished while they were using this, not the years they typed in at the start.
  const since = addDays(ctx.today, -60);
  const unrated = past.find((p) => p.finishedOn && p.finishedOn >= since && !p.quit && !p.missed.includes(me.id) && !(me.id in p.ratings));
  const releases = db.prepare("SELECT * FROM releases WHERE group_id = ? AND hidden = 0").all(group.id) as unknown as ReleaseRow[];
  const set = nightsIn(db, group.id, "set").map((n) => nightView(ctx, n, webUrl));
  return {
    ...liveFor(ctx, here),
    me: { id: me.id, email: me.email, emails: !!me.emails, pushOn: hasPush(db, me.id), pings: { replies: !!me.ping_replies, after: !!me.ping_after }, outfits: outfitsOf(db, me) },
    visit: null,
    group: {
      name: group.name,
      tz: group.tz,
      inviteUrl: `${webUrl}/join/${group.invite_code}`,
      calendarUrl: `${webUrl}/calendar/${group.calendar_key}.ics`,
      services: servicesOf(group),
      playsOn: playsOnOf(group),
      nightMinutes: group.night_minutes,
      ownCountdown: !!group.own_countdown,
    },
    people: everyone(ctx).map((p) => personView(ctx, p)),
    guests: pastGuests(db, group.id).map((p) => personView(ctx, p)),
    today: ctx.today,
    now: now ? titleView(ctx, now) : null,
    aside: titlesIn(db, group.id, "aside").map((t) => titleView(ctx, t)),
    night: set[0] ?? null,
    after: set[1] ?? null,
    coming: set,
    nights: asked.map((n) => nightView(ctx, n, webUrl)),
    nightTime: lastTime(ctx),
    calendar: myCalendar(ctx),
    answered: asked.length ? everyone(ctx).filter((p) => answers.every((a) => p.id in a)).map((p) => p.id) : [],
    shelf: titlesIn(db, group.id, "shelf").map((t) => titleView(ctx, t)),
    releases: releases.map((r) => releaseView(ctx, r)).sort((a, b) => (a.startOn ?? "9").localeCompare(b.startOn ?? "9") || a.name.localeCompare(b.name)),
    suggestions: suggestionsOf(db, group.id).map((x) => ({
      id: x.id, kind: x.kind, name: x.name, art: x.art, wide: x.wide, colors: colorsOf(db, x.art), whereOn: x.where_on,
      hours: x.kind === "movie" ? x.hours : null,
      nights: x.kind === "game" && x.hours ? gameNights(x.hours, group.night_minutes) : null,
      because: x.after_name,
      after: x.after_id,
    })),
    round: round ? roundView(ctx, round) : null,
    nextPickerId: nextPicker(everyone(ctx), group.last_picker_id).id,
    toRate: unrated?.title ?? null,
    hits: hitsOn(db, me.id).map((h) => ({ id: h.id, from: h.from_id, pieces: h.pieces })),
    history: past,
    talked: talked(ctx),
    chat: lately(ctx),
    ...questionsFor(ctx),
    drawings: isKeeper(ctx, me.id) ? drawings(ctx) : [],
    noArt: isKeeper(ctx, me.id) ? noArt(ctx) : [],
    keeper: isKeeper(ctx, me.id),
    sets: setsFor(ctx),
    scenery: sceneryOn(ctx),
    stickers: stickersOn(ctx),
    light: lightOn(ctx),
    unveil: unveilOn(ctx),
    exile: exileOn(ctx),
    atRiver: canRace(ctx) ? atRiver : [],
    prizes: prizesFor(ctx),
    wants: wantsFor(ctx),
    card,
    ...can,
    checkedAt: group.checked_at,
  };
}
