import type { Ctx } from "./context.ts";
import { everyone, hasBegun } from "./context.ts";
import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { begunTo } from "./questions.ts";
import { type TitleRow, getNow, nightsIn, perNightOn } from "./rows.ts";
import { instantOf } from "./time.ts";
import { type Held, heldBy, itemOf, seen, winners } from "./weekly.ts";
import type { Exile } from "../../shared/types.ts";

// Voting somebody off the island with the scroll (shared/weekly.ts), which whoever has it can do once for every time they win it. All it changes is where
// that person's popcornhead is on Now, until the next night starts: they can still do everything, and nobody gets a message about it. It gives away what
// happens on the show in two ways. That there's a scroll waits until you've seen its episode, and who has it waits until you've looked at that week's
// answer. To whoever hasn't, everyone is where they always are, and `exileOn` is the only place that answers with it.

interface ExileRow {
  /** The win that was spent on it. */
  question_id: string;
  by_id: string;
  who_id: string;
  /** How far the group will have got after the night it was used on, so it also ends for a group that watches on without setting a night. */
  upto: number;
  at: string;
}

/** The show the scroll is for, while it's on and I can know about it. */
function here(ctx: Ctx): TitleRow | null {
  const t = ctx.me && !ctx.visit ? getNow(ctx.db, ctx.group.id) : undefined;
  return t && itemOf(ctx, t) === "scroll" ? t : null;
}
const isOver = (ctx: Ctx, t: TitleRow, x: ExileRow) =>
  t.watched > x.upto || [...nightsIn(ctx.db, ctx.group.id, "set"), ...nightsIn(ctx.db, ctx.group.id, "done")].some((n) => n.title_id === t.id && hasBegun(ctx, n) && instantOf(n.on_date, n.at_time, ctx.group.tz) > new Date(x.at));

/**
 * Who's on the island now, as far as I can know. There's only ever one: whoever was voted off last. An earlier one comes back for that, rather than the
 * second vote being refused, because somebody who can't know about the first would learn of it.
 */
export function exileOn(ctx: Ctx): Exile | null {
  const t = here(ctx);
  if (!t) return null;
  const rows = ctx.db.prepare("SELECT x.* FROM exiles x JOIN questions q ON q.id = x.question_id WHERE q.title_id = ? ORDER BY x.rowid DESC").all(t.id) as unknown as ExileRow[];
  if (!rows.length) return null;
  const known = new Map(seen(ctx, t.id).map((q) => [q.id, q]));
  // When what happened turns out to be something else, whoever voted never had the scroll.
  const x = rows.find((x) => known.has(x.question_id) && winners(ctx, known.get(x.question_id)!).includes(x.by_id));
  return x && !isOver(ctx, t, x) ? { who: x.who_id, by: x.by_id, vote: x.question_id } : null;
}

/** They've used the scroll they're holding. */
export const isSpent = (ctx: Ctx, held: Held, personId: string) => held.item === "scroll" && !!ctx.db.prepare("SELECT 1 FROM exiles WHERE question_id = ? AND by_id = ?").get(held.question, personId);

/** I use my scroll. */
export function voteOff(ctx: Ctx, who: unknown) {
  tx(ctx.db, () => {
    const me = ctx.me!.id, held = heldBy(ctx).get(me), t = here(ctx);
    if (held?.item !== "scroll" || t?.id !== held.title) throw new HttpError(409, "You don't have the scroll anymore.");
    if (isSpent(ctx, held, me)) throw new HttpError(409, "You've used your scroll already.");
    if (who === me) throw new HttpError(400, "You can't vote yourself off. Pick someone else.");
    const p = everyone(ctx).find((x) => x.id === who);
    if (!p) throw new HttpError(404, "That person isn't here anymore.");
    if (exileOn(ctx)?.who === p.id) throw new HttpError(409, `${p.name} has been voted off already. Pick someone else.`);
    const tonight = nightsIn(ctx.db, ctx.group.id, "set").filter((n) => n.title_id === t.id && !n.instead_id && hasBegun(ctx, n));
    const upto = Math.max(begunTo(ctx, t), ...tonight.map((n) => t.watched + perNightOn(t, n)));
    ctx.db.prepare("INSERT INTO exiles (question_id, by_id, who_id, upto, at) VALUES (?, ?, ?, ?, ?)").run(held.question, me, p.id, upto, ctx.now.toISOString());
  });
}
