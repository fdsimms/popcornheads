import { type DB } from "./db.ts";
import { contextFor } from "./context.ts";
import { settleVote } from "./actions.ts";
import type { TitleRow } from "./rows.ts";
import type { GameFacts, ShowFacts, Sources } from "./sources.ts";
import { gameDates, seasonDates } from "../../shared/rules.ts";

// Whether the ideas on the shelf can be watched or played yet. Asked when one is added, then daily for as long as it isn't out.
// What someone in the group said wins: "it's out" is never looked at again, and "it isn't" only takes a date that's still to come.

interface Out {
  notOut: boolean;
  on: string | null;
}

/** A game or a movie. Early access counts, since it can be played. With no date at all, it isn't out. */
export function gameOut(g: GameFacts, today: string): Out {
  const { state, startOn } = gameDates(g.full, g.early, today);
  return { notOut: state === "dated" || state === "undated", on: startOn };
}

/** A season of a show. One that's missing from a list that stops short of it hasn't been made. */
export function seasonOut(show: ShowFacts, season: number, today: string): Out {
  const s = show.seasons.find((x) => x.number === season);
  if (!s) return { notOut: show.seasons.length > 0 && show.seasons.every((x) => x.number < season), on: null };
  const { state, startOn } = seasonDates(s, show.seasons.find((x) => x.number === season - 1) ?? null, today);
  return { notOut: state === "dated" || state === "undated", on: startOn };
}

/** `only` keeps it to some, by their own ids, for what was just added. */
export async function checkOut(db: DB, sources: Sources, now: () => Date, only?: string) {
  const since = new Date(now().getTime() - 20 * 3_600_000).toISOString();
  const rows = db
    .prepare(
      `SELECT * FROM titles WHERE status = 'shelf' AND source_id IS NOT NULL AND NOT (out_set = 1 AND not_out = 0)
       AND (out_looked_at IS NULL OR (not_out = 1 AND out_looked_at < ?))${only ? " AND id = ?" : ""}`,
    )
    .all(since, ...(only ? [only] : [])) as unknown as TitleRow[];
  const oops = (e: unknown) => console.error("Couldn't look up what's out:", e instanceof Error ? e.message : e);
  // Movies are on Wikidata with their dates, the same as games.
  const ids = [...new Set(rows.filter((t) => t.source === "wikidata").map((t) => t.source_id!))];
  const games = new Map(ids.length ? (await sources.games(ids).catch((e) => (oops(e), []))).map((g) => [g.id, g]) : []);
  const groups = new Set<string>();
  for (const t of rows) {
    const today = contextFor(db, t.group_id, null, now()).today;
    let found: Out | null = null;
    if (t.source === "wikidata") {
      const g = games.get(t.source_id!);
      if (g) found = gameOut(g, today);
    } else {
      const show = await sources.show(t.source_id!).catch((e) => (oops(e), null));
      if (show) found = seasonOut(show, t.season ?? 1, today);
    }
    if (!found) continue;
    // Only if nobody has said something while this was being looked up.
    const said = db.prepare("SELECT out_set, not_out FROM titles WHERE id = ?").get(t.id) as { out_set: number; not_out: number } | undefined;
    if (!said || (said.out_set && (!said.not_out || !found.notOut))) {
      db.prepare("UPDATE titles SET out_looked_at = ? WHERE id = ?").run(now().toISOString(), t.id);
      continue;
    }
    db.prepare("UPDATE titles SET not_out = ?, out_on = ?, out_looked_at = ? WHERE id = ?").run(found.notOut ? 1 : 0, found.on, now().toISOString(), t.id);
    if (found.notOut) groups.add(t.group_id);
  }
  // It may have been the only thing someone hadn't voted on.
  for (const g of groups) settleVote(contextFor(db, g, null, now()));
}
