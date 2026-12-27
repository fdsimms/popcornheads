import { type Ctx } from "./context.ts";
import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { getNow } from "./rows.ts";
import type { ShowId } from "../../shared/outfit.ts";
import { type Placed, TREE_CRABS, type Touched, isThing, readPlaced, sceneryFor, startWith, thingFor } from "../../shared/scenery.ts";

// What the group has around everyone's boxes on Now (shared/scenery.ts). It's kept for each show, so it's all still there for its next season.

/** Which show's things go with what's on now. */
const showOn = (ctx: Ctx): ShowId | null => { const now = getNow(ctx.db, ctx.group.id); return now ? sceneryFor(now) : null; };
function kept(ctx: Ctx, show: ShowId): Placed[] {
  const row = ctx.db.prepare("SELECT things FROM scenery WHERE group_id = ? AND show = ?").get(ctx.group.id, show) as { things: string } | undefined;
  return row ? (JSON.parse(row.things) as unknown[]).map(readPlaced).filter((p) => p !== null) : startWith(show);
}
/** What's there now, or null when there's nothing to put around what's on. */
export const sceneryOn = (ctx: Ctx): Placed[] | null => { const show = showOn(ctx); return show && kept(ctx, show); };

/** Puts one thing somewhere (`put`), or takes one away (`take`). One at a time, so two people changing it at once don't undo each other. */
export function changeScenery(ctx: Ctx, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const show = showOn(ctx), put = readPlaced(b.put), id = put?.id ?? b.take;
    if (!isThing(id)) throw new HttpError(400, "Pick something to move or take away.");
    // Somebody may have finished the show in the meantime.
    if (!show || thingFor(id).from !== show) throw new HttpError(409, "That goes with a show that isn't on now.");
    const things = [...kept(ctx, show).filter((p) => p.id !== id), ...(put ? [put] : [])];
    ctx.db.prepare("INSERT INTO scenery (group_id, show, things) VALUES (?, ?, ?) ON CONFLICT (group_id, show) DO UPDATE SET things = excluded.things").run(ctx.group.id, show, JSON.stringify(things));
  });
}
/** Something was done to a thing that's there, so it does the same on every phone. Null when it's gone: somebody has just taken it away. */
export function touchScenery(ctx: Ctx, { id, crab, round }: Record<string, unknown>): Touched | null {
  const known = crab === undefined || (id === "crab-tree" && Number.isInteger(crab) && !!TREE_CRABS[crab as number]);
  if (!isThing(id) || !known) throw new HttpError(400, "Tap something that's there.");
  if (!sceneryOn(ctx)?.some((p) => p.id === id)) return null;
  return { id, ...(crab === undefined ? {} : { crab: crab as number }), ...(id === "canoe" && round === true ? { round } : {}) };
}
