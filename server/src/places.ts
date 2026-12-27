import type { DB } from "./db.ts";
import type { Ctx } from "./context.ts";
import type { PersonRow, TitleRow } from "./rows.ts";
import { type Place, holding, wasThere } from "../../shared/talk.ts";
import { type Play, positionAt } from "../../shared/together.ts";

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

/** Everyone in the same homes as `ids`, since they're looking at the same TV, less anyone else there who can't make it. `people` is everyone that night. */
export const homeOf = (people: PersonRow[], ids: string[], out: string[]) => {
  const homes = new Set(people.filter((p) => ids.includes(p.id)).map((p) => p.household));
  return people.filter((p) => homes.has(p.household) && (ids.includes(p.id) || !out.includes(p.id)));
};

/** Moves people's own times along with everyone's: called with every change to where everyone is (together.ts). `people` is everyone that night, and `out` is who can't make it. */
export function follow(ctx: Ctx, title: TitleRow, before: Play, p: Play, people: PersonRow[], out: string[]) {
  const { db } = ctx;
  const now = ctx.now.getTime();
  const on = { title, episode: p.episode };
  if (p.episode !== before.episode) {
    const forward = (p.episode ?? 0) > (before.episode ?? 0);
    const from = forward ? { title, episode: before.episode } : on;
    const end = positionAt(before, now);
    for (const [id, place] of placesIn(db, from)) {
      // Whoever was there at the end has seen it. Going back to it means nobody had finished after all.
      if (forward && wasThere(place, end, now)) savePlace(db, from, id, { ...place, seen: true });
      if (!forward && !place.alone) savePlace(db, from, id, { ...holding(place, false, now), seen: false });
    }
    return;
  }
  const sit = (ids: string[], startsAt: number | null) => {
    for (const x of homeOf(people, ids, out)) savePlace(db, on, x.id, { position: p.position, startsAt, alone: false, seen: false });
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
