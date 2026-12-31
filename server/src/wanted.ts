import { count, words } from "./actions.ts";
import { type Ctx, everyone, tell } from "./context.ts";
import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { reached, waits } from "./questions.ts";
import { type TitleRow, getNow, getTitle } from "./rows.ts";
import { dayIn } from "./time.ts";
import { fullName } from "../../shared/rules.ts";
import type { Wants } from "../../shared/types.ts";
import { MOST_WANTED, MOST_WANTED_WORDS, type WornAt, isPlace } from "../../shared/wanted.ts";

// Things to wear, or for the scenery, that people would like drawn (shared/wanted.ts), for everyone in the group and never a guest. They go to whoever started the group,
// because starting one takes the setup code, so that's who can add to the drawings. Each is for the show that's on, so it can give away what happens in
// it. It waits, as a question does, until you've seen as far as whoever suggested it had, and `wantsFor` is the only place that answers with one.

interface WantedRow {
  id: string;
  by_id: string | null;
  words: string;
  place: WornAt;
  title_id: string;
  /** How far whoever suggested it had got in that. */
  seen: number;
  /** Which episode it's from, when it was suggested after one. */
  episode: number | null;
  made_at: string;
}

/** Who draws them. Nobody once whoever started the group has left it, and then nothing can be suggested. */
const drawer = (ctx: Ctx) => everyone(ctx).find((p) => p.id === ctx.group.started_by);
const titleOf = (ctx: Ctx, x: WantedRow) => getTitle(ctx.db, ctx.group.id, x.title_id)!;
const held = (ctx: Ctx, x: WantedRow, t: TitleRow) => waits(ctx, t, { by_id: x.by_id, asked_after: x.seen });
/** The show that's on, which is all there can be suggestions for. A game that's on has nothing drawn for it. */
function showOn(ctx: Ctx): TitleRow | undefined {
  const t = getNow(ctx.db, ctx.group.id);
  return t?.kind === "show" ? t : undefined;
}

/** One of them, to do something with. One that could give something away isn't there. */
function find(ctx: Ctx, id: string): WantedRow {
  const x = ctx.db.prepare("SELECT * FROM wanted WHERE id = ? AND group_id = ?").get(id, ctx.group.id) as unknown as WantedRow | undefined;
  if (!x || held(ctx, x, titleOf(ctx, x))) throw new HttpError(404, "That suggestion isn't here anymore.");
  return x;
}

export function suggestWear(ctx: Ctx, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const to = drawer(ctx), me = ctx.me!;
    if (!to) throw new HttpError(409, "Whoever drew these has left the group, so there's nobody to suggest it to.");
    // The show can end, or another one start, while somebody is still typing.
    const t = showOn(ctx);
    if (!t || t.id !== b.title) throw new HttpError(409, "That show isn't on anymore, and you can only suggest things for the one that is.");
    const text = words(b.words, "what it should be", MOST_WANTED_WORDS);
    if (!isPlace(b.place)) throw new HttpError(400, "Pick where this goes.");
    const { n } = ctx.db.prepare("SELECT COUNT(*) AS n FROM wanted WHERE by_id = ?").get(me.id) as { n: number };
    if (n >= MOST_WANTED) throw new HttpError(409, `You have ${MOST_WANTED} suggestions waiting, which is the most. Remove one, then suggest this.`);
    // It waits for whoever hasn't seen as far as its suggester has, which is never less than the episode it's from.
    const seen = reached(ctx, t);
    const episode = b.episode === undefined || b.episode === null ? null : count(b.episode, 1, seen);
    if (episode === null && b.episode !== undefined && b.episode !== null) throw new HttpError(409, "You haven't seen that episode yet.");
    const id = newId();
    ctx.db
      .prepare("INSERT INTO wanted (id, group_id, by_id, words, place, title_id, seen, episode, made_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, ctx.group.id, me.id, text, b.place, t.id, seen, episode, ctx.now.toISOString());
    if (to.id === me.id) return;
    tell(ctx, [to], {
      about: `wanted:${id}`,
      titleId: t.id,
      subject: `${me.name} suggested something to add`,
      body: `${me.name} would like to see something added from ${fullName(t)}. What it is isn't in this message, in case you haven't seen that far.`,
      button: "Take a look",
      path: "/box?wanted",
    });
  });
}

/** I want it too, or I don't after all. */
export function wantToo(ctx: Ctx, id: string, value: unknown) {
  const x = find(ctx, id);
  if (x.by_id === ctx.me!.id) throw new HttpError(409, "You suggested that one.");
  if (value === true) ctx.db.prepare("INSERT OR IGNORE INTO wanted_too (wanted_id, person_id) VALUES (?, ?)").run(id, ctx.me!.id);
  else if (value === false) ctx.db.prepare("DELETE FROM wanted_too WHERE wanted_id = ? AND person_id = ?").run(id, ctx.me!.id);
  else throw new HttpError(400, "Say whether you want it.");
}

/** By whoever suggested it, or whoever draws them. */
export function removeWanted(ctx: Ctx, id: string) {
  const x = find(ctx, id), me = ctx.me!.id;
  if (x.by_id !== me && drawer(ctx)?.id !== me) throw new HttpError(403, "Only whoever suggested it can remove it.");
  ctx.db.prepare("DELETE FROM wanted WHERE id = ?").run(id);
}

/** It's drawn, so it comes off the list, and everyone who wanted it hears that they can try it on. They've all seen what it is. */
export function wantedReady(ctx: Ctx, id: string) {
  tx(ctx.db, () => {
    const x = find(ctx, id), me = ctx.me!;
    if (drawer(ctx)?.id !== me.id) throw new HttpError(403, "Only whoever draws them can say that one is ready.");
    const wanted = new Set([x.by_id, ...tooFor(ctx, id)]);
    ctx.db.prepare("DELETE FROM wanted WHERE id = ?").run(id);
    tell(ctx, everyone(ctx).filter((p) => p.id !== me.id && wanted.has(p.id)), {
      about: `ready:${id}`,
      subject: "Something you wanted has been added",
      body: `${me.name} has added this: ${x.words}`,
      button: x.place === "scenery" ? "Take a look" : "Try this on",
      path: x.place === "scenery" ? "/" : "/box",
    });
  });
}
const tooFor = (ctx: Ctx, id: string) => (ctx.db.prepare("SELECT person_id FROM wanted_too WHERE wanted_id = ? ORDER BY rowid").all(id) as { person_id: string }[]).map((r) => r.person_id);

/** Every suggestion I can see, the most wanted first, and where there's one that waits until I've caught up. */
export function wantsFor(ctx: Ctx): Wants {
  const list: Wants["list"] = [], later = new Map<string, Wants["later"][number]>();
  for (const x of ctx.db.prepare("SELECT * FROM wanted WHERE group_id = ? ORDER BY rowid").all(ctx.group.id) as unknown as WantedRow[]) {
    const t = titleOf(ctx, x);
    if (held(ctx, x, t)) later.set(t.id, { title: t.id, episode: Math.max(x.seen, later.get(t.id)?.episode ?? 0) });
    else list.push({ id: x.id, by: x.by_id, words: x.words, at: x.place, title: t.id, episode: x.episode, on: dayIn(ctx.group.tz, new Date(x.made_at)), too: tooFor(ctx, x.id) });
  }
  const to = drawer(ctx);
  return { drawer: to?.id ?? null, show: (to && showOn(ctx)?.id) ?? null, list: list.sort((a, b) => b.too.length - a.too.length), later: [...later.values()] };
}
