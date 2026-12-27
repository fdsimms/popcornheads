import { addTitle } from "./actions.ts";
import { type Ctx, contextFor } from "./context.ts";
import { type DB, newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type SuggestionRow, type TitleRow, suggestionsOf } from "./rows.ts";
import { type Similar, type Sources, seasonChoices } from "./sources.ts";
import { MOST_SUGGESTIONS, suggestionSeeds } from "../../shared/rules.ts";
import { nameKey } from "../../shared/paste.ts";

// Things they might like, after what they've finished. Looked for once a day, taking turns between what was finished so
// one show doesn't fill the list.

type Kind = SuggestionRow["kind"];
const sourceOf = (kind: Kind) => (kind === "show" ? "tvmaze" : "wikidata");

/** What's finished and can be looked up, the latest first, each show once, with what it was rated. */
function seeds(db: DB, groupId: string) {
  const rows = db
    .prepare("SELECT * FROM titles WHERE group_id = ? AND status = 'done' AND source_id IS NOT NULL ORDER BY IFNULL(finished_on, '') DESC, created_at DESC, rowid DESC")
    .all(groupId) as unknown as TitleRow[];
  const stars = db.prepare("SELECT stars FROM ratings WHERE title_id = ?");
  const seen = new Set<string>();
  return suggestionSeeds(
    rows
      .filter((t) => t.kind !== "other" && !seen.has(`${t.source}:${t.source_id}`) && seen.add(`${t.source}:${t.source_id}`))
      .map((t) => ({ t, stars: (stars.all(t.id) as { stars: number }[]).map((r) => r.stars) })),
  );
}

/** Whether they have it, have had it, have turned it down, or are already hearing about it as a sequel. */
function known(db: DB, groupId: string) {
  const all = db
    .prepare(
      `SELECT source, source_id, name FROM titles WHERE group_id = ?
       UNION ALL SELECT source, source_id, NULL FROM releases WHERE group_id = ?
       UNION ALL SELECT source, source_id, NULL FROM suggestions WHERE group_id = ? AND hidden = 1`,
    )
    .all(groupId, groupId, groupId) as { source: string | null; source_id: string | null; name: string | null }[];
  const ids = new Set(all.filter((x) => x.source_id).map((x) => `${x.source}:${x.source_id}`));
  // Something typed in by hand has only its name.
  const names = new Set(all.filter((x) => !x.source_id && x.name).map((x) => nameKey(x.name!)));
  return (kind: Kind, s: Similar) => ids.has(`${sourceOf(kind)}:${s.sourceId}`) || names.has(nameKey(s.name));
}

export async function suggest(db: DB, sources: Sources, groupId: string, now: () => Date): Promise<void> {
  const { today } = contextFor(db, groupId, null, now());
  const has = known(db, groupId);
  const lists: { after: TitleRow; kind: Kind; refs: string[] }[] = [];
  const failed = new Set<string>();
  const oops = (t: TitleRow, e: unknown) => {
    failed.add(t.id);
    console.error(`Couldn't find things like ${t.source_id}:`, e instanceof Error ? e.message : e);
  };
  const from = seeds(db, groupId);
  for (const { t } of from) {
    const kind = t.kind as Kind;
    try {
      lists.push({ after: t, kind, refs: await sources.like(kind, t.source_id!) });
    } catch (e) {
      oops(t, e);
    }
  }
  const found: (Similar & { kind: Kind; after: string })[] = [];
  const taken = new Set<string>();
  while (found.length < MOST_SUGGESTIONS && lists.some((l) => l.refs.length)) {
    for (const l of lists) {
      // The next one of this list's that's new, and no more than that until the others have had a turn.
      while (found.length < MOST_SUGGESTIONS && l.refs.length) {
        let s: Similar | null;
        try {
          s = await sources.lookLike(l.kind, l.refs.shift()!, today);
        } catch (e) {
          oops(l.after, e);
          l.refs = [];
          break;
        }
        if (!s || has(l.kind, s) || taken.has(`${l.kind}:${s.sourceId}`)) continue;
        taken.add(`${l.kind}:${s.sourceId}`);
        found.push({ ...s, kind: l.kind, after: l.after.id });
        break;
      }
    }
  }
  // Nothing could be asked, so what's there stays and it's tried again.
  if (from.length && failed.size === from.length && !found.length) return;
  tx(db, () => {
    for (const old of suggestionsOf(db, groupId)) if (!failed.has(old.after_id!)) db.prepare("DELETE FROM suggestions WHERE id = ?").run(old.id);
    const still = db.prepare("SELECT 1 FROM titles WHERE id = ? AND status = 'done'");
    found.forEach((s, place) => {
      // The lookups take a while, so what they finished may be gone.
      if (!still.get(s.after)) return;
      db.prepare(
        `INSERT INTO suggestions (id, group_id, kind, source, source_id, after_id, name, art, wide, where_on, hours, place)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      ).run(newId(), groupId, s.kind, sourceOf(s.kind), s.sourceId, s.after, s.name, s.art, s.wide, s.whereOn, s.hours, place);
    });
    db.prepare("UPDATE groups SET suggested_on = ? WHERE id = ?").run(today, groupId);
  });
}

export function getSuggestion(ctx: Ctx, id: string): SuggestionRow {
  const s = suggestionsOf(ctx.db, ctx.group.id).find((x) => x.id === id);
  if (!s) throw new HttpError(404, "That isn't on the list anymore.");
  return s;
}

/** Turned down, or taken up: either way it isn't suggested again. */
export const hideSuggestion = (ctx: Ctx, id: string) => void ctx.db.prepare("UPDATE suggestions SET hidden = 1 WHERE id = ?").run(getSuggestion(ctx, id).id);

/** Puts one on the shelf as the idea of whoever tapped it. A show starts at its first season. */
export async function shelveSuggestion(ctx: Ctx, sources: Sources, id: string) {
  const s = getSuggestion(ctx, id);
  const show = s.kind === "show" ? await sources.show(s.source_id) : null;
  const first = show && seasonChoices(show, ctx.today)[0];
  if (s.kind === "show" && !first) throw new HttpError(502, "Couldn't look that up right now. Try again in a minute.");
  tx(ctx.db, () => {
    // Somebody else may have got there during the lookup.
    getSuggestion(ctx, id);
    addTitle(ctx, { kind: s.kind, name: s.name, season: first?.number ?? null, episodes: first?.episodes ?? null, nights: s.kind === "movie" ? 1 : null, hours: s.kind === "game" ? s.hours : null, whereOn: s.where_on, art: s.art, wide: s.wide, source: s.source, sourceId: s.source_id }, "shelf");
    ctx.db.prepare("UPDATE suggestions SET hidden = 1 WHERE id = ?").run(s.id);
  });
}
