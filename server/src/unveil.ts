import type { Ctx } from "./context.ts";
import { getNow } from "./rows.ts";
import { sceneryOn } from "./scenery.ts";
import { type ThingId, placeOf } from "../../shared/scenery.ts";
import type { Unveil } from "../../shared/unveil.ts";

// What each person has unveiled (shared/unveil.ts). It's theirs alone: nobody else is told whether they have. It's kept for each place, so when scenery is
// drawn for a show they have only seen the picture of, that's unveiled as well. A new season is something else to watch, so it starts covered up again.

const now = (ctx: Ctx) => getNow(ctx.db, ctx.group.id);
/** What I've seen of it, or null while all of it is covered up. */
function seenBy(ctx: Ctx, titleId: string, place: string): ThingId[] | null {
  const row = ctx.db.prepare("SELECT things FROM unveiled WHERE person_id = ? AND title_id = ? AND place = ?").get(ctx.me!.id, titleId, place) as { things: string } | undefined;
  return row ? JSON.parse(row.things) : null;
}
const keep = (ctx: Ctx, titleId: string, place: string, things: Iterable<ThingId>) =>
  ctx.db.prepare("INSERT INTO unveiled (person_id, title_id, place, things) VALUES (?, ?, ?, ?) ON CONFLICT (person_id, title_id, place) DO UPDATE SET things = excluded.things").run(ctx.me!.id, titleId, place, JSON.stringify([...new Set(things)]));

/** What I haven't seen yet of what's on, or null when nothing is. Something I can't know about yet isn't in it (`sceneryOn`). */
export function unveilOn(ctx: Ctx): Unveil | null {
  const t = now(ctx);
  if (!t) return null;
  const seen = seenBy(ctx, t.id, placeOf(t) ?? "");
  return { covered: !seen, fresh: seen ? (sceneryOn(ctx)?.things ?? []).map((p) => p.id).filter((id) => !seen.includes(id)) : [] };
}
/** I've seen what's on being unveiled, or what was new, with these things there. One that was put there since is still new to me. */
export function sawUnveiled(ctx: Ctx, b: Record<string, unknown>) {
  const t = now(ctx);
  // Somebody may have finished it in the meantime, and then there's nothing left to unveil.
  if (!t || t.id !== b.title) return;
  const place = placeOf(t) ?? "", shown = Array.isArray(b.things) ? b.things : [];
  keep(ctx, t.id, place, [...(seenBy(ctx, t.id, place) ?? []), ...(sceneryOn(ctx)?.things ?? []).map((p) => p.id).filter((id) => shown.includes(id))]);
}
/** What I put there myself isn't new to me. */
export function putThere(ctx: Ctx, b: Record<string, unknown>) {
  const t = now(ctx), place = t && placeOf(t), seen = t && place && seenBy(ctx, t.id, place);
  const added = seen && sceneryOn(ctx)?.things.find((p) => p.id === (b.put as { id?: unknown } | undefined)?.id);
  if (added) keep(ctx, t.id, place, [...seen, added.id]);
}
