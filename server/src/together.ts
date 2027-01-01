import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type Ctx, everyone, isOnNow, thereOn } from "./context.ts";
import { follow, homesThrough, stillOn, whoIsDone } from "./places.ts";
import { type NightRow, type PersonRow, type TitleRow, answersTo, getTitle, nightsIn, perNightOn } from "./rows.ts";
import { LONGEST, type Play, begin, clockText, fresh, moveTo, sayReady, stop, toEpisode } from "../../shared/together.ts";
import { answer, count } from "./actions.ts";

// Pressing play at the same time, on the night. What's kept is where everyone is, so it's still there after the server restarts. Phones hear
// about a change right away (live.ts).

/**
 * What there is to start together: tonight's show or movie, even when everyone is in one home, for the chat (the owner's choice, 30 December 2026,
 * over only for different homes). Not a game. Tonight's stays after somebody has said how far they got, because that may be between two episodes, also once
 * it's past midnight. For a guest there's only the night they were invited to.
 *
 * With more than one, it's the one somebody is watching, then the last one that has begun, and then the next one today.
 */
export function tonight(ctx: Ctx): { night: NightRow; title: TitleRow } | null {
  const { db, group } = ctx;
  const begun = (n: NightRow) => isOnNow(ctx, n);
  const set = nightsIn(db, group.id, "set"), done = nightsIn(db, group.id, "done").filter((n) => n.on_date === ctx.today || begun(n));
  const night = [...set, ...done].find((n) => isGoing(ctx, n)) ?? set.findLast(begun) ?? set.find((n) => n.on_date === ctx.today) ?? done.at(-1);
  if (!night || (ctx.visit && ctx.visit.id !== night.id)) return null;
  const title = titleOf(ctx, night);
  // Somebody can say that it's over while another home is still a few minutes from the end.
  return !title || title.kind === "game" || ((title.status === "done" || title.status === "quit") && !isGoing(ctx, night)) ? null : { night, title };
}
const titleOf = (ctx: Ctx, n: NightRow) => getTitle(ctx.db, ctx.group.id, n.instead_id) ?? getTitle(ctx.db, ctx.group.id, n.title_id);
/** Somebody's TV is going with what was started together that night, and they haven't finished it. */
function isGoing(ctx: Ctx, n: NightRow): boolean {
  const r = ctx.db.prepare("SELECT title_id, episode FROM plays WHERE night_id = ? AND starts_at IS NOT NULL").get(n.id) as { title_id: string; episode: number | null } | undefined;
  const title = r && titleOf(ctx, n);
  return !!title && title.id === r.title_id && stillOn(ctx, { title, episode: r.episode });
}

interface PlayRow {
  title_id: string;
  episode: number | null;
  position: number;
  starts_at: number | null;
  by_id: string | null;
  ready: string;
}
/** Where everyone is. It starts over when the night is for something else now, or they've said they finished that episode and nobody is still watching it. */
export function playOf(ctx: Ctx, { night, title }: { night: NightRow; title: TitleRow }): Play {
  const r = ctx.db.prepare("SELECT * FROM plays WHERE night_id = ?").get(night.id) as unknown as PlayRow | undefined;
  if (!r || r.title_id !== title.id || (r.episode !== null && r.episode <= title.watched && !isGoing(ctx, night))) return fresh(title.kind === "show" ? title.watched + 1 : null);
  return { episode: r.episode, position: r.position, startsAt: r.starts_at, by: r.by_id, ready: JSON.parse(r.ready) as string[] };
}
/** The last episode they're watching that night. Null for what has none, and once somebody has said how far they got, because then there's no telling. */
export const lastTonight = ({ night, title }: { night: NightRow; title: TitleRow }): number | null =>
  title.kind !== "show" || night.state === "done" ? null : Math.min(title.watched + perNightOn(title, night), title.episodes ?? 999);
export const cantMakeIt = (ctx: Ctx, night: NightRow) => Object.entries(answersTo(ctx.db, night.id)).flatMap(([id, can]) => (can ? [] : [id]));

