import { type Ctx, everyone } from "./context.ts";
import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { hasSeen } from "./questions.ts";
import { type TitleRow, getNow } from "./rows.ts";
import type { ShowId } from "../../shared/outfit.ts";
import { type Placed, TREE_CRABS, type ThingId, type Touched, isFrom, isThing, readPlaced, sceneryFor, startWith, thingFor, thingsFor } from "../../shared/scenery.ts";
import type { Around } from "../../shared/types.ts";

// What the group has around everyone's boxes on Now (shared/scenery.ts). It's kept for each show, so it's all still there for its next season.

/** Which show's things go with what's on now. */
const showOn = (ctx: Ctx): ShowId | null => { const now = getNow(ctx.db, ctx.group.id); return now ? sceneryFor(now) : null; };
function kept(ctx: Ctx, show: ShowId): Placed[] {
  const row = ctx.db.prepare("SELECT things FROM scenery WHERE group_id = ? AND show = ?").get(ctx.group.id, show) as { things: string } | undefined;
  return row ? (JSON.parse(row.things) as unknown[]).map(readPlaced).filter((p) => p !== null) : startWith(show);
}
/**
 * Which of a show's things I can know about. One that comes from an episode I haven't seen isn't there for me, and nothing else says that it is, but
 * once the group has watched it, `later` is how I can say that I've caught up.
 */
function known(ctx: Ctx, show: ShowId): Pick<Around, "offered" | "later"> {
  const titles = ctx.db.prepare("SELECT * FROM titles WHERE group_id = ? AND kind = 'show'").all(ctx.group.id) as unknown as TitleRow[];
  const offered: ThingId[] = [];
  const waiting: NonNullable<Around["later"]>[] = [];
  for (const { id, seen } of thingsFor(show)) {
    const from = seen ? titles.filter((t) => isFrom(t, seen)) : [];
    if (!seen || from.some((t) => hasSeen(ctx, t, seen.episode))) {
      offered.push(id);
      continue;
    }
    const missed = from.find((t) => t.status === "done" || t.watched >= seen.episode);
    if (missed) waiting.push({ title: missed.id, episode: seen.episode });
  }
  return { offered, later: waiting.sort((a, b) => b.episode - a.episode)[0] ?? null };
}
/** What's there now, or null when there's nothing to put around what's on. This is the only place that answers with it. */
export function sceneryOn(ctx: Ctx): Around | null {
  const show = showOn(ctx);
  if (!show) return null;
  const { offered, later } = known(ctx, show);
  return { things: kept(ctx, show).filter((p) => offered.includes(p.id)), offered, later };
}

/** Puts one thing somewhere (`put`), or takes one away (`take`). One at a time, so two people changing it at once don't undo each other. */
export function changeScenery(ctx: Ctx, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const show = showOn(ctx), put = readPlaced(b.put), id = put?.id ?? b.take;
    if (!isThing(id)) throw new HttpError(400, "Pick something to move or take away.");
    // Somebody may have finished the show in the meantime.
    if (!show || thingFor(id).from !== show) throw new HttpError(409, "That goes with a show that isn't on now.");
    // The same as for something that doesn't exist, or it would say that it does.
    if (!known(ctx, show).offered.includes(id)) throw new HttpError(400, "Pick something to move or take away.");
    // What I can't see stays where it is.
    const things = [...kept(ctx, show).filter((p) => p.id !== id), ...(put ? [put] : [])];
    ctx.db.prepare("INSERT INTO scenery (group_id, show, things) VALUES (?, ?, ?) ON CONFLICT (group_id, show) DO UPDATE SET things = excluded.things").run(ctx.group.id, show, JSON.stringify(things));
  });
}
/** Something was done to a thing that's there, so it does the same on every phone. Null when it's gone: somebody has just taken it away. */
export function touchScenery(ctx: Ctx, { id, crab, round }: Record<string, unknown>): Touched | null {
  const known = crab === undefined || (id === "crab-tree" && Number.isInteger(crab) && !!TREE_CRABS[crab as number]);
  if (!isThing(id) || !known) throw new HttpError(400, "Tap something that's there.");
  if (!sceneryOn(ctx)?.things.some((p) => p.id === id)) return null;
  return { id, ...(crab === undefined ? {} : { crab: crab as number }), ...(id === "canoe" && round === true ? { round } : {}) };
}
/** Who that can be told to: everyone who can know that it's there. */
export const whoKnows = (ctx: Ctx, { id }: Touched): string[] => everyone(ctx).filter((me) => sceneryOn({ ...ctx, me })?.offered.includes(id)).map((p) => p.id);
