import { words } from "./actions.ts";
import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type Ctx, everyone, tell } from "./context.ts";
import { NAMES, type QuestionRow, THINGS, begunTo, choicesOf, hasSeen, minutesIn, rowsFor, typedList, wonOn } from "./questions.ts";
import { type TitleRow, booked, getRound, getTitle } from "./rows.ts";
import { checklistFor, toAsk } from "../../shared/checklist.ts";
import { showFor } from "../../shared/outfit.ts";
import { isKind } from "../../shared/kinds.ts";
import { FEWEST_CHOICES, FEWEST_LISTED, MOST_ASK, MOST_CHOICES, isNames, lastLock, takesOne, twice } from "../../shared/questions.ts";
import { fullName } from "../../shared/rules.ts";
import type { State } from "../../shared/types.ts";
import { HOME, ITEM_BY, type ItemId, MOST_PEOPLE, MOST_WEEKLY, type OldSetup, PROPOSE, SCROLL, type Weekly, type WeeklyAsk, type WeeklySetup, allShowBefore, asBefore, asksIn, hasScroll, itemFor } from "../../shared/weekly.ts";

// Weekly questions (shared/weekly.ts). They're rows in `questions` like any other, asked by nobody, one of each for the next episode. Who holds the
// item isn't saved anywhere: it's worked out from the answers, so putting one right moves it, and somebody who hasn't looked still sees who had it.

/** One of them, with an id that stays the same while its words do. */
interface StoredAsk extends WeeklyAsk { id: string }
interface Stored {
  people: string[];
  asks: StoredAsk[];
  /** When it was first set up. With two shows going, the newer one's item is the one that's held. */
  since: string;
}
/** One that was set up before there were kinds. */
interface OldStored extends OldSetup {
  own: { id: string; words: string; yesno: boolean }[];
  since: string;
}
function setupOf(t: Pick<TitleRow, "weekly">): Stored | null {
  if (!t.weekly) return null;
  const s = JSON.parse(t.weekly) as Stored | OldStored;
  if ("asks" in s) return s;
  const own = s.own.map((o) => `own:${o.id}`);
  // The ids they had then, so the questions that are open still belong to them.
  const ids = [...(s.home ? ["first"] : []), ...(s.propose ? ["propose"] : []), ...own];
  return { people: s.people, asks: asksIn(s).map((a, i) => ({ id: ids[i], ...a })), since: s.since };
}
export const weeklySetup = (t: TitleRow): WeeklySetup | null => {
  const s = setupOf(t);
  return s && { ...asBefore(s.people, s.asks), asks: s.asks.map(({ id: _, ...a }) => a) };
};
/** The one that passes the item is always `home`, whichever it is now, so all of them can be found (`seen`). */
const keyOf = (a: StoredAsk) => (a.pass ? "home" : a.id);
const typedFor = (s: Stored, a: WeeklyAsk) => (a.kind === "list" ? a.list : s.people);

const on = (ctx: Ctx) => ctx.db.prepare("SELECT * FROM titles WHERE group_id = ? ORDER BY rowid").all(ctx.group.id) as unknown as TitleRow[];
const nowOn = (ctx: Ctx) => {
  const taken = booked(ctx.db, ctx.group.id);
  return on(ctx).filter((t) => t.status === "now" || (t.status === "aside" && !t.on_break) || taken.has(t.id));
};

/** Asks what's due about the next episode. Safe to run as often as anyone likes. */
export function fill(ctx: Ctx) {
  for (const row of nowOn(ctx)) {
    const s = setupOf(row);
    if (!s) continue;
    const t = getTitle(ctx.db, ctx.group.id, row.id)!;
    const next = begunTo(ctx, t) + 1, last = lastLock(t);
    if (!Number.isFinite(next) || (last !== null && next > last)) continue;
    const add = ctx.db.prepare(
      "INSERT OR IGNORE INTO questions (id, title_id, words, kind, choices, one, minutes, asked_after, locks, prize, asked_at, weekly, leaves) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?)",
    );
    // Who's gone is left in, and hidden for whoever has seen them go (`weeklyFor`), so asking never tells anyone what happened.
    for (const a of s.asks) add.run(newId(), t.id, a.words, a.kind, JSON.stringify(choicesOf(ctx, a.kind, typedFor(s, a))), takesOne({ kind: a.kind, one: false }, false) ? 1 : 0, a.minutes, next, ctx.now.toISOString(), keyOf(a), a.kind === "leaves" ? 1 : 0);
  }
}

