import { type DB, newId } from "./db.ts";
import { HttpError } from "./errors.ts";
import type { Ctx } from "./context.ts";
import { type PersonRow, type TitleRow, getPeople, outfitsOf } from "./rows.ts";
import { type Outfit, type Part, type ShowId, prizesOn, putBack, savedOutfit, setsOut, showFor } from "../../shared/outfit.ts";
import { pickedText } from "../../shared/questions.ts";
import type { Kind, Prize } from "../../shared/types.ts";

// What people have won by having the closest guess (questions.ts). It's kept as what it was about and not as something to wear, so winning works
// before the prize is drawn, and they have it once it is.
//
// Someone with a prize on guessed better than everyone else, which gives away what happened. So until you've looked at who won yourself, you see
// them with what they had on before (`seenOn`).

interface PrizeRow {
  id: string;
  person_id: string;
  question_id: string | null;
  kind: Kind;
  name: string;
  words: string;
  picked: string;
  won_on: string;
  /** Whether I've looked at who won. */
  opened: number;
}
/** Everything the group has won that `me` can know about. One whose question has gone isn't giving anything away anymore. */
const prizesIn = (db: DB, groupId: string, me: string | null) =>
  (
    db
      .prepare(
        `SELECT z.*, z.question_id IS NULL OR EXISTS (SELECT 1 FROM guesses g WHERE g.question_id = z.question_id AND g.person_id = ? AND g.opened = 2) AS opened
         FROM prizes z JOIN people p ON p.id = z.person_id WHERE p.group_id = ? ORDER BY z.rowid`,
      )
      .all(me, groupId) as unknown as PrizeRow[]
  ).filter((z) => z.opened);
/** Who has a question's prize. */
export const wonIt = (ctx: Ctx, questionId: string) => (ctx.db.prepare("SELECT person_id FROM prizes WHERE question_id = ? ORDER BY rowid").all(questionId) as { person_id: string }[]).map((z) => z.person_id);
export const prizesFor = (ctx: Ctx): Prize[] =>
  prizesIn(ctx.db, ctx.group.id, ctx.me!.id).map((z) => ({ id: z.id, person: z.person_id, kind: z.kind, name: z.name, words: z.words, picked: JSON.parse(z.picked) as string[], on: z.won_on }));

/** Which sets there are to pick from here (`setsOut`): what the group has on or has finished, and what somebody has won something for. */
export function setsFor(ctx: Ctx): ShowId[] {
  const had = ctx.db
    .prepare(
      `SELECT kind, name, CASE WHEN status IN ('now', 'aside') THEN ? ELSE finished_on END AS day FROM titles WHERE group_id = ? AND (status IN ('now', 'aside') OR (status IN ('done', 'quit') AND finished_on IS NOT NULL))
       UNION ALL SELECT z.kind, z.name, z.won_on FROM prizes z JOIN people p ON p.id = z.person_id WHERE p.group_id = ?`,
    )
    .all(ctx.today, ctx.group.id, ctx.group.id) as { kind: Kind; name: string; day: string }[];
  return setsOut(had.map(({ day, ...t }) => ({ ...t, on: day })));
}

/** Which parts of an outfit are prizes that person hasn't won, going by the prizes `me` can know about. */
function unwon(prizes: PrizeRow[], person: string, outfit: Outfit): Part[] {
  const on = prizesOn(outfit);
  return on.length ? on.filter(({ from }) => !prizes.some((z) => z.person_id === person && showFor(z) === from)).map((x) => x.part) : [];
}
const hadOn = (p: Pick<PersonRow, "had_on">) => JSON.parse(p.had_on) as Record<string, unknown>;

/** What somebody has on, as I see it. A guest never hears about a question, so there's nothing for a prize to give away to one. */
export function seenOn(ctx: Ctx, p: PersonRow): Outfit {
  const outfit = savedOutfit(p.outfit, p.box);
  if (!ctx.me || ctx.visit || ctx.me.id === p.id || !prizesOn(outfit).length) return outfit;
  return putBack(outfit, unwon(prizesIn(ctx.db, p.group_id, ctx.me.id), p.id, outfit), hadOn(p), p.box);
}

/** What I see in somebody's hand when they've used `hand`, whatever they've picked up since. */
export const seenUsing = (ctx: Ctx, p: PersonRow, hand: Outfit["hand"]): Outfit["hand"] => seenOn(ctx, { ...p, outfit: JSON.stringify({ ...savedOutfit(p.outfit, p.box), hand }) }).hand;

/** Refuses a prize somebody hasn't won, or hasn't looked to see that they have. */
export function checkWon(db: DB, me: PersonRow, outfit: Outfit) {
  if (prizesOn(outfit).length && unwon(prizesIn(db, me.group_id, me.id), me.id, outfit).length) throw new HttpError(403, "Part of that has to be won, and you haven't won it. Pick something else, then try again.");
}
/** What to remember someone having on before a prize, as JSON, now that they're changing into `next`. */
export function before(me: PersonRow, next: Outfit): string {
  const was = savedOutfit(me.outfit, me.box), prizes = new Set(prizesOn(was).map((x) => x.part)), had = hadOn(me);
  return JSON.stringify(Object.fromEntries(prizesOn(next).map(({ part }) => [part, prizes.has(part) ? had[part] : was[part]])));
}

/**
 * Gives a question's prize to whoever won it, which is nobody while that's being voted on. When what happened has been corrected, whoever hasn't won
 * it anymore loses it, and has back on what they were wearing before.
 */
export function giveOut(ctx: Ctx, q: { id: string; words: string; choices: string }, t: TitleRow, won: string[]) {
  const { db } = ctx, choices = JSON.parse(q.choices) as string[];
  db.prepare("DELETE FROM prizes WHERE question_id = ? AND person_id NOT IN (SELECT value FROM json_each(?))").run(q.id, JSON.stringify(won));
  const guess = db.prepare("SELECT picks FROM guesses WHERE question_id = ? AND person_id = ?");
  const add = db.prepare("INSERT OR IGNORE INTO prizes (id, person_id, question_id, kind, name, words, picked, won_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  for (const id of won) add.run(newId(), id, q.id, t.kind, t.name, q.words, JSON.stringify(pickedText(JSON.parse((guess.get(q.id, id) as { picks: string }).picks) as number[], choices)), ctx.today);
  // Everything anyone still has, whoever knows about it.
  const left = db.prepare("SELECT z.* FROM prizes z JOIN people p ON p.id = z.person_id WHERE p.group_id = ?").all(ctx.group.id) as unknown as PrizeRow[];
  for (const p of getPeople(db, ctx.group.id)) {
    const worn = savedOutfit(p.outfit, p.box), lost = unwon(left, p.id, worn);
    if (lost.length) db.prepare("UPDATE people SET outfit = ?, had_on = '{}' WHERE id = ?").run(JSON.stringify(putBack(worn, lost, hadOn(p), p.box)), p.id);
    for (const { id, outfit } of outfitsOf(db, p)) {
      const parts = unwon(left, p.id, outfit);
      if (parts.length) db.prepare("UPDATE outfits SET outfit = ? WHERE id = ?").run(JSON.stringify(putBack(outfit, parts, {}, p.box)), id);
    }
  }
}
