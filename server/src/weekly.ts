import { words } from "./actions.ts";
import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { type Ctx, everyone, tell } from "./context.ts";
import { type QuestionRow, begunTo, hasSeen, rowsFor } from "./questions.ts";
import { type TitleRow, booked, getRound, getTitle } from "./rows.ts";
import { checklistFor, toAsk } from "../../shared/checklist.ts";
import { showFor } from "../../shared/outfit.ts";
import { MOST_ASK, MOST_CHOICE, isRight, lastLock, twice } from "../../shared/questions.ts";
import { fullName } from "../../shared/rules.ts";
import type { State } from "../../shared/types.ts";
import { HOME, ITEM_BY, type ItemId, MOST_OWN, MOST_PEOPLE, PROPOSE, SCROLL, type Weekly, type WeeklySetup, hasScroll, itemFor } from "../../shared/weekly.ts";

// Weekly questions (shared/weekly.ts). They're rows in `questions` like any other, asked by nobody, one of each for the next episode. Who holds the
// item isn't saved anywhere: it's worked out from the answers, so putting one right moves it, and somebody who hasn't looked still sees who had it.

interface Stored extends WeeklySetup {
  own: { id: string; words: string; yesno: boolean }[];
  /** When it was first set up. With two shows going, the newer one's item is the one that's held. */
  since: string;
}
const setupOf = (t: Pick<TitleRow, "weekly">) => (t.weekly ? (JSON.parse(t.weekly) as Stored) : null);
export const weeklySetup = (t: TitleRow): WeeklySetup | null => {
  const s = setupOf(t);
  return s && { people: s.people, home: s.home, ask: s.ask, leaves: s.leaves, propose: s.propose, own: s.own.map(({ words, yesno }) => ({ words, yesno })) };
};

const YES_NO = ["Yes", "No"];
/** What a setup asks every week. */
const asks = (s: Stored) => [
  ...(s.home ? [{ key: "home", words: s.ask, yesno: false, leaves: s.leaves }] : []),
  ...(s.propose ? [{ key: "propose", words: PROPOSE, yesno: true, leaves: false }] : []),
  ...s.own.map((o) => ({ key: `own:${o.id}`, words: o.words, yesno: o.yesno, leaves: false })),
];

const on = (ctx: Ctx) => ctx.db.prepare("SELECT * FROM titles WHERE group_id = ? ORDER BY rowid").all(ctx.group.id) as unknown as TitleRow[];
const isOn = (ctx: Ctx, t: TitleRow) => t.status === "now" || booked(ctx.db, ctx.group.id).has(t.id);

/** Asks what's due about the next episode. Safe to run as often as anyone likes. */
export function fill(ctx: Ctx) {
  for (const row of on(ctx)) {
    const s = setupOf(row);
    if (!s || !isOn(ctx, row)) continue;
    const t = getTitle(ctx.db, ctx.group.id, row.id)!;
    const next = begunTo(ctx, t) + 1, last = lastLock(t);
    if (!Number.isFinite(next) || (last !== null && next > last)) continue;
    const add = ctx.db.prepare(
      "INSERT OR IGNORE INTO questions (id, title_id, words, choices, one, asked_after, locks, prize, asked_at, weekly, yesno, leaves) VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?, ?)",
    );
    // Who's gone is left in, and hidden for whoever has seen them go (`weeklyFor`), so asking never tells anyone what happened.
    for (const a of asks(s)) add.run(newId(), t.id, a.words, JSON.stringify(a.yesno ? YES_NO : s.people), a.yesno ? 1 : 0, next, ctx.now.toISOString(), a.key, a.yesno ? 1 : 0, a.leaves ? 1 : 0);
  }
}