/** What a page sent, checked. One from before there were kinds sends it as it was then. */
function asksFrom(b: Record<string, unknown>, was: Stored | null): WeeklyAsk[] {
  if (Array.isArray(b.asks)) {
    return b.asks.slice(0, MOST_WEEKLY + 1).map((a: Record<string, unknown> | null) => {
      if (!isKind(a?.kind)) throw new HttpError(400, "Pick what kind of question it is.");
      return {
        kind: a.kind,
        words: words(a.words, "a question", MOST_ASK),
        pass: a.pass === true,
        list: a.kind === "list" ? typedList(a.list, "each one", FEWEST_LISTED, MOST_CHOICES, THINGS) : [],
        minutes: a.kind === "when" ? minutesIn(a.minutes) : null,
      };
    });
  }
  if (was && !allShowBefore(was.asks)) throw new HttpError(409, "Somebody has set these up in a newer version of the app. Close it, open it again, and then change them.");
  const main = was?.asks.find((a) => a.pass), home = b.home === true;
  return asksIn({
    people: [],
    home,
    ask: home && b.ask !== undefined ? words(b.ask, "a question", MOST_ASK) : (main?.words ?? HOME),
    leaves: typeof b.leaves === "boolean" ? b.leaves : main?.kind !== "person",
    propose: b.propose === true,
    own: (Array.isArray(b.own) ? b.own : []).slice(0, MOST_WEEKLY + 1).map((o: { words?: unknown; yesno?: unknown } | null) => ({ words: words(o?.words, "a question", MOST_ASK), yesno: o?.yesno === true })),
  });
}
/** Whether it's still the same question, so what was guessed still answers it. Who leaves and who it is are both answered with one person. */
const isSame = (a: WeeklyAsk, b: WeeklyAsk) => a.words === b.words && (a.kind === b.kind || [a, b].every((x) => x.kind === "leaves" || x.kind === "person"));

