import type { Ctx } from "./context.ts";
import { askedNights, hasBegun, everyone } from "./context.ts";
import { lastTime, optionIds, votesIn, whoVoted } from "./actions.ts";
import { colorsOf } from "./pictures.ts";
import { devicesOf } from "./push.ts";
import { type NightRow, type ReleaseRow, type RoundRow, type TitleRow, answersTo, copiesOf, fromApp, getNow, getPeople, getRound, getTitle, hitsOn, nightsIn, outfitsOf, perNightOn, playsOnOf, servicesOf, titlesIn, whatOn } from "./rows.ts";
import { cantMakeIt, playOf, tonight } from "./together.ts";
import type { Reading } from "./hearing.ts";
import { type On, placesIn } from "./places.ts";
import { doneWith, guessesIn, linesIn, reactionsIn, talked } from "./talk.ts";
import type { Live, Night, Past, Release, Round, State, Title } from "../../shared/types.ts";
import { savedOutfit } from "../../shared/outfit.ts";
import { addDays, countVotes, fullName, nextPicker } from "../../shared/rules.ts";
import { heard, lostTrack, nextIn } from "../../shared/talk.ts";

// Everything one person sees. Three things stay hidden here and nowhere else: how anyone else voted (only counts go out, only once
// the voting is over and only to whoever is picking), other people's ratings until you've given your own, and what's been said about a
// minute your TV hasn't got to.

const titleView = (ctx: Ctx, t: TitleRow): Title => ({
  id: t.id,
  kind: t.kind,
  name: t.name,
  season: t.season,
  episodes: t.episodes,
  perNight: t.per_night,
  nights: t.nights ?? (t.kind === "show" && t.episodes ? Math.ceil(t.episodes / t.per_night) : null),
  hours: t.kind === "game" ? t.hours : null,
  whereOn: t.where_on,
  art: t.art,
  wide: t.wide,
  colors: colorsOf(ctx.db, t.art),
  addedBy: t.added_by,
  fromApp: !t.added_by && fromApp(ctx.db, t.id),
  watched: t.watched,
  hasAbout: t.source !== null,
  // Who has a game stops mattering once it's finished.
  copies: t.kind === "game" && !t.finished_on ? copiesOf(ctx.db, t.id) : {},
});

function nightView(ctx: Ctx, n: NightRow): Night {
  const t = getTitle(ctx.db, ctx.group.id, n.title_id)!;
  const instead = getTitle(ctx.db, ctx.group.id, n.instead_id);
  return {
    id: n.id,
    on: n.on_date,
    at: n.at_time,
    what: instead ? "" : whatOn(t, n),
    perNight: perNightOn(t, n),
    answers: answersTo(ctx.db, n.id),
    begun: hasBegun(ctx, n),
    instead: instead ? titleView(ctx, instead) : null,
  };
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
    remaining: counted.left.length,
    left: left.map((l) => ({ title: titles.get(l.id)!, wants: l.wants, nos: l.nos })),
    vetoed: vetoed.map(name),
    dropped: dropped.map(name),
    picked: r.picked_id ? titleView(ctx, getTitle(ctx.db, ctx.group.id, r.picked_id)!) : null,
  };
}

const ratingsOf = (ctx: Ctx, titleId: string) =>
  Object.fromEntries((ctx.db.prepare("SELECT person_id, stars FROM ratings WHERE title_id = ?").all(titleId) as { person_id: string; stars: number }[]).map((r) => [r.person_id, r.stars]));

/** Who couldn't make the night it was done instead of what was on. */
const missedBy = (ctx: Ctx, t: TitleRow) =>
  (ctx.db.prepare("SELECT a.person_id FROM night_answers a JOIN nights n ON n.id = a.night_id WHERE n.instead_id = ? AND n.state = 'done' AND a.can = 0").all(t.id) as { person_id: string }[]).map((a) => a.person_id);

function pastView(ctx: Ctx, t: TitleRow): Past {
  const all = ratingsOf(ctx, t.id);
  const mine = ctx.me && ctx.me.id in all;
  return { title: titleView(ctx, t), finishedOn: t.finished_on, addedBy: t.added_by, ratings: mine ? all : {}, rated: Object.keys(all).length, quit: t.status === "quit", missed: missedBy(ctx, t) };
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
  };
}

