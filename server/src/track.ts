import { type DB, newId, tx } from "./db.ts";
import { type Ctx, contextFor, everyone, tell } from "./context.ts";
import { type ReleaseRow, type TitleRow } from "./rows.ts";
import type { GameFacts, ShowFacts, Sources } from "./sources.ts";
import { type Dates, episodeCount, fullName, gameDates, hasCome, isReady, seasonDates } from "../../shared/rules.ts";

// New seasons of shows they've finished, and games that follow ones they've played. Looked up once a day for everything in
// History. A show has one entry, for the season after the last one they finished. Something that comes out while it's being
// watched for goes on the shelf by itself and everyone is told. Something that was already out when the app first looked is
// only listed, so adding years of history doesn't bury the shelf.

interface Seen extends Dates {
  kind: "show" | "game";
  source: "tvmaze" | "wikidata";
  sourceId: string;
  season: number | null;
  after: TitleRow;
  name: string;
  art: string | null;
  wide: string | null;
  whereOn: string;
  episodes: number | null;
  maybe: boolean;
}

/** The season after the last one they finished, if anyone has said there'll be one. */
export function nextSeason(show: ShowFacts, after: TitleRow, today: string): Seen | null {
  const next = show.seasons.filter((s) => s.number > (after.season ?? 0)).sort((a, b) => a.number - b.number)[0];
  if (!next) return null;
  const before = show.seasons.find((s) => s.number === next.number - 1) ?? null;
  const dates = seasonDates(next, before, today);
  return {
    ...dates,
    kind: "show", source: "tvmaze", sourceId: show.id, season: next.number, after,
    name: show.name, art: show.art, wide: show.wide, whereOn: show.whereOn, episodes: episodeCount(next, dates.state), maybe: false,
  };
}

/**
 * What came after a game: the ones Wikidata says follow it, and others in its series that came later, which might only be a
 * remaster or a spinoff, so those are put as a question.
 */
export function nextGames(game: GameFacts, after: TitleRow, all: Map<string, GameFacts>, today: string): Seen[] {
  const born = game.full ?? game.early;
  const later = (g: GameFacts) => {
    const d = g.full ?? g.early;
    return !d || !born || d > born;
  };
  const seen = (g: GameFacts, maybe: boolean): Seen => ({
    ...gameDates(g.full, g.early, today),
    kind: "game", source: "wikidata", sourceId: g.id, season: null, after, name: g.name, art: null, wide: null, whereOn: "", episodes: null, maybe,
  });
  const direct = game.followedBy.map((id) => all.get(id)).filter((g) => g !== undefined);
  const rest = [...all.values()].filter((g) => g.id !== game.id && !game.followedBy.includes(g.id) && g.series.some((s) => game.series.includes(s)) && later(g));
  // Old side games would only be noise. A maybe has to be new or on its way.
  const recent = `${Number(today.slice(0, 4)) - 2}${today.slice(4)}`;
  return [...direct.map((g) => seen(g, false)), ...rest.filter((g) => !hasCome(g.full ?? g.early, recent)).map((g) => seen(g, true))];
}

/** Everything finished with a source, the latest season only for a show. */
function finished(db: DB, groupId: string): TitleRow[] {
  const rows = db.prepare("SELECT * FROM titles WHERE group_id = ? AND status = 'done' AND source_id IS NOT NULL ORDER BY IFNULL(season, 0) DESC").all(groupId) as unknown as TitleRow[];
  const seen = new Set<string>();
  return rows.filter((t) => !seen.has(`${t.source}:${t.source_id}`) && seen.add(`${t.source}:${t.source_id}`));
}

/** Looks everything up and brings the group's list up to date. `only` keeps it to some, by their ids where they came from, for what was just added. */
export async function lookUp(db: DB, sources: Sources, groupId: string, now: () => Date, only?: string[]): Promise<void> {
  const first = contextFor(db, groupId, null, now());
  const past = finished(db, groupId).filter((t) => !only || only.includes(t.source_id!));
  const found: Seen[] = [];
  const looked = new Set<string>();
  let failed = 0;
  for (const t of past.filter((x) => x.source === "tvmaze")) {
    try {
      const show = await sources.show(t.source_id!);
      looked.add(`tvmaze:${t.source_id}`);
      const next = show && nextSeason(show, t, first.today);
      if (next) found.push(next);
    } catch (e) {
      failed++;
      console.error(`Couldn't look up show ${t.source_id}:`, e instanceof Error ? e.message : e);
    }
  }
  const played = past.filter((x) => x.source === "wikidata" && x.kind === "game");
  if (played.length) {
    try {
      const mine = new Map((await sources.games(played.map((t) => t.source_id!))).map((g) => [g.id, g]));
      const series = [...new Set([...mine.values()].flatMap((g) => g.series))];
      const ids = [...[...mine.values()].flatMap((g) => g.followedBy), ...(series.length ? await sources.inSeries(series) : [])];
      const all = new Map([...mine, ...(await sources.games(ids.filter((id) => !mine.has(id)))).map((g) => [g.id, g] as const)]);
      for (const t of played) {
        looked.add(`wikidata:${t.source_id}`);
        const g = mine.get(t.source_id!);
        if (g) found.push(...nextGames(g, t, all, first.today));
      }
      const sequels = found.filter((s) => s.kind === "game");
      if (sequels.length) {
        const more = await sources.details("game", sequels.map((s) => s.sourceId));
        for (const s of sequels) s.art = more.get(s.sourceId)?.art ?? null;
      }
    } catch (e) {
      failed++;
      console.error("Couldn't look up games:", e instanceof Error ? e.message : e);
    }
  }
  // The lookups take a while, so what's written is worked out from how things are now.
  save(contextFor(db, groupId, null, now()), found, looked);
  if (!only && !(failed && !looked.size)) db.prepare("UPDATE groups SET checked_on = ?, checked_at = ? WHERE id = ?").run(first.today, now().toISOString(), groupId);
}

