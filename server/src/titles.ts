import { addTitle, changeSeason } from "./actions.ts";
import type { Ctx } from "./context.ts";
import { HttpError } from "./errors.ts";
import { hasSeenOne } from "./questions.ts";
import { type TitleRow, getTitle } from "./rows.ts";
import { type ShowFacts, type Sources, seasonChoices } from "./sources.ts";
import { editsIn, linesIn, talked } from "./talk.ts";
import { isScripted, suits } from "../../shared/kinds.ts";
import { firstLink } from "../../shared/links.ts";
import { MOST_CHOICE } from "../../shared/questions.ts";
import { BEFORE, during, loudest, moments, toRead, withEdits } from "../../shared/talk.ts";
import type { KindsFor, Loud, ShowMore } from "../../shared/types.ts";

// The page for one show, game or movie (web/src/screens/Title.tsx): what it has besides what's in `stateFor`. An episode's name can give
// away what happens in it, so only the ones you've seen are sent, and so is how loud each one got. Other seasons go without what they're about.

/** One that was looked up on TVmaze, with what TVmaze says about it. */
async function lookedUp(ctx: Ctx, sources: Sources, id: string): Promise<{ t: TitleRow; show: ShowFacts }> {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t || t.source !== "tvmaze") throw new HttpError(404, "There's nothing more to see about that.");
  const show = await sources.show(t.source_id!);
  if (!show) throw new HttpError(404, "Couldn't find that show anymore.");
  return { t, show };
}

export async function moreOf(ctx: Ctx, sources: Sources, id: string): Promise<ShowMore> {
  const { t, show } = await lookedUp(ctx, sources, id);
  // What they stopped partway can be added again (`addTitle`).
  const here = new Map((ctx.db.prepare("SELECT season, id FROM titles WHERE group_id = ? AND source = 'tvmaze' AND source_id = ? AND status <> 'quit'").all(ctx.group.id, show.id) as { season: number; id: string }[]).map((x) => [x.season, x.id]));
  const mine = show.seasons.find((x) => x.number === t.season);
  return {
    episodes: (mine?.episodes ?? []).filter((e) => hasSeenOne(ctx, t, e.number)),
    startOn: mine ? startOf(mine) : null,
    minutes: mine?.minutes ?? null,
    seasons: seasonChoices(show, ctx.today)
      .filter((x) => x.number !== t.season)
      .map((x) => ({ number: x.number, episodes: x.episodes, out: x.out, year: x.year, id: here.get(x.number) ?? null })),
  };
}
/** What suits asking about it. Nothing here has to be known, so whatever can't be looked up right now is left out. */
export async function kindsOf(ctx: Ctx, sources: Sources, id: string): Promise<KindsFor> {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (!t) throw new HttpError(404, "That isn't here anymore.");
  const show = t.source === "tvmaze" ? await sources.show(t.source_id!).catch(() => null) : null;
  const film = t.kind === "movie" && t.source_id ? await sources.details("movie", [t.source_id]).catch(() => null) : null;
  const hours = film?.get(t.source_id!)?.hours;
  return {
    ...suits(show?.type ?? "", show?.genres ?? [], t.name),
    // Somebody on a reality show is only themselves, and TVmaze mostly has who hosts it.
    cast: show && isScripted(show.type) ? show.characters.filter((c) => c.length <= MOST_CHOICE).slice(0, MAIN_CAST) : [],
    minutes: show?.seasons.find((x) => x.number === t.season)?.minutes ?? (hours ? Math.round(hours * 60) : null),
  };
}
/** As many as somebody would know by name. TVmaze lists whoever is in it most first. */
const MAIN_CAST = 12;
const startOf = (x: ShowFacts["seasons"][number]) => [...x.dates].sort()[0] ?? x.startOn;

/** Puts right which season something on Now or the shelf is. One that was typed by name has nothing to look up. */
export async function whichSeason(ctx: Ctx, sources: Sources, id: string, season: unknown) {
  const t = getTitle(ctx.db, ctx.group.id, id);
  if (t?.source !== "tvmaze") return changeSeason(ctx, id, season, null);
  const { show } = await lookedUp(ctx, sources, id);
  const x = seasonChoices(show, ctx.today).find((y) => y.number === season);
  if (!x) throw new HttpError(404, "Couldn't find that season anymore.");
  changeSeason(ctx, id, season, x);
}

/**
 * Puts another season of the same show on the shelf, as the idea of whoever tapped it, or straight in History when they've `watched` it, as
 * adding it as already finished does. Answers with its id.
 */
export async function addSeason(ctx: Ctx, sources: Sources, id: string, season: unknown, watched: boolean): Promise<{ id: string; sourceId: string }> {
  const { t, show } = await lookedUp(ctx, sources, id);
  const x = seasonChoices(show, ctx.today).find((y) => y.number === season);
  if (!x) throw new HttpError(404, "Couldn't find that season anymore.");
  if (watched && !x.out) throw new HttpError(409, "That season isn't out yet.");
  const added = addTitle(ctx, { kind: "show", name: t.name, season: x.number, episodes: x.episodes, nights: null, whereOn: show.whereOn || t.where_on, art: show.art ?? t.art, wide: show.wide ?? t.wide, source: "tvmaze", sourceId: show.id }, watched ? "done" : "shelf");
  return { id: added, sourceId: show.id };
}

/** How loud each episode got, for the ones there's something to read back from and I've seen (`talked`). What was said after the end isn't in it. */
export function loudIn(ctx: Ctx, id: string): Loud[] {
  const title = getTitle(ctx.db, ctx.group.id, id);
  if (!title) throw new HttpError(404, "That isn't here anymore.");
  return talked(ctx).flatMap(({ title: of, episode, done }) => {
    if (of !== id || !done || episode === null) return [];
    const on = { title, episode };
    const lines = during(toRead(withEdits(linesIn(ctx, on), editsIn(ctx, on)))).filter((l) => l.at !== BEFORE);
    const all = moments(lines), peak = loudest(lines, all);
    if (!peak) return [];
    const part = all.find((m) => peak.at < m.to)!;
    const near = lines.filter((l) => l.words && !firstLink(l.words) && l.at >= part.from && l.at < part.to);
    const said = near.find((l) => l.at >= peak.at) ?? near.at(-1);
    return [{ episode, much: lines.length, at: peak.at, said: said ? { by: said.by, words: said.words } : null }];
  });
}