/** Sets them up, changes them, or with nothing to ask, stops them. What's already locked stays as it was. */
export function setUp(ctx: Ctx, titleId: string, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const t = getTitle(ctx.db, ctx.group.id, titleId);
    if (!t || t.kind !== "show" || !nowOn(ctx).some((x) => x.id === t.id)) throw new HttpError(409, "You can only set these up for a show while it's on.");
    const was = setupOf(t), asks = asksFrom(b, was);
    if (asks.length > MOST_WEEKLY) throw new HttpError(400, `That's too many. Ask up to ${MOST_WEEKLY} before every episode.`);
    if (asks.filter((a) => a.pass).length > 1) throw new HttpError(400, "Only one question can be for the item that gets passed around.");
    const same = twice(asks.map((a) => a.words));
    if (same) throw new HttpError(400, `"${same}" is there twice. Take one out.`);
    // Names that nothing asks about anymore are kept, for when something does again.
    const people = typedList(b.people ?? [], "each name", asks.some((a) => isNames(a.kind)) ? FEWEST_CHOICES : 0, MOST_PEOPLE, NAMES);
    const next: Stored = { people, asks: asks.map((a) => ({ id: was?.asks.find((x) => isSame(x, a))?.id ?? `own:${newId()}`, ...a })), since: was?.since ?? ctx.now.toISOString() };
    ctx.db.prepare("UPDATE titles SET weekly = ? WHERE id = ?").run(JSON.stringify(next), t.id);
    // The ones still open change along with it, and everybody's guess keeps the same answers.
    const begun = begunTo(ctx, t), moved: [string, string][] = [];
    for (const q of rowsFor(ctx, t.id)) {
      if (!q.weekly || q.answer !== null || q.locks <= begun) continue;
      const old = was?.asks.find((x) => keyOf(x) === q.weekly), a = old && next.asks.find((x) => x.id === old.id);
      // In other words it's another question, and what was guessed about the old one doesn't answer it.
      if (!a || a.words !== q.words) {
        ctx.db.prepare("DELETE FROM questions WHERE id = ?").run(q.id);
        continue;
      }
      ctx.db.prepare("UPDATE questions SET kind = ?, leaves = ?, minutes = ?, weekly = ? WHERE id = ?").run(q.kind && a.kind, a.kind === "leaves" ? 1 : 0, a.minutes, `moving:${q.id}`, q.id);
      moved.push([q.id, keyOf(a)]);
      if (isNames(a.kind) || a.kind === "list") remap(ctx, q, typedFor(next, a));
    }
    // Once all of them have let go of the names they had, because two can have swapped.
    for (const [id, key] of moved) ctx.db.prepare("UPDATE questions SET weekly = ? WHERE id = ?").run(key, id);
    fill(ctx);
  });
}
/** Puts other answers in place of the ones there were. Whoever had picked one that's gone hasn't guessed anymore. */
function remap(ctx: Ctx, q: QuestionRow, choices: string[]) {
  const was = JSON.parse(q.choices) as string[];
  const rows = ctx.db.prepare("SELECT person_id, picks FROM guesses WHERE question_id = ? AND picks IS NOT NULL").all(q.id) as { person_id: string; picks: string }[];
  for (const g of rows) {
    const picks = (JSON.parse(g.picks) as number[]).map((n) => choices.indexOf(was[n])).sort((a, b) => a - b);
    ctx.db.prepare("UPDATE guesses SET picks = ? WHERE question_id = ? AND person_id = ?").run(picks.includes(-1) ? null : JSON.stringify(picks), q.id, g.person_id);
  }
  ctx.db.prepare("UPDATE questions SET choices = ? WHERE id = ?").run(JSON.stringify(choices), q.id);
}

/** The questions that pass the item, of one show whose answers I've looked at, oldest first. One that everyone votes on waits until I've seen who won. */
export function seen(ctx: Ctx, titleId: string, rows = rowsFor(ctx, titleId)): QuestionRow[] {
  const mine = ctx.db.prepare("SELECT 1 FROM guesses WHERE question_id = ? AND person_id = ? AND opened >= ?");
  return rows.filter((q) => q.weekly === "home" && q.answer !== null && q.vote_by === null && mine.get(q.id, ctx.me!.id, q.tied === null ? 1 : 2)).sort((a, b) => a.locks - b.locks);
}
/** Who had it right, or was the closest, of the people still in the group. */
export const winners = (ctx: Ctx, q: QuestionRow): string[] => wonOn(ctx, q) ?? [];
/** The last time somebody was right, and who was. When nobody is, it stays where it was. */
const lastWin = (ctx: Ctx, rows: QuestionRow[]) => rows.reduce<{ q: QuestionRow; who: string[] } | null>((held, q) => {
  const who = winners(ctx, q);
  return who.length ? { q, who } : held;
}, null);

/** What to send with each weekly question of one show. */
export function weeklyFor(ctx: Ctx, rows: QuestionRow[]): (q: QuestionRow) => Weekly {
  const known = rows.length ? seen(ctx, rows[0].title_id, rows) : [];
  return (q) => {
    const before = known.filter((x) => x.locks < q.locks);
    const gone = new Set(before.filter((x) => x.leaves).flatMap((x) => (JSON.parse(x.answer!) as number[]).map((n) => (JSON.parse(x.choices) as string[])[n])));
    const choices = JSON.parse(q.choices) as string[];
    return {
      yesno: q.kind === "yesno",
      pass: q.weekly === "home",
      gone: q.kind === null || isNames(q.kind) ? choices.flatMap((c, n) => (gone.has(c) ? [n] : [])) : [],
      from: q.weekly === "home" && known.includes(q) ? (lastWin(ctx, before)?.who ?? []) : [],
    };
  };
}

