import { type Ctx, everyone } from "./context.ts";
import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { hasSeen } from "./questions.ts";
import { type TitleRow, getNow } from "./rows.ts";
import { timeIn } from "./time.ts";
import { type Light, isLight, lastsFor, lightAt } from "../../shared/daylight.ts";
import { type PlaceId, type Placed, TREE_CRABS, type Touched, backgroundIn, backgroundsIn, backgroundsOf, goesIn, isAway, isBackground, isThing, placeOf, rains, readPlaced, startWith, thingFor, thingsFor } from "../../shared/scenery.ts";
import type { Around, Past } from "../../shared/types.ts";

// What the group has around everyone's boxes on Now (shared/scenery.ts). It's kept for each place, so another season there finds it as it was left, but
// for what was only from the last one. What's finished keeps a copy of its own, to visit from History, so a later season there doesn't change it.

/** What's on now, when there's scenery for it. There is when nothing is on, too: then `now` is null. */
function on(ctx: Ctx): { now: TitleRow | null; place: PlaceId } | null {
  const now = getNow(ctx.db, ctx.group.id) ?? null, place = placeOf(now);
  return place && { now, place };
}
/** All that was left there, from any season, and what I can't see as well. */
function kept(ctx: Ctx, { now, place }: NonNullable<ReturnType<typeof on>>): Placed[] {
  const row = ctx.db.prepare("SELECT things FROM scenery WHERE group_id = ? AND place = ?").get(ctx.group.id, place) as { things: string } | undefined;
  if (!row) return startWith(now);
  const left = (JSON.parse(row.things) as unknown[]).map(readPlaced).filter((p) => p !== null), there = left.filter((p) => !isAway(p.id)), gone = left.filter((p) => isAway(p.id));
  // What's there at the start now takes the place of what was put away. What's from an episode was there with it, so when it's gone, somebody took it away.
  const instead = startWith(now).filter(({ id }) => thingFor(id).episode === undefined && !there.some((p) => p.id === id) && gone.some((p) => thingFor(p.id).background === thingFor(id).background));
  return [...there, ...instead];
}
/** What the group picked to be behind it there, or null when nobody has. */
function pickedFor(ctx: Ctx, place: PlaceId): string | null {
  const row = ctx.db.prepare("SELECT background FROM backgrounds WHERE group_id = ? AND place = ?").get(ctx.group.id, place) as { background: string } | undefined;
  return row?.background ?? null;
}
/** What minute of the day it is where the group is. */
function minuteOf(ctx: Ctx) {
  const [h, m] = timeIn(ctx.group.tz, ctx.now).split(":").map(Number);
  return h * 60 + m;
}
/** What light it's in: the one somebody picked, for as long as that lasts, or the one that goes with the clock. */
export function lightOn(ctx: Ctx): Light {
  const { light, light_until: until } = ctx.db.prepare("SELECT light, light_until FROM groups WHERE id = ?").get(ctx.group.id) as { light: string | null; light_until: string | null };
  return isLight(light) && until && new Date(until) > ctx.now ? light : lightAt(minuteOf(ctx));
}
/**
 * What I can know about there: the backgrounds, which of them is behind it all, and the things that go with that one. One that comes from an episode
 * I haven't seen isn't there for me, and nothing else says that it is, but once the group has watched it, `later` is how I can say that I've caught up.
 */
function known(ctx: Ctx, now: TitleRow | null, place: PlaceId, picked: string | null): Pick<Around, "background" | "backgrounds" | "offered" | "later"> {
  const seen = (x: { episode?: number }) => x.episode === undefined || (!!now && hasSeen(ctx, now, x.episode));
  const behind = backgroundsIn(place, now?.season ?? null), mine = behind.filter(seen), background = backgroundIn(mine, picked);
  const all = thingsFor(now).filter((x) => goesIn(x.id, background));
  const missed = [...behind, ...all].filter((x) => !seen(x) && x.episode! <= now!.watched).map((x) => x.episode!);
  return { background, backgrounds: mine.map((b) => b.id), offered: all.filter(seen).map((x) => x.id), later: missed.length ? Math.max(...missed) : null };
}
/** What's there now, or null when there's nothing to put around what's on. This is the only place that answers with it. */
export function sceneryOn(ctx: Ctx): Around | null {
  const at = on(ctx);
  if (!at) return null;
  const about = known(ctx, at.now, at.place, pickedFor(ctx, at.place));
  return { things: kept(ctx, at).filter((p) => about.offered.includes(p.id)), ...about };
}