/** Changes where everyone is, and answers with it before and after. */
function change(ctx: Ctx, fn: (p: Play, on: { night: NightRow; title: TitleRow }) => Play): [Play, Play, NightRow] {
  return tx(ctx.db, () => {
    const on = tonight(ctx);
    if (!on) throw new HttpError(409, "There's nothing to start together right now. Check the date, then try again.");
    const before = playOf(ctx, on);
    const p = fn(before, on);
    if (p !== before) {
      ctx.db.prepare("INSERT OR REPLACE INTO plays (night_id, title_id, episode, position, starts_at, by_id, ready) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(on.night.id, on.title.id, p.episode, p.position, p.startsAt, p.by, JSON.stringify(p.ready));
      follow(ctx, on.title, before, p, thereOn(ctx, on.night.id), cantMakeIt(ctx, on.night));
    }
    return [before, p, on.night];
  });
}

/**
 * Ready at the spot they were shown. If that has moved since, they aren't, and their screen says where to go instead. Somebody who said they
 * can't make it has come after all, so that answer goes too, or it would be back the next time anyone paused.
 */
export const ready = (ctx: Ctx, b: Record<string, unknown>) =>
  change(ctx, (p, { night }) => {
    const me = ctx.me!.id;
    if (b.ready === true && cantMakeIt(ctx, night).includes(me)) answer(ctx, night.id, me, true);
    return b.position !== p.position || b.episode !== p.episode ? p : sayReady(p, me, b.ready === true, thereOn(ctx, night.id), cantMakeIt(ctx, night), !!ctx.group.own_countdown, ctx.now.getTime());
  });

/** Without whoever isn't ready. When someone counts down out loud, this is also how they say everyone has pressed play. */
export const startAnyway = (ctx: Ctx) =>
  change(ctx, (p) => {
    if (p.startsAt !== null) return p;
    if (!p.ready.length) throw new HttpError(409, "Nobody is ready anymore. Tap I'm ready first.");
    return begin(p, !!ctx.group.own_countdown, ctx.now.getTime());
  });

/**
 * Pauses everyone, or stops the countdown. Answers with what to tell the other homes, leaving out whoever can't make it or has finished it: only that it's paused,
 * since a countdown is only seen by people looking at it. A guest has no notifications, so they only see it on their screen.
 */
export function pause(ctx: Ctx): { to: PersonRow[]; title: string; body: string } | null {
  const now = ctx.now.getTime();
  let done: string[] = [];
  const [before, p, night] = change(ctx, (x, { night, title }) => {
    done = whoIsDone(ctx, { title, episode: x.episode });
    return stop(x, ctx.me!.id, homesThrough(thereOn(ctx, night.id), cantMakeIt(ctx, night), done), now);
  });
  if (before.startsAt === null || before.startsAt > now) return null;
  const out = cantMakeIt(ctx, night);
  const to = everyone(ctx).filter((x) => x.household !== ctx.me!.household && !out.includes(x.id) && !done.includes(x.id));
  return { to, title: `${ctx.me!.name} paused at ${clockText(p.position)}`, body: "Pause your TV too. Open this to start again together." };
}

export const setTime = (ctx: Ctx, position: unknown) =>
  change(ctx, (p, { night, title }) => {
    const at = count(position, 0, LONGEST);
    if (at === null) throw new HttpError(400, "Type the time your TV shows, e.g. 12:41.");
    if (p.startsAt !== null) throw new HttpError(409, "It's already playing. Pause everyone first.");
    return moveTo(p, at, homesThrough(thereOn(ctx, night.id), cantMakeIt(ctx, night), whoIsDone(ctx, { title, episode: p.episode })));
  });

export const setEpisode = (ctx: Ctx, episode: unknown) =>
  change(ctx, (p, { title }) => {
    const n = count(episode, title.watched + 1, title.episodes ?? 999);
    if (p.episode === null || n === null) throw new HttpError(400, "That episode isn't in this season.");
    return toEpisode(p, n);
  });