/** What's passed around on a show, as far as I can know: the scroll waits until I've seen the episode it's from, and isn't in what everyone gets the same of, which is asked for by nobody (`liveFor`). */
export const itemOf = (ctx: Ctx, t: TitleRow): ItemId => (hasScroll(t) && ctx.me && hasSeen(ctx, t, SCROLL.episode) ? "scroll" : itemFor(showFor(t)));
/** What somebody is holding, and which question they got it for. */
export interface Held {
  item: ItemId;
  title: string;
  question: string;
}
/** What each person is holding, as far as I've seen. A guest hears nothing about questions, so nothing is held for one to see. */
export function heldBy(ctx: Ctx): Map<string, Held> {
  if (!ctx.me || ctx.visit) return new Map();
  const shows = on(ctx).filter((t) => t.weekly).sort((a, b) => setupOf(b)!.since.localeCompare(setupOf(a)!.since));
  for (const t of shows) {
    const won = lastWin(ctx, seen(ctx, t.id));
    if (won) return new Map(won.who.map((id) => [id, { item: itemOf(ctx, t), title: t.id, question: won.q.id }]));
  }
  return new Map();
}

/** Who's reminded to have a show's things drawn: whoever has been in the group longest, who most likely started it. */
const keeperOf = (ctx: Ctx) => ctx.db.prepare("SELECT id FROM people WHERE group_id = ? AND guest = 0 ORDER BY joined_at, rowid LIMIT 1").get(ctx.group.id) as { id: string } | undefined;
export const isKeeper = (ctx: Ctx, personId: string) => keeperOf(ctx)?.id === personId;

/** The shows that are on or coming up, with something still to draw. */
export function drawings(ctx: Ctx): State["drawings"] {
  const picked = getTitle(ctx.db, ctx.group.id, getRound(ctx.db, ctx.group.id)?.picked_id), all = nowOn(ctx);
  return [...all, ...(picked && !all.some((t) => t.id === picked.id) ? [picked] : [])]
    .filter((t) => !t.no_drawings)
    .map((t) => ({ title: t.id, name: fullName(t), missing: toAsk(checklistFor(t, !!setupOf(t)?.asks.some((a) => a.pass)), t) }))
    .filter((x) => x.missing.length);
}
/** Tells them once when there's something to draw, once more for an item that's still missing a few episodes in, and for the prize once it can be asked for. */
export function remind(ctx: Ctx) {
  const keeper = keeperOf(ctx);
  if (!keeper) return;
  for (const d of drawings(ctx)) {
    const t = getTitle(ctx.db, ctx.group.id, d.title)!;
    const note = (about: string, subject: string) =>
      tell(ctx, [keeper], { about, titleId: t.id, subject, body: "Ask now so it's ready for everyone.", button: "See what's missing", path: `/drawings/${t.id}` });
    if (t.watched === 0) note(`drawings:${t.id}`, `Ask for art for ${t.name} before you start`);
    else {
      if (t.watched >= ITEM_BY && d.missing.includes("item")) note(`item:${t.id}`, `${t.name} is missing art for the item that gets passed around`);
      if (d.missing.includes("prize")) note(`prize:${t.id}`, `Ask for art for the ${t.name} prize`);
    }
  }
}
/** What whoever gets the reminder has said they won't add art for. */
export const noArt = (ctx: Ctx) => (ctx.db.prepare("SELECT id FROM titles WHERE group_id = ? AND no_drawings = 1").all(ctx.group.id) as { id: string }[]).map((x) => x.id);
/** They won't add art for this one (one season of a show: the owner's choice, 30 December 2026, over every season of it), or with `back`, they will after all. */
export function noDrawings(ctx: Ctx, titleId: string, back: unknown) {
  const t = getTitle(ctx.db, ctx.group.id, titleId);
  if (!t) throw new HttpError(404, "That isn't here anymore.");
  if (!isKeeper(ctx, ctx.me!.id)) throw new HttpError(403, "Only whoever gets the reminder can change that.");
  ctx.db.prepare("UPDATE titles SET no_drawings = ? WHERE id = ?").run(back === true ? 0 : 1, t.id);
}
