import type { Ctx } from "./context.ts";
import { tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { getNow } from "./rows.ts";
import { ON } from "./script.ts";
import { type Light, isLight } from "../../shared/daylight.ts";
import { PLACES } from "../../shared/scenery.ts";
import type { State } from "../../shared/types.ts";

// The Test panel: for whoever makes the app to look at any show's scenery without a group that's watching it (the owner asked for it, 28 December 2026,
// picked as a panel in the demo over a list of set scenes in Settings). It's only in a demo that was started by the one DEVELOPER_EMAIL names, so
// all it can change is that demo's database in memory. It isn't for the group, or for anyone else trying the demo.

/** Every season has this many episodes here, so anything from any of them can be seen without finishing it. */
const EPISODES = 12;
const MOST_SEASONS = 20;

/** What the panel needs that the rest of the state doesn't say: the light that was picked, or null when it goes by the clock, and the show with no scenery. */
export function testingOn(ctx: Ctx): NonNullable<State["testing"]> {
  const { light } = ctx.db.prepare("SELECT light FROM groups WHERE id = ?").get(ctx.group.id) as { light: string | null };
  return { light: isLight(light) ? light : null, plain: ON.name };
}

const within = (v: unknown, low: number, high: number): v is number => Number.isInteger(v) && (v as number) >= low && (v as number) <= high;

/** Puts on another show, season or episode (`name`, `season`, `watched`), or picks the light (`light`, null for the clock's). */
export function changeTest(ctx: Ctx, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    if (b.light !== undefined) return setLight(ctx, b.light === null ? null : isLight(b.light) ? b.light : undefined);
    const { name, season, watched } = b;
    const known = name === ON.name || PLACES.some((p) => p.name === name);
    if (!known || !within(season, 1, MOST_SEASONS) || !within(watched, 0, EPISODES - 1)) throw new HttpError(400, "Pick a show, a season and an episode.");
    const t = getNow(ctx.db, ctx.group.id);
    if (!t) throw new HttpError(409, "Nothing is on. Start the demo again.");
    ctx.db.prepare("UPDATE titles SET name = ?, season = ?, episodes = ?, watched = ? WHERE id = ?").run(name as string, season, EPISODES, watched, t.id);
    // Who was there for which episode says what's been seen, over how many are watched. The pretend people's is forgotten with yours,
    // or theirs for an episode you weren't at would leave you behind on it.
    ctx.db.prepare("DELETE FROM places WHERE title_id = ?").run(t.id);
  });
}
function setLight(ctx: Ctx, light: Light | null | undefined) {
  if (light === undefined) throw new HttpError(400, "Pick day, sunset or night.");
  // Until it's changed here again.
  ctx.db.prepare("UPDATE groups SET light = ?, light_until = ? WHERE id = ?").run(light, light && "9999-01-01T00:00:00.000Z", ctx.group.id);
}
