import type { Ctx } from "./context.ts";
import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { getTitle } from "./rows.ts";
import { FULL, MOST, type StuckBy, pictureOf, readStuck, stickerFor } from "../../shared/stickers.ts";

// The stickers a group has put on a show's picture (shared/stickers.ts). They go with the picture and not with the title, because every season has the same one.

/** How long one that was removed can be put back for, with Undo. */
const KEPT = 24 * 60 * 60_000;

interface Row { id: string; picture: string; sticker: string; color: string; x: number; y: number; wide: number; turn: number; flip: number; by_id: string | null }
/** All that's on the group's pictures, by the picture's address, the ones on top last. This is the only place that answers with them, and it's never for a guest: they stay in the group. */
export function stickersOn(ctx: Ctx): Record<string, StuckBy[]> {
  const on: Record<string, StuckBy[]> = {};
  for (const { picture, by_id: by, flip, ...s } of ctx.db.prepare("SELECT id, picture, sticker, color, x, y, wide, turn, flip, by_id FROM stickers WHERE group_id = ? AND gone_at IS NULL ORDER BY rowid").all(ctx.group.id) as unknown as Row[]) {
    if (stickerFor(s.sticker)) (on[picture] ??= []).push({ ...s, flip: !!flip, by });
  }
  return on;
}

/**
 * Puts one on (`add`), changes one that's there (`change`), removes one (`take`), or puts back one that was removed (`back`). One at a time, so two people
 * at it at once don't undo each other. Anyone in the group can do any of it to any of them.
 */
export function changeStickers(ctx: Ctx, b: Record<string, unknown>) {
  const { db, group } = ctx;
  tx(db, () => {
    const t = getTitle(db, group.id, typeof b.title === "string" ? b.title : null);
    if (!t) throw new HttpError(404, "That isn't here anymore.");
    const picture = pictureOf(t);
    if (!picture) throw new HttpError(409, "There's no picture to put stickers on.");
    db.prepare("DELETE FROM stickers WHERE group_id = ? AND gone_at < ?").run(group.id, new Date(ctx.now.getTime() - KEPT).toISOString());
    const find = (id: unknown) => (typeof id === "string" ? db.prepare("SELECT gone_at FROM stickers WHERE group_id = ? AND picture = ? AND id = ?").get(group.id, picture, id) : undefined) as { gone_at: string | null } | undefined;
    const gone = () => new HttpError(409, "Somebody has removed that sticker.");
    const room = () => {
      const { n } = db.prepare("SELECT COUNT(*) AS n FROM stickers WHERE group_id = ? AND picture = ? AND gone_at IS NULL").get(group.id, picture) as { n: number };
      if (n >= MOST) throw new HttpError(409, FULL);
    };

    if (b.take !== undefined) {
      // Somebody else may have removed it first, which is what was wanted.
      if (typeof b.take === "string") db.prepare("UPDATE stickers SET gone_at = ? WHERE group_id = ? AND picture = ? AND id = ? AND gone_at IS NULL").run(ctx.now.toISOString(), group.id, picture, b.take);
      return;
    }
    if (b.back !== undefined) {
      const it = find(b.back);
      if (!it) throw gone();
      if (!it.gone_at) return;
      room();
      db.prepare("UPDATE stickers SET gone_at = NULL WHERE group_id = ? AND id = ?").run(group.id, b.back as string);
      return;
    }
    const s = readStuck(b.add ?? b.change);
    if (!s) throw new HttpError(400, "Pick a sticker to put on the picture.");
    const it = find(s.id);
    if (b.add !== undefined) {
      // It got here, but the answer to that didn't, so it was sent again.
      if (it) return;
      room();
      db.prepare("INSERT OR IGNORE INTO stickers (group_id, id, picture, sticker, color, x, y, wide, turn, flip, by_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(group.id, s.id, picture, s.sticker, s.color, s.x, s.y, s.wide, s.turn, s.flip ? 1 : 0, ctx.me!.id);
      return;
    }
    if (!it || it.gone_at) throw gone();
    db.prepare("UPDATE stickers SET color = ?, x = ?, y = ?, wide = ?, turn = ?, flip = ? WHERE group_id = ? AND id = ?").run(s.color, s.x, s.y, s.wide, s.turn, s.flip ? 1 : 0, group.id, s.id);
  });
}
