import { type DB, newId, newKey, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { whenText, words } from "./actions.ts";
import { type Ctx, contextFor, everyone, hasBegun, tell, thereOn } from "./context.ts";
import { addDevice, outfitFor, same, withFrom } from "./members.ts";
import { type NightRow, type PersonRow, getGroup, guestsOf } from "./rows.ts";
import { leave } from "./talk.ts";
import { instantOf } from "./time.ts";
import { LASTS } from "./together.ts";
import { GUEST_BOX } from "../../shared/boxes.ts";
import { firstOutfit } from "../../shared/outfit.ts";
import { MOST_GUESTS, addDays, dayText } from "../../shared/rules.ts";

// Guests: people who join every once in a while and aren't in the group. One night's link lets them in for that night and nothing else, with a name
// and no email, and their phone knows them the next time they're sent one (the owner's choice, 27 December 2026, over signing in once with an email).
// Everything a guest is sent is `guestState` (views.ts), and everything they can ask for is in FOR_GUESTS (app.ts).

const GONE = "That link doesn't work anymore. The date may have been moved or called off. Ask someone in the group for a new link.";
const OVER = "That's over. Ask someone in the group for a link to the next one.";

function nightWith(db: DB, code: string): NightRow {
  const n = db.prepare("SELECT * FROM nights WHERE guest_code = ?").get(code) as unknown as NightRow | undefined;
  if (!n) throw new HttpError(404, GONE);
  return n;
}
/** Until the night is over: at midnight, or some hours after it began when that's later. */
const canJoin = (ctx: Ctx, n: NightRow) => ctx.today <= n.on_date || ctx.now.getTime() - instantOf(n.on_date, n.at_time, ctx.group.tz).getTime() < LASTS;

/** What a link opens for whoever has it. `who` is who their phone says they are, if it knows. */
export function invited(db: DB, code: string, who: PersonRow | undefined, now: Date): { ctx: Ctx; night: NightRow; state: "in" | "open" | "over"; back: PersonRow | null } {
  const night = nightWith(db, code);
  const ctx = contextFor(db, night.group_id, null, now);
  const known = who?.group_id === night.group_id ? who : null;
  // Someone who's coming can open it for as long as opening the app shows them the night (`contextFor`).
  const coming = !!known?.guest && night.on_date >= addDays(ctx.today, -1) && guestsOf(db, night.id).some((g) => g.id === known.id);
  return { ctx, night, state: (known && !known.guest) || coming ? "in" : canJoin(ctx, night) ? "open" : "over", back: known?.guest ? known : null };
}

/** Lets someone in for the night, as whoever their phone knows them as (`again`) or as someone new. Answers their device's key, when it's a new one. */
export function joinNight(db: DB, code: string, who: PersonRow | undefined, b: Record<string, unknown>, now: Date): { groupId: string; key: string | null } {
  return tx(db, () => {
    const { ctx, night, state, back: known } = invited(db, code, who, now);
    const groupId = night.group_id;
    if (state === "in") return { groupId, key: null };
    if (state === "over") throw new HttpError(409, OVER);
    // Their own sign-in is worth more than one night, so it's never replaced with a guest's.
    if (who && !who.guest) throw new HttpError(409, `You're signed in to ${getGroup(db, who.group_id).name} here. Open this link in another browser, or in a private window.`);
    const back = b.again === true ? known : null;
    if (b.again === true && !back) throw new HttpError(409, "This phone doesn't know you anymore. Type your name.");
    const guests = guestsOf(db, night.id);
    if (guests.length >= MOST_GUESTS) throw new HttpError(409, `${MOST_GUESTS} guests is the most for one date.`);
    const name = back?.name ?? words(b.name, "your name", 30);
    const there = thereOn(ctx, night.id).find((p) => same(p.name, name));
    if (there) {
      const you = there.guest ? "open this link where you opened it the first time" : "sign in instead";
      throw new HttpError(409, `${there.name} is already ${there.guest ? "coming" : "in the group"}. If that's you, ${you}. If not, add a last initial so people can tell you apart.`);
    }
    const beside = withFrom(b.with, thereOn(ctx, night.id));
    // Everyone in one room is with the same person, so it doesn't matter which of them someone picks.
    const room = beside?.guest ? ((db.prepare("SELECT with_id FROM guests WHERE night_id = ? AND person_id = ?").get(night.id, beside.id) as { with_id: string | null }).with_id ?? beside.id) : (beside?.id ?? null);
    const id = back?.id ?? addGuest(db, groupId, name, now);
    db.prepare("INSERT INTO guests (night_id, person_id, with_id) VALUES (?, ?, ?)").run(night.id, id, room === id ? null : room);
    // The others see for themselves once it's on.
    if (!hasBegun(ctx, night)) {
      tell(ctx, everyone(ctx), {
        about: `guest:${night.id}:${id}`,
        onNight: night.id,
        subject: `${name} is coming on ${dayText(night.on_date, ctx.today)}`,
        body: `${name} is coming as a guest on ${whenText(ctx, night)}. If you don't know who that is, you can remove them where you see the date.`,
        button: "See the details",
        path: "/",
      });
    }
    return { groupId, key: back ? null : addDevice(db, id, now) };
  });
}
function addGuest(db: DB, groupId: string, name: string, now: Date): string {
  const id = newId();
  const { low } = db.prepare("SELECT MIN(household) AS low FROM people WHERE group_id = ?").get(groupId) as { low: number };
  db.prepare("INSERT INTO people (id, group_id, name, household, seat, box, outfit, email, emails, joined_at, guest) VALUES (?, ?, ?, ?, 0, ?, ?, '', 0, ?, 1)")
    .run(id, groupId, name, Math.min(low, 0) - 1, GUEST_BOX, JSON.stringify(firstOutfit()), now.toISOString());
  return id;
}

/** What a guest can change about themselves: what their box is dressed in. */
export const dress = (ctx: Ctx, b: Record<string, unknown>) => ctx.db.prepare("UPDATE people SET outfit = ? WHERE id = ?").run(JSON.stringify(outfitFor(ctx.db, ctx.me!, b.outfit)), ctx.me!.id);

const takeOff = (ctx: Ctx, nightId: string, personId: string) => {
  leave(ctx, nightId, personId);
  ctx.db.prepare("DELETE FROM guests WHERE night_id = ? AND person_id = ?").run(nightId, personId);
};
/** A guest can't make it after all. The link still works, in case they can. */
export function cantCome(ctx: Ctx) {
  const n = ctx.visit!;
  tx(ctx.db, () => {
    takeOff(ctx, n.id, ctx.me!.id);
    if (hasBegun(ctx, n)) return;
    tell(ctx, everyone(ctx), { about: `guest-out:${n.id}:${ctx.me!.id}`, onNight: n.id, subject: `${ctx.me!.name} can't make ${dayText(n.on_date, ctx.today)}`, body: `${ctx.me!.name} was coming as a guest on ${whenText(ctx, n)}, and can't make it.`, button: "See the details", path: "/" });
  });
}
/**
 * Takes a guest off a night, along with what they said during it and any popcorn of theirs still waiting for someone. Anyone in the group can, because anyone with the link can get in, and it gets a new
 * link so that they can't come straight back. What they said on other nights stays.
 */
export function removeGuest(ctx: Ctx, nightId: string, personId: unknown) {
  tx(ctx.db, () => {
    const { db, group } = ctx;
    const n = db.prepare("SELECT * FROM nights WHERE id = ? AND group_id = ? AND state <> 'asked'").get(nightId, group.id) as unknown as NightRow | undefined;
    const g = n && guestsOf(db, n.id).find((p) => p.id === personId);
    if (!g) throw new HttpError(404, "They aren't coming that day anymore.");
    takeOff(ctx, n.id, g.id);
    const title = n.instead_id ?? n.title_id;
    db.prepare("DELETE FROM reactions WHERE person_id = ? AND said_id IN (SELECT id FROM said WHERE title_id = ? AND said_on >= ?)").run(g.id, title, n.on_date);
    db.prepare("DELETE FROM said WHERE person_id = ? AND title_id = ? AND said_on >= ?").run(g.id, title, n.on_date);
    db.prepare("DELETE FROM hits WHERE from_id = ?").run(g.id);
    db.prepare("UPDATE nights SET guest_code = ? WHERE id = ?").run(newKey(), n.id);
  });
}