export function save(ctx: Ctx, found: Seen[], looked: Set<string>) {
  tx(ctx.db, () => {
    const { db, group } = ctx;
    const still = new Map(finished(db, group.id).map((t) => [t.id, t]));
    const have = db.prepare("SELECT * FROM releases WHERE group_id = ?").all(group.id) as unknown as ReleaseRow[];
    const keep = new Set<string>();
    const done = new Set<string>();
    // A sequel two games point to is listed once, and a definite one wins over a maybe.
    for (const s of [...found].sort((a, b) => Number(a.maybe) - Number(b.maybe))) {
      const key = `${s.source}:${s.sourceId}:${s.season ?? 0}`;
      if (!still.has(s.after.id) || done.has(key)) continue;
      done.add(key);
      // They've already played it, or have it lined up under its own name.
      const mine = db.prepare("SELECT id, status FROM titles WHERE group_id = ? AND source = ? AND source_id = ? AND IFNULL(season, 0) = ? AND status <> 'quit' LIMIT 1").get(group.id, s.source, s.sourceId, s.season ?? 0) as { id: string; status: string } | undefined;
      if (mine && mine.status !== "shelf") continue;
      const old = have.find((r) => r.source === s.source && r.source_id === s.sourceId && (r.season ?? 0) === (s.season ?? 0));
      const id = old?.id ?? newId();
      keep.add(id);
      db.prepare(
        `INSERT INTO releases (id, group_id, kind, source, source_id, season, after_id, name, art, wide, where_on, state, start_on, end_on, end_guessed, episodes, maybe, title_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT DO UPDATE SET after_id = excluded.after_id, name = excluded.name, art = IFNULL(excluded.art, art), wide = excluded.wide, where_on = excluded.where_on, state = excluded.state,
           start_on = excluded.start_on, end_on = excluded.end_on, end_guessed = excluded.end_guessed, episodes = excluded.episodes, title_id = excluded.title_id`,
      ).run(id, group.id, s.kind, s.source, s.sourceId, s.season, s.after.id, s.name, s.art, s.wide, s.whereOn, s.state, s.startOn, s.endOn, s.endGuessed ? 1 : 0, s.episodes, s.maybe ? 1 : 0, mine?.id ?? null);
      // A definite answer settles a maybe. The other way round, what the group said stands.
      if (old?.maybe && !s.maybe) db.prepare("UPDATE releases SET maybe = 0 WHERE id = ?").run(id);
      if (old && !isReady(old.state, old.ready_when)) shelveIfReady(ctx, id);
    }
    // Gone from what was looked up (they've finished that season, or it was a mistake): off the list. Anything whose lookup
    // failed today stays as it was.
    for (const r of have) {
      const after = r.after_id ? still.get(r.after_id) : undefined;
      if (!keep.has(r.id) && (!after || looked.has(`${after.source}:${after.source_id}`))) db.prepare("DELETE FROM releases WHERE id = ?").run(r.id);
    }
  });
}

const getRelease = (ctx: Ctx, id: string) => ctx.db.prepare("SELECT * FROM releases WHERE id = ? AND group_id = ?").get(id, ctx.group.id) as unknown as ReleaseRow | undefined;

/** Puts something on the shelf once there's enough of it out for what the group chose, and says so. Only ever once. */
export function shelveIfReady(ctx: Ctx, id: string) {
  const r = getRelease(ctx, id);
  if (!r || r.hidden || r.maybe || r.shelved || r.title_id || !isReady(r.state, r.ready_when)) return;
  shelve(ctx, r);
  const all = r.state === "out";
  const what = r.kind === "game" ? (all ? "is out." : "is out in early access.") : all ? `is out, all ${r.episodes ?? ""} episodes.`.replace("  ", " ") : "has started.";
  tell(ctx, everyone(ctx), {
    about: `out:${id}:${all ? "all" : "start"}`,
    titleId: getRelease(ctx, id)!.title_id!,
    subject: `${r.name} is ${r.kind === "game" ? "out" : "back"}`,
    body: `${r.season ? `Season ${r.season} of ${r.name}` : r.name} ${what} It's on the shelf.`,
    button: "See the shelf",
    path: "/shelf",
  });
}

/** `by` is null, so it shows as a new season rather than somebody's idea. */
export function shelve(ctx: Ctx, r: ReleaseRow) {
  if (r.title_id) return;
  const id = newId();
  ctx.db
    .prepare(
      `INSERT INTO titles (id, group_id, kind, name, season, episodes, where_on, art, wide, source, source_id, added_by, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'shelf', ?)`,
    )
    .run(id, ctx.group.id, r.kind, r.name, r.season, r.episodes, r.where_on, r.art, r.wide, r.source, r.source_id, ctx.now.toISOString());
  ctx.db.prepare("UPDATE releases SET title_id = ?, shelved = 1, maybe = 0 WHERE id = ?").run(id, r.id);
}