/** The same for everyone in the group, whoever is asking. */
export function liveFor(ctx: Ctx, here: string[]): Live {
  const on = tonight(ctx);
  return { sentAt: ctx.now.getTime(), together: on && { ...playOf(ctx, on), title: titleView(ctx, on.title), here, out: cantMakeIt(ctx, on.night), ownCountdown: !!ctx.group.own_countdown } };
}

/** What someone can hear of a talk now. Nothing in it says that there's more: that someone said something is a clue that something happens. */
export function talkFor(ctx: Ctx, on: On): Reading {
  const me = ctx.me!.id;
  const now = ctx.now.getTime();
  const places = placesIn(ctx.db, on);
  const p = places.get(me) ?? null;
  const done = doneWith(ctx, on, places);
  const all = linesIn(ctx, on);
  const reactions = reactionsIn(ctx, on);
  const guesses = guessesIn(ctx, on);
  return {
    talk: {
      title: titleView(ctx, on.title),
      episode: on.episode,
      place: p && { position: p.position, startsAt: p.startsAt, alone: p.alone },
      lost: !!p && lostTrack(p, now),
      done,
      tvs: Object.fromEntries([...places].filter(([id, x]) => id !== me && !x.alone && !x.seen).map(([id, x]) => [id, { position: x.position, startsAt: x.startsAt }])),
      lines: heard(all, me, p, done, now),
      reactions: heard(reactions, me, p, done, now),
      guesses: done ? guesses : me in guesses ? { [me]: guesses[me] } : {},
      sealed: Object.keys(guesses),
    },
    next: nextIn([...all, ...reactions], me, p, done, now),
    ids: [...all, ...reactions].map((x) => x.id),
  };
}

export function stateFor(ctx: Ctx, webUrl: string, pushKey: string | null, here: string[]): State {
  const { db, group } = ctx;
  const me = ctx.me!;
  const now = getNow(db, group.id);
  const round = getRound(db, group.id);
  const asked = askedNights(ctx);
  const answers = asked.map((n) => answersTo(db, n.id));
  const past = (db.prepare("SELECT * FROM titles WHERE group_id = ? AND status IN ('done', 'quit') ORDER BY IFNULL(finished_on, '') DESC, created_at DESC, rowid DESC").all(group.id) as unknown as TitleRow[]).map((t) => pastView(ctx, t));
  // Only something finished while they were using this, not the years they typed in at the start.
  const since = addDays(ctx.today, -60);
  const unrated = past.find((p) => p.finishedOn && p.finishedOn >= since && !p.quit && !p.missed.includes(me.id) && !(me.id in p.ratings));
  const releases = db.prepare("SELECT * FROM releases WHERE group_id = ? AND hidden = 0").all(group.id) as unknown as ReleaseRow[];
  const set = nightsIn(db, group.id, "set").map((n) => nightView(ctx, n));
  return {
    ...liveFor(ctx, here),
    me: { id: me.id, email: me.email, emails: !!me.emails, pushOn: devicesOf(db, me.id).length > 0, outfits: outfitsOf(db, me) },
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
    people: getPeople(db, group.id).map((p) => ({ id: p.id, name: p.name, household: p.household, box: p.box, outfit: savedOutfit(p.outfit, p.box), hasEmail: !!p.email })),
    today: ctx.today,
    now: now ? titleView(ctx, now) : null,
    night: set[0] ?? null,
    after: set[1] ?? null,
    nights: asked.map((n) => nightView(ctx, n)),
    nightTime: lastTime(ctx),
    answered: asked.length ? everyone(ctx).filter((p) => answers.every((a) => p.id in a)).map((p) => p.id) : [],
    shelf: titlesIn(db, group.id, "shelf").map((t) => titleView(ctx, t)),
    releases: releases.map((r) => releaseView(ctx, r)).sort((a, b) => (a.startOn ?? "9").localeCompare(b.startOn ?? "9") || a.name.localeCompare(b.name)),
    round: round ? roundView(ctx, round) : null,
    nextPickerId: nextPicker(everyone(ctx), group.last_picker_id).id,
    toRate: unrated?.title ?? null,
    hits: hitsOn(db, me.id).map((h) => ({ id: h.id, from: h.from_id, pieces: h.pieces })),
    history: past,
    talked: talked(ctx),
    pushKey,
    checkedAt: group.checked_at,
  };
}