/** Keeps the scenery with what's being finished, as it is now. */
export function keepScene(ctx: Ctx) {
  const at = on(ctx);
  if (!at?.now) return;
  const there = thingsFor(at.now).map((x) => x.id);
  ctx.db.prepare("UPDATE titles SET scene = ?, scene_background = ?, scene_light = ? WHERE id = ?").run(JSON.stringify(kept(ctx, at).filter((p) => there.includes(p.id))), pickedFor(ctx, at.place), lightOn(ctx), at.now.id);
}
/** The scenery something finished was left with, as far as I can know about it, or null when it has none. This is the only place that answers with it. */
export function sceneOf(ctx: Ctx, t: TitleRow): Past["scene"] {
  const place = placeOf(t);
  if (!t.scene || !place) return null;
  const { background, offered, later } = known(ctx, t, place, t.scene_background);
  return { things: (JSON.parse(t.scene) as unknown[]).map(readPlaced).filter((p) => p !== null && (offered.includes(p.id) || (isAway(p.id) && goesIn(p.id, background)))) as Placed[], background, light: isLight(t.scene_light) ? t.scene_light : "day", later };
}

/** Puts one thing somewhere (`put`), takes one away (`take`), or picks what's behind them all (`background`) or what light it's all in (`light`). One at a time, so two people changing it at once don't undo each other. */
export function changeScenery(ctx: Ctx, b: Record<string, unknown>) {
  if (b.background !== undefined) return changeBackground(ctx, b.background);
  if (b.light !== undefined) return changeLight(ctx, b.light);
  tx(ctx.db, () => {
    const at = on(ctx), put = readPlaced(b.put), id = put?.id ?? b.take;
    if (!isThing(id)) throw new HttpError(400, "Pick something to move or take away.");
    // Somebody may have finished it in the meantime.
    if (!at || !thingsFor(at.now).some((x) => x.id === id)) throw new HttpError(409, "That doesn't go with what's on now.");
    // The same as for something that doesn't exist, or it would say that it does.
    if (!known(ctx, at.now, at.place, pickedFor(ctx, at.place)).offered.includes(id)) throw new HttpError(400, "Pick something to move or take away.");
    // What I can't see stays where it is, and so does what's from another season.
    const things = [...kept(ctx, at).filter((p) => p.id !== id), ...(put ? [put] : [])];
    ctx.db.prepare("INSERT INTO scenery (group_id, place, things) VALUES (?, ?, ?) ON CONFLICT (group_id, place) DO UPDATE SET things = excluded.things").run(ctx.group.id, at.place, JSON.stringify(things));
  });
}
function changeBackground(ctx: Ctx, id: unknown) {
  tx(ctx.db, () => {
    if (!isBackground(id)) throw new HttpError(400, "Pick a background.");
    const at = on(ctx);
    if (!at || !backgroundsOf(at.place).some((x) => x.id === id)) throw new HttpError(409, "That doesn't go with what's on now.");
    // The same as for one that doesn't exist, or it would say that it does.
    if (!known(ctx, at.now, at.place, null).backgrounds.includes(id)) throw new HttpError(400, "Pick a background.");
    ctx.db.prepare("INSERT INTO backgrounds (group_id, place, background) VALUES (?, ?, ?) ON CONFLICT (group_id, place) DO UPDATE SET background = excluded.background").run(ctx.group.id, at.place, id);
  });
}
function changeLight(ctx: Ctx, light: unknown) {
  if (!isLight(light)) throw new HttpError(400, "Pick day, sunset or night.");
  if (!on(ctx)) throw new HttpError(409, "That doesn't go with what's on now.");
  const minute = minuteOf(ctx), until = new Date(ctx.now.getTime() + lastsFor(minute) * 60_000).toISOString();
  // Back at what the clock says, it's the clock's again.
  ctx.db.prepare("UPDATE groups SET light = ?, light_until = ? WHERE id = ?").run(...(light === lightAt(minute) ? [null, null] : [light, until]), ctx.group.id);
}
/** Something was done to a thing that's there, so it does the same on every phone. Null when it's gone: somebody has just taken it away. */
export function touchScenery(ctx: Ctx, { id, crab, round, under, out }: Record<string, unknown>): Touched | null {
  const known = crab === undefined || (id === "crab-tree" && Number.isInteger(crab) && !!TREE_CRABS[crab as number]);
  if (!(isThing(id) || id === "rain") || !known) throw new HttpError(400, "Tap something that's there.");
  if (!isThere(ctx, id)) return null;
  const goes = id === "rain" ? everyone(ctx).find((p) => p.id === under)?.id : undefined, comes = id === "lean-to" && Number.isSafeInteger(out) && (out as number) >= 0;
  return { id, ...(crab === undefined ? {} : { crab: crab as number }), ...(id === "canoe" && round === true ? { round } : {}), ...(goes ? { under: goes } : {}), ...(comes ? { out: out as number } : {}) };
}
/** Who that can be told to: everyone who can know that it's there. */
export const whoKnows = (ctx: Ctx, { id }: Touched): string[] => everyone(ctx).filter((me) => (id === "rain" ? isThere(ctx, id) : sceneryOn({ ...ctx, me })?.offered.includes(id))).map((p) => p.id);
/** The rain is there wherever it can pour. */
function isThere(ctx: Ctx, id: Touched["id"]) {
  if (id !== "rain") return !!sceneryOn(ctx)?.things.some((p) => p.id === id);
  const at = on(ctx);
  return !!at && rains(at.place);
}
