import { heldBy } from "./weekly.ts";
import { newId, tx } from "./db.ts";
import { HttpError } from "./errors.ts";
import { target } from "./actions.ts";
import { type Ctx, thereOn } from "./context.ts";
import { seenOn } from "./prizes.ts";
import { getPeople, hitsOn } from "./rows.ts";
import { tonight } from "./together.ts";
import { MOST_THROWN, type Thrown, type Tooled, type Used, type Volley, asSent, readThrown, readTooled, readUsed } from "../../shared/thrown.ts";
import { MOST_WAITING } from "../../shared/toss.ts";

// Popcorn going between phones that have Now open, or Start together before it starts. Which phones those are is kept in memory, like live.ts,
// and nothing says so: only throwing, using a tool on somebody, or tapping what somebody is holding, shows that they're here.

/**
 * Popcorn thrown on this person's screen. What hit someone is saved until it has landed on theirs too, right away if they're here or the next
 * time they open the app. No message goes out about it, and past MOST_WAITING the rest isn't saved, so nobody can be buried. A guest has no Now
 * for it to wait on, so what hits them is only for right away, and they only throw on their own night. What was blocked didn't hit anyone, so it
 * isn't saved. Answers with the pieces, what each
 * person's are saved as, and who can see them: the group and tonight's guests.
 */
export function throwPopcorn(ctx: Ctx, sent: unknown): { thrown: Thrown[]; saved: Map<string, string>; there: string[] } {
  const night = tonight(ctx)?.night.id;
  if (ctx.visit && !night) throw new HttpError(409, "You can throw popcorn on the night.");
  const thrown = Array.isArray(sent) && sent.length > 0 && sent.length <= MOST_THROWN ? sent.map(readThrown) : [null];
  if (!thrown.every((t) => t !== null)) throw new HttpError(400, `Throw between 1 and ${MOST_THROWN} pieces at once.`);
  const people = thereOn(ctx, night), there = people.map((p) => p.id);
  const at = new Map<string, number>();
  for (const t of thrown) {
    if (t.to !== null && target(ctx, t.to, people) && !t.blocked) at.set(t.to, (at.get(t.to) ?? 0) + 1);
    if (t.from !== null && !there.includes(t.from)) t.from = null;
  }
  const saved = new Map<string, string>();
  tx(ctx.db, () => {
    for (const p of people) {
      const pieces = at.get(p.id), room = MOST_WAITING - hitsOn(ctx.db, p.id).reduce((sum, h) => sum + h.pieces, 0);
      if (!pieces || p.guest || room <= 0) continue;
      const id = newId();
      ctx.db.prepare("INSERT INTO hits (id, to_id, from_id, pieces) VALUES (?, ?, ?, ?)").run(id, p.id, ctx.me!.id, Math.min(pieces, room));
      saved.set(p.id, id);
    }
  });
  return { thrown, saved, there };
}

/**
 * Something somebody is holding has been tapped on Now, their own or anyone else's, or they've tapped their own box while everyone gets ready, so
 * every phone there is told. A guest has no Now, so they only ever use their own, on their own night. Not everyone sees a prize that somebody is
 * holding (`seenOn`), so each is told about what they see there. Answers with that for each person, by id.
 */
export function tapHand(ctx: Ctx, sent: unknown): Map<string, Used> {
  const said = readUsed(sent), night = tonight(ctx)?.night.id, people = thereOn(ctx, night);
  if (!said) throw new HttpError(400, "Tap what somebody is holding.");
  if (ctx.visit && (!night || said.of !== ctx.me!.id || said.left)) throw new HttpError(409, "You can use what you're holding on the night.");
  const p = people.find((x) => x.id === said.of);
  if (!p) throw new HttpError(404, "That person isn't here anymore.");
  // Who has the item that gets passed around depends on what each person has looked at, so only those who see it on them are told.
  if (said.left) {
    if (!heldBy(ctx).has(p.id)) throw new HttpError(409, `${p.name} doesn't have it anymore.`);
    delete said.to;
    return new Map(people.filter((x) => heldBy({ ...ctx, me: x }).has(p.id)).map((x) => [x.id, { ...said, hand: seenOn({ ...ctx, me: x }, p).hand }]));
  }
  if (seenOn(ctx, p).hand === "none") throw new HttpError(409, `${p.name} isn't holding anything.`);
  if (!people.some((x) => x.id === said.to)) delete said.to;
  return new Map(people.map((x) => [x.id, { ...said, hand: seenOn({ ...ctx, me: x }, p).hand }] as const).filter(([, used]) => used.hand !== "none"));
}

/** A tool out of the tray on Now has hit somebody, tickled them until they sneezed, or sprayed them. Nothing is saved, so it's only for whoever is there. A guest has no Now. Answers with what it was. */
export function useTool(ctx: Ctx, sent: unknown): Tooled {
  const did = readTooled(sent);
  if (!did) throw new HttpError(400, "Throw a tool at somebody.");
  if (!getPeople(ctx.db, ctx.group.id).some((p) => p.id === did.to)) throw new HttpError(404, "That person isn't here anymore.");
  return asSent(did);
}

/** Somebody has something else on, or in their hand, and it's tried out right away. Or they've moved something around the boxes (scenery.ts). So the group's phones that have boxes to throw at ask again now, not whenever they next would. */
export function tellChanged(ctx: Ctx, tossing: Tossing) {
  const by = ctx.me!.id, there = getPeople(ctx.db, ctx.group.id).map((p) => p.id);
  tossing.tell(ctx.group.id, by, (id): Volley | null => (there.includes(id) ? { by, thrown: [], dressed: true, saved: null } : null));
}

export interface Tossing {
  /** Adds a phone. Call what it answers with once it's gone. */
  join(groupId: string, personId: string, send: (data: string) => void): () => void;
  /** Sends something to every phone in a group but those of whoever did it, who has seen it already. `what` is what one person is sent, or null for nothing. */
  tell(groupId: string, by: string, what: (personId: string) => unknown): void;
}

export function createTossing(): Tossing {
  const phones = new Set<{ groupId: string; personId: string; send: (data: string) => void }>();
  return {
    join(groupId, personId, send) {
      const phone = { groupId, personId, send };
      phones.add(phone);
      // Something has to be sent for the phone to hear that it's connected.
      send("null");
      return () => void phones.delete(phone);
    },
    tell(groupId, by, what) {
      for (const p of phones) {
        const sent = p.groupId === groupId && p.personId !== by ? what(p.personId) : null;
        if (sent) p.send(JSON.stringify(sent));
      }
    },
  };
}
