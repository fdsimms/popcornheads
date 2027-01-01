import type { DB } from "./db.ts";
import type { Ctx } from "./context.ts";
import type { PersonRow, TitleRow } from "./rows.ts";
import { type Place, endOf, finished, furthest, holding, tvAt, watching } from "../../shared/talk.ts";
import type { Play } from "../../shared/together.ts";

// Where each person's TV is in an episode. Start together has one time for everyone, but ads put a home behind, and someone who missed the
// night watches later, so what a person hears goes by their own.

/** An episode, or a movie, which has none. */
export interface On {
  title: TitleRow;
  episode: number | null;
}

interface PlaceRow {
  person_id: string;
  position: number;
  starts_at: number | null;
  alone: number;
  seen: number;
}
/** Everyone's who has one, by person. */
export const placesIn = (db: DB, { title, episode }: On): Map<string, Place> =>
  new Map(
    (db.prepare("SELECT * FROM places WHERE title_id = ? AND episode = ?").all(title.id, episode ?? 0) as unknown as PlaceRow[]).map((r) => [
      r.person_id,
      { position: r.position, startsAt: r.starts_at, alone: !!r.alone, seen: !!r.seen },
    ]),
  );
export const savePlace = (db: DB, { title, episode }: On, personId: string, p: Place) =>
  db
    .prepare("INSERT OR REPLACE INTO places (title_id, episode, person_id, position, starts_at, alone, seen) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(title.id, episode ?? 0, personId, p.position, p.startsAt, p.alone ? 1 : 0, p.seen ? 1 : 0);

// ===== Who has finished it =====

/** Whether the group is through with something: they've logged it, stopped watching it, or gone on to the next one that night. */
export const isPast = (ctx: Ctx, { title, episode }: On) =>
  title.status === "done" || title.status === "quit" || (episode !== null && (episode <= title.watched || !!ctx.db.prepare("SELECT 1 FROM plays WHERE title_id = ? AND episode > ?").get(title.id, episode)));
/** Writes down that the group is through with everything of it up to `upTo`, which says how far each one went (`furthest`). The first time counts. */
export const through = (ctx: Ctx, title: TitleRow, upTo = Infinity) =>
  ctx.db.prepare("INSERT OR IGNORE INTO overs (title_id, episode, at) SELECT DISTINCT title_id, episode, ? FROM places WHERE title_id = ? AND alone = 0 AND episode <= ?").run(ctx.now.getTime(), title.id, Math.min(upTo, 9999));
/** They aren't after all, from `episode` on: somebody put the number back, or went back to one. One that they went on from that night still is. */
export const notThrough = (ctx: Ctx, title: TitleRow, episode: number) =>
  ctx.db.prepare("DELETE FROM overs WHERE title_id = ? AND episode >= ? AND NOT EXISTS (SELECT 1 FROM plays p WHERE p.title_id = overs.title_id AND p.episode > overs.episode)").run(title.id, episode);

/** Where it ended, as far as anyone can tell. */
function endingOf(ctx: Ctx, { title, episode }: On, places: Map<string, Place>): number {
  const over = ctx.db.prepare("SELECT at FROM overs WHERE title_id = ? AND episode = ?").get(title.id, episode ?? 0) as { at: number } | undefined;
  return furthest([...places.values()], over?.at ?? ctx.now.getTime());
}
/** Everyone there's nothing left of it to give away to, by id. `places` is everyone's. */
export function whoIsDone(ctx: Ctx, on: On, places = placesIn(ctx.db, on)): string[] {
  if (!places.size) return [];
  const past = isPast(ctx, on), end = endOf([...places.values()]), far = endingOf(ctx, on, places), now = ctx.now.getTime();
  return [...places].flatMap(([id, p]) => (finished(p, past, end, far, now) ? [id] : []));
}
/** Whether that's me. */
export const doneWith = (ctx: Ctx, on: On, places = placesIn(ctx.db, on)): boolean => places.has(ctx.me!.id) && whoIsDone(ctx, on, places).includes(ctx.me!.id);
/** My own TV is still going with everyone's, and I haven't finished it. */
export function isWatching(ctx: Ctx, on: On): boolean {
  const places = placesIn(ctx.db, on), p = places.get(ctx.me!.id);
  return !!p && !p.alone && watching(p, ctx.now.getTime()) && !doneWith(ctx, on, places);
}
/** Somebody's TV is still going with everyone's, and they haven't finished it. The group can be through with it by then. */
export function stillOn(ctx: Ctx, on: On): boolean {
  const places = placesIn(ctx.db, on), going = [...places].filter(([, p]) => !p.alone && watching(p, ctx.now.getTime()));
  if (!going.length) return false;
  const done = whoIsDone(ctx, on, places);
  return going.some(([id]) => !done.includes(id));
}
/** How long until my own TV gets to the end, once the group is through with it, in milliseconds. Null while there's nothing to wait for. */
export function doneIn(ctx: Ctx, on: On, places: Map<string, Place>): number | null {
  const p = places.get(ctx.me!.id), now = ctx.now.getTime();
  if (!p || p.alone || !watching(p, now) || !isPast(ctx, on)) return null;
  const left = endingOf(ctx, on, places) - tvAt(p, now);
  return left > 0 ? left : null;
}

/** Everyone in the same homes as `ids`, since they're looking at the same TV, less anyone else there who can't make it. `people` is everyone that night. */
export const homeOf = (people: PersonRow[], ids: string[], out: string[]) => {
  const homes = new Set(people.filter((p) => ids.includes(p.id)).map((p) => p.household));
  return people.filter((p) => homes.has(p.household) && (ids.includes(p.id) || !out.includes(p.id)));
};

/**
 * Everyone in a home that has nothing left of it to watch, out of who is `done`. Somebody who has seen it by themselves doesn't count while others
 * at their TV haven't, because one of them speaks for all of them. `people` is everyone that night.
 */
export function homesThrough(people: PersonRow[], out: string[], done: string[]): string[] {
  const going = new Set(people.filter((p) => !out.includes(p.id) && !done.includes(p.id)).map((p) => p.household));
  return people.filter((p) => done.includes(p.id) && !going.has(p.household)).map((p) => p.id);
}

/** Moves people's own times along with everyone's: called with every change to where everyone is (together.ts). `people` is everyone that night, and `out` is who can't make it. */
export function follow(ctx: Ctx, title: TitleRow, before: Play, p: Play, people: PersonRow[], out: string[]) {
  const { db } = ctx;
  const now = ctx.now.getTime();
  const on = { title, episode: p.episode };
  if (p.episode !== before.episode) {
    const forward = (p.episode ?? 0) > (before.episode ?? 0);
    const from = forward ? { title, episode: before.episode } : on;
    if (forward) through(ctx, title, before.episode ?? 0);
    else notThrough(ctx, title, p.episode ?? 0);
    const places = placesIn(db, from), done = forward ? whoIsDone(ctx, from, places) : [];
    for (const [id, place] of places) {
      // Whoever was there at the end has seen it. A home that's still a few minutes behind hasn't, until its TV gets there. Going back to it means nobody had finished after all.
      if (done.includes(id)) savePlace(db, from, id, { ...holding(place, false, now), seen: true });
      if (!forward && !place.alone) savePlace(db, from, id, { ...holding(place, false, now), seen: false });
    }
    return;
  }
  // Partway through, a home that has finished it counts as ready, and it's still finished once the others go on.
  const over = p.position ? homesThrough(people, out, whoIsDone(ctx, on)) : [];
  const sit = (ids: string[], startsAt: number | null) => {
    for (const x of homeOf(people, ids.filter((id) => !over.includes(id)), out)) savePlace(db, on, x.id, { position: p.position, startsAt, alone: false, seen: false });
  };
  // Tapping "I'm ready" says their TV is at the spot everyone's waiting at.
  sit(p.ready.filter((id) => !before.ready.includes(id)), null);
  if (before.startsAt === null && p.startsAt !== null) sit([...before.ready, ctx.me!.id], p.startsAt);
  // A home that was behind stays behind until it's ready again, so a pause doesn't give anything away.
  if (before.startsAt !== null && p.startsAt === null) for (const [id, place] of placesIn(db, on)) if (!place.alone && !place.seen) savePlace(db, on, id, holding(place, false, now));
}

/** They can't make it after all, so tonight isn't theirs to hear yet. */
export const forget = (ctx: Ctx, on: On, personId: string) =>
  ctx.db.prepare("DELETE FROM places WHERE title_id = ? AND episode = ? AND person_id = ? AND alone = 0 AND seen = 0").run(on.title.id, on.episode ?? 0, personId);
