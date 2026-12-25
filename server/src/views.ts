import type { Ctx } from "./context.ts";
import { joined } from "./context.ts";
import { optionIds, votesIn, whoVoted } from "./actions.ts";
import { devicesOf } from "./push.ts";
import { type NightRow, type ReleaseRow, type RoundRow, type TitleRow, answersTo, getNow, getPeople, getRound, getTitle, nightsIn, titlesIn } from "./rows.ts";
import { instantOf } from "./time.ts";
import type { Night, Past, Release, Round, State, Title } from "../../shared/types.ts";
import { countVotes, episodesText, fullName, nextPicker } from "../../shared/rules.ts";

// Everything one person sees. Two things stay hidden here and nowhere else: how anyone else voted (only counts go out, only once
// the voting is over and only to whoever is picking), and other people's ratings until you've given your own.

const titleView = (t: TitleRow): Title => ({
  id: t.id,
  kind: t.kind,
  name: t.name,
  season: t.season,
  episodes: t.episodes,
  perNight: t.per_night,
  nights: t.nights ?? (t.kind === "show" && t.episodes ? Math.ceil(t.episodes / t.per_night) : null),
  whereOn: t.where_on,
  art: t.art,
  wide: t.wide,
  addedBy: t.added_by,
  watched: t.watched,
});

function nightView(ctx: Ctx, n: NightRow): Night {
  const t = getTitle(ctx.db, ctx.group.id, n.title_id)!;
  return {
    id: n.id,
    on: n.on_date,
    at: n.at_time,
    what: episodesText({ kind: t.kind, episodes: t.episodes, perNight: t.per_night }, t.watched),
    answers: answersTo(ctx.db, n.id),
    begun: instantOf(n.on_date, n.at_time, ctx.group.tz) <= ctx.now,
  };
}

function roundView(ctx: Ctx, r: RoundRow): Round {
  const ids = optionIds(ctx, r.id);
  const titles = new Map(ids.map((id) => [id, titleView(getTitle(ctx.db, ctx.group.id, id)!)]));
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
    picked: r.picked_id ? titleView(getTitle(ctx.db, ctx.group.id, r.picked_id)!) : null,
  };
}

const ratingsOf = (ctx: Ctx, titleId: string) =>
  Object.fromEntries((ctx.db.prepare("SELECT person_id, stars FROM ratings WHERE title_id = ?").all(titleId) as { person_id: string; stars: number }[]).map((r) => [r.person_id, r.stars]));

function pastView(ctx: Ctx, t: TitleRow): Past {
  const all = ratingsOf(ctx, t.id);
  const mine = ctx.me && ctx.me.id in all;
  return { title: titleView(t), finishedOn: t.finished_on, addedBy: t.added_by, ratings: mine ? all : {}, rated: Object.keys(all).length, quit: t.status === "quit" };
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
    state: r.state,
    startOn: r.start_on,
    endOn: r.end_on,
    endGuessed: !!r.end_guessed,
    episodes: r.episodes,
    when: r.ready_when,
    maybe: !!r.maybe,
    onShelf: !!r.title_id,
    liked: stars.length ? [Math.min(...stars), Math.max(...stars)] : null,
  };
}

export function stateFor(ctx: Ctx, webUrl: string, pushKey: string | null): State {
  const { db, group } = ctx;
  const me = ctx.me!;
  const now = getNow(db, group.id);
  const round = getRound(db, group.id);
  const asked = nightsIn(db, group.id, "asked");
  const answers = asked.map((n) => answersTo(db, n.id));
  const past = (db.prepare("SELECT * FROM titles WHERE group_id = ? AND status IN ('done', 'quit') ORDER BY IFNULL(finished_on, '') DESC, created_at DESC, rowid DESC").all(group.id) as unknown as TitleRow[]).map((t) => pastView(ctx, t));
  // Only something finished while they were using this, not the years they typed in at the start.
  const last = past.find((p) => p.finishedOn && !p.quit);
  const releases = db.prepare("SELECT * FROM releases WHERE group_id = ? AND hidden = 0").all(group.id) as unknown as ReleaseRow[];
  return {
    me: { id: me.id, email: me.email, pushOn: devicesOf(db, me.id).length > 0 },
    group: {
      name: group.name,
      households: JSON.parse(group.households),
      tz: group.tz,
      usualDay: group.usual_day,
      usualTime: group.usual_time,
      inviteUrl: `${webUrl}/join/${group.invite_code}`,
      calendarUrl: `${webUrl}/calendar/${group.calendar_key}.ics`,
    },
    people: getPeople(db, group.id).map((p) => ({ id: p.id, name: p.name, household: p.household, color: p.seat, joined: !!p.joined_at })),
    today: ctx.today,
    now: now ? titleView(now) : null,
    night: nightsIn(db, group.id, "set").map((n) => nightView(ctx, n))[0] ?? null,
    nights: asked.map((n) => nightView(ctx, n)),
    answered: asked.length ? joined(ctx).filter((p) => answers.every((a) => p.id in a)).map((p) => p.id) : [],
    shelf: titlesIn(db, group.id, "shelf").map(titleView),
    releases: releases.map((r) => releaseView(ctx, r)).sort((a, b) => (a.startOn ?? "9").localeCompare(b.startOn ?? "9") || a.name.localeCompare(b.name)),
    round: round ? roundView(ctx, round) : null,
    nextPickerId: nextPicker(joined(ctx), group.last_picker_id).id,
    toRate: last && !(me.id in ratingsOf(ctx, last.title.id)) ? last.title : null,
    history: past,
    pushKey,
    checkedAt: group.checked_at,
  };
}