/** Sets them up, changes them, or with nothing to ask, stops them. What's already locked stays as it was. */
export function setUp(ctx: Ctx, titleId: string, b: Record<string, unknown>) {
  tx(ctx.db, () => {
    const t = getTitle(ctx.db, ctx.group.id, titleId);
    if (!t || t.kind !== "show" || !isOn(ctx, t)) throw new HttpError(409, "You can only set these up for a show while it's on.");
    const was = setupOf(t);
    const home = b.home === true, propose = b.propose === true;
    const own = (Array.isArray(b.own) ? b.own : []).slice(0, MOST_OWN).map((o: { words?: unknown; yesno?: unknown }) => {
      const text = words(o?.words, "a question", MOST_ASK);
      return { id: was?.own.find((x) => x.words === text && x.yesno === (o.yesno === true))?.id ?? newId(), words: text, yesno: o.yesno === true };
    });
    // Only read when it's asked, so turning it off and on again keeps the wording.
    const ask = home && b.ask !== undefined ? words(b.ask, "a question", MOST_ASK) : (was?.ask ?? HOME);
    const leaves = typeof b.leaves === "boolean" ? b.leaves : (was?.leaves ?? true);
    const people = (Array.isArray(b.people) ? b.people : []).map((p) => words(p, "each name", MOST_CHOICE));
    const needsPeople = home || own.some((o) => !o.yesno);
    if (needsPeople && (people.length < 2 || people.length > MOST_PEOPLE)) throw new HttpError(400, `Type from 2 to ${MOST_PEOPLE} names of people on the show.`);
    const same = twice(people);
    if (same) throw new HttpError(400, `"${same}" is there twice. Take one out.`);
    const next: Stored = { people, home, ask, leaves, propose, own, since: was?.since ?? ctx.now.toISOString() };
    ctx.db.prepare("UPDATE titles SET weekly = ? WHERE id = ?").run(JSON.stringify(next), t.id);
    // The ones still open change along with it, and everybody's guess keeps the same people.
    const begun = begunTo(ctx, t), now = new Map(asks(next).map((a) => [a.key, a]));
    for (const q of rowsFor(ctx, t.id)) {
      if (!q.weekly || q.answer !== null || q.locks <= begun) continue;
      const a = now.get(q.weekly);
      // In other words it's another question, and what was guessed about the old one doesn't answer it.
      if (!a || a.words !== q.words) ctx.db.prepare("DELETE FROM questions WHERE id = ?").run(q.id);
      else {
        ctx.db.prepare("UPDATE questions SET leaves = ? WHERE id = ?").run(a.leaves ? 1 : 0, q.id);
        if (!q.yesno) remap(ctx, q, people);
      }
    }
    fill(ctx);
  });
}
function remap(ctx: Ctx, q: QuestionRow, people: string[]) {
  const was = JSON.parse(q.choices) as string[];
  const rows = ctx.db.prepare("SELECT person_id, picks FROM guesses WHERE question_id = ? AND picks IS NOT NULL").all(q.id) as { person_id: string; picks: string }[];
  for (const g of rows) {
    const picks = (JSON.parse(g.picks) as number[]).map((n) => people.indexOf(was[n])).filter((n) => n >= 0).sort((a, b) => a - b);
    ctx.db.prepare("UPDATE guesses SET picks = ? WHERE question_id = ? AND person_id = ?").run(JSON.stringify(picks), q.id, g.person_id);
  }
  ctx.db.prepare("UPDATE questions SET choices = ? WHERE id = ?").run(JSON.stringify(people), q.id);
}

/** The questions that pass the item, of one show whose answers I've looked at, oldest first. */
export function seen(ctx: Ctx, titleId: string, rows = rowsFor(ctx, titleId)): QuestionRow[] {
  const mine = ctx.db.prepare("SELECT 1 FROM guesses WHERE question_id = ? AND person_id = ? AND opened > 0");
  return rows.filter((q) => q.weekly === "home" && q.answer !== null && mine.get(q.id, ctx.me!.id)).sort((a, b) => a.locks - b.locks);
}
/** Who had it right, of the people still in the group. */
export function winners(ctx: Ctx, q: QuestionRow): string[] {
  const happened = JSON.parse(q.answer!) as number[], here = new Set(everyone(ctx).map((p) => p.id));
  return (ctx.db.prepare("SELECT person_id, picks FROM guesses WHERE question_id = ? AND picks IS NOT NULL").all(q.id) as { person_id: string; picks: string }[])
    .filter((g) => here.has(g.person_id) && isRight(JSON.parse(g.picks) as number[], happened))
    .map((g) => g.person_id);
}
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
      yesno: !!q.yesno,
      pass: q.weekly === "home",
      gone: q.yesno ? [] : choices.flatMap((c, n) => (gone.has(c) ? [n] : [])),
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
  const picked = getRound(ctx.db, ctx.group.id)?.picked_id;
  return on(ctx)
    .filter((t) => !t.no_drawings && (isOn(ctx, t) || t.id === picked))
    .map((t) => ({ title: t.id, name: fullName(t), missing: toAsk(checklistFor(t, !!setupOf(t)?.home), t) }))
    .filter((x) => x.missing.length);
}
/** Tells them once when there's something to draw, once more for an item that's still missing a few episodes in, and for the prize once it can be asked for. */
export function remind(ctx: Ctx) {
  const keeper = keeperOf(ctx);
  if (!keeper) return;
  for (const d of drawings(ctx)) {
    const t = getTitle(ctx.db, ctx.group.id, d.title)!;
    const note = (about: string, subject: string) =>
      tell(ctx, [keeper], { about, subject, body: "Ask now so it's ready for everyone.", button: "See what's missing", path: `/drawings/${t.id}` });
    if (t.watched === 0) note(`drawings:${t.id}`, `Ask for art for ${t.name} before you start`);
    else {
      if (t.watched >= ITEM_BY && d.missing.includes("item")) note(`item:${t.id}`, `${t.name} is missing art for the item that gets passed around`);
      if (d.missing.includes("prize")) note(`prize:${t.id}`, `Ask for art for the ${t.name} prize`);
    }
  }
}
/** Nothing to draw for this one. */
export function noDrawings(ctx: Ctx, titleId: string) {
  const t = getTitle(ctx.db, ctx.group.id, titleId);
  if (!t) throw new HttpError(404, "That isn't here anymore.");
  if (!isKeeper(ctx, ctx.me!.id)) throw new HttpError(403, "Only whoever gets the reminder can turn it off.");
  ctx.db.prepare("UPDATE titles SET no_drawings = 1 WHERE id = ?").run(t.id);
}
