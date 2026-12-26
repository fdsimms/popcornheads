import type { DB } from "./db.ts";
import type { Sources } from "./sources.ts";

// Pictures and times for games and movies that don't have them yet: ones added before there was anywhere to get them, and
// ones nothing was known about. Looked for again a week later, since a new game often has no time for a while.

export async function fillIn(db: DB, sources: Sources, now: () => Date) {
  const since = new Date(now().getTime() - 7 * 86_400_000).toISOString();
  const rows = db
    .prepare(
      `SELECT id, kind, source_id FROM titles WHERE source = 'wikidata' AND kind IN ('game', 'movie') AND (art IS NULL OR (kind = 'game' AND hours IS NULL))
       AND IFNULL(looked_at, '') < ? LIMIT 50`,
    )
    .all(since) as { id: string; kind: "game" | "movie"; source_id: string }[];
  for (const kind of ["game", "movie"] as const) {
    const some = rows.filter((r) => r.kind === kind);
    if (!some.length) continue;
    const found = await sources.details(kind, some.map((r) => r.source_id));
    for (const r of some) {
      // Only what was really asked about is left alone for a week.
      const d = found.get(r.source_id);
      if (d) db.prepare("UPDATE titles SET art = IFNULL(art, ?), hours = IFNULL(hours, ?), looked_at = ? WHERE id = ?").run(d.art, d.hours, now().toISOString(), r.id);
    }
  }
}
