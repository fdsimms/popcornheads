import { addTitle, castVote, startRound, startWatching } from "./actions.ts";
import { DEMO_COOKIE, createApp } from "./app.ts";
import type { Gifs } from "./klipy.ts";
import { NoCards } from "./apple.ts";
import { createCards } from "./cards.ts";
import { type Cast, type Phone, createCast } from "./cast.ts";
import { contextFor } from "./context.ts";
import { type DB, newId, newKey, openDb } from "./db.ts";
import { NoMailer } from "./mail.ts";
import { memoryFiles } from "./files.ts";
import { joinNight } from "./guests.ts";
import { addDevice, personWith } from "./members.ts";
import { NoPush } from "./push.ts";
import { type GroupRow, type PersonRow, getPeople } from "./rows.ts";
import { ASKED, COPIES, GUESSED, GUEST, HAVE, MISSED, NAMES, ON, PAST, PLAYS_ON, REACTED, SAID, SHELF, SINCE, STUCK, THERE, type Them, WATCHED, type Who } from "./script.ts";
import type { Sources } from "./sources.ts";
import { changeStickers } from "./stickers.ts";
import { dayIn, instantOf, timeIn } from "./time.ts";
import { throwPopcorn } from "./tossing.ts";
import { freeBoxes } from "../../shared/boxes.ts";
import { type Outfit, setsOut, surpriseOutfit } from "../../shared/outfit.ts";
import { addDays } from "../../shared/rules.ts";
import { AFTER } from "../../shared/talk.ts";
import { tapped } from "../../shared/thrown.ts";
import { readTime } from "../../shared/together.ts";

// The demo: trying out what normally takes a night with everyone there. It's the whole app again (app.ts) over a database of its own, kept in
// memory, with a group in it that's you and some pretend people (cast.ts). So everything works the way it really does, and nothing in it can
// reach the real group: there's no email and no notifications in it, and it isn't in the backups. It's gone when it hasn't been used for a while.

export interface Demo {
  app: ReturnType<typeof createApp>;
  /** Opens it as you. */
  key: string;
  tick: Cast["tick"];
  stop(): void;
}
export interface Demos {
  /** Starts one for someone, instead of any they had, and answers its key. */
  start(who: PersonRow, group: Real, testing?: boolean): string;
  /** The one a key opens, unless it's over. */
  find(key: string | undefined): Demo | null;
}
/** What the demo takes from your own group. */
type Real = Pick<GroupRow, "tz" | "own_countdown">;
interface Deps {
  sources: Sources;
  gifs?: Gifs;
  webUrl: string;
  now: () => Date;
}

const IDLE = 30 * 60_000;
const EVERY = 500;
/** A page that's showing asks how things are every 3 seconds (web/src/app.tsx). While none does, the pretend people wait too, or a few demos that were left open slow the real group down. */
const AWAY = 20_000;
/** Each has a database in memory, about 12 MB of it. Past this many, the one that hasn't been used for longest goes. */
const MOST = 6;
/** And this much of it is for the photos somebody sends in one. */
const PHOTOS = 8 * 1024 * 1024;

export function createDemos(deps: Deps): Demos {
  const all = new Map<string, { demo: Demo; of: string; used: number; timer: ReturnType<typeof setInterval> }>();
  const end = (key: string) => {
    const d = all.get(key);
    if (!d) return;
    clearInterval(d.timer);
    d.demo.stop();
    all.delete(key);
  };
  return {
    start(who, group, testing) {
      for (const [key, d] of all) if (d.of === who.id) end(key);
      // Finding one puts it last, so the first is the one to go.
      for (const key of all.keys()) if (all.size >= MOST) end(key);
      const demo = createDemo(deps, who, group, testing);
      const { key } = demo;
      const timer = setInterval(() => {
        const idle = deps.now().getTime() - all.get(key)!.used;
        if (idle > IDLE) return end(key);
        if (idle > AWAY) return;
        demo.tick().catch((e) => console.error("The demo's pretend people got stuck:", e));
      }, EVERY).unref();
      all.set(key, { demo, of: who.id, used: deps.now().getTime(), timer });
      return key;
    },
    find(key) {
      const d = key === undefined ? undefined : all.get(key);
      if (!d) return null;
      all.delete(key!);
      all.set(key!, { ...d, used: deps.now().getTime() });
      return d.demo;
    },
  };
}

export function createDemo({ sources, gifs, webUrl, now }: Deps, who: PersonRow, { tz, own_countdown }: Real, testing = false): Demo {
  const db = openDb(":memory:");
  const { groupId, you, them, guest } = seed(db, who, tz, now());
  // Who counts down is your group's choice, and there's no Settings in here to make it.
  db.prepare("UPDATE groups SET own_countdown = ? WHERE id = ?").run(own_countdown, groupId);
  const app = createApp({ db, files: memoryFiles(PHOTOS), sources, gifs, webUrl, now, mailer: new NoMailer(), push: new NoPush(), cards: createCards(db, new NoCards(), now), setupCode: newKey(), deliver: () => {}, cookie: DEMO_COOKIE, testing });
  const cast = createCast({ db, app, groupId, you: you.id, them, guest, now });
  return {
    app,
    key: you.key,
    tick: cast.tick,
    stop() {
      cast.stop();
      // Ends every connection that's still open. The database is let go of once nothing uses it.
      db.exec("DELETE FROM devices");
    },
  };
}

/** They hold something that does something you can see. Two of them can keep popcorn off. */
const HOLDS: Partial<Outfit>[] = [{ hand: "coconut" }, { hand: "machete" }, { hand: "flare-gun" }];

/** A group on the evening of its last two episodes, with something waiting for you on every screen. */
function seed(db: DB, who: PersonRow, tz: string, now: Date): { groupId: string; you: Phone; them: Phone[]; guest: Phone } {
  const groupId = newId();
  db.prepare("INSERT INTO groups (id, name, tz, invite_code, calendar_key, services, plays_on, checked_at, created_at) VALUES (?, 'Pretend group', ?, ?, ?, ?, ?, ?, ?)").run(groupId, tz, newKey(), newKey(), JSON.stringify(HAVE), JSON.stringify(PLAYS_ON), now.toISOString(), now.toISOString());
  const names = NAMES.filter((n) => n.toLowerCase() !== who.name.toLowerCase());
  const boxes = freeBoxes([who.box]);
  const phone = (p: Pick<PersonRow, "name" | "household" | "seat" | "box" | "outfit">): Phone => {
    const id = newId();
    db.prepare("INSERT INTO people (id, group_id, name, household, seat, box, outfit, email, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'nobody@example.com', ?)").run(id, groupId, p.name, p.household, p.seat, p.box, p.outfit, now.toISOString());
    return { id, key: addDevice(db, id, now) };
  };
  const you = phone({ ...who, household: 0, seat: 0 });
  const them = [1, 1, 2].map((household, i) => phone({ name: names[i], household, seat: i + 1, box: boxes[i], outfit: JSON.stringify({ ...surpriseOutfit(setsOut([])), ...HOLDS[i] }) }));
  const idOf = (x: Who) => (x === "you" ? you.id : them[x].id);
  // One of them has something on some evenings, so picking a night shows what that looks like.
  const theirs = [2, 4, 9].map((n) => dayIn(tz, new Date(now.getTime() + n * 86_400_000))).map((day) => ({ start: instantOf(day, "18:00", tz).toISOString(), end: instantOf(day, "23:00", tz).toISOString(), title: "" }));
  db.prepare("INSERT INTO calendars (person_id, source, url, events, read_at) VALUES (?, 'phone', NULL, ?, ?)").run(them[0].id, JSON.stringify(theirs), now.toISOString());
  const as = (x: Who) => contextFor(db, groupId, getPeople(db, groupId).find((p) => p.id === idOf(x))!, now);
  const { today } = as("you");

  const rate = db.prepare("INSERT INTO ratings (title_id, person_id, stars, line, hearts) VALUES (?, ?, ?, ?, ?)");
  for (const { t, daysAgo, theirs, yours } of PAST) {
    const id = addTitle(as(0), t, "done", addDays(today, -daysAgo));
    theirs.forEach(([stars, line, hearts], i) => rate.run(id, them[i].id, stars, line, JSON.stringify(hearts)));
    if (yours) rate.run(id, you.id, yours, "", "[]");
  }
  const on = addTitle(as(0), ON, "shelf");
  startWatching(as(0), on, WATCHED);
  // There's nobody in here to ask for drawings.
  db.prepare("UPDATE titles SET no_drawings = 1 WHERE id = ?").run(on);
  changeStickers(as(STUCK[0].by), { title: on, add: { id: newId(), ...STUCK[0].is } });

  // The last on the shelf goes first, so it's the oldest.
  const ideas = [...SHELF].reverse().map(({ t, by, votes }) => ({ id: addTitle(as(by), t, "shelf"), game: t.kind === "game", votes }));
  for (const { id } of ideas.filter((x) => x.game)) COPIES.forEach((playOn, i) => db.prepare("INSERT INTO copies (title_id, person_id, play_on) VALUES (?, ?, ?)").run(id, them[i].id, playOn));
  // Turns go round the homes, so after the second of a pair it's back to you.
  db.prepare("UPDATE groups SET last_picker_id = ? WHERE id = ?").run(them[1].id, groupId);
  startRound(as(0));
  for (const { id, votes } of ideas) votes.forEach((vote, i) => castVote(as(i as Them), id, vote));

  // A few minutes from now, so there's a night to answer about before it begins. Never past midnight, when it would be tomorrow's.
  const soon = new Date(now.getTime() + 3 * 60_000);
  const lastWeek = addDays(today, -7);
  const night = (day: string, at: string, state: string, can: Who[]) => {
    const id = newId();
    db.prepare("INSERT INTO nights (id, group_id, title_id, on_date, at_time, state, guest_code) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, groupId, on, day, at, state, state === "set" ? newKey() : null);
    for (const x of can) db.prepare("INSERT INTO night_answers (night_id, person_id, can) VALUES (?, ?, 1)").run(id, idOf(x));
    return id;
  };
  night(lastWeek, "20:30", "done", [0, 1, 2, "you"]);
  const tonight = night(today, dayIn(tz, soon) === today ? timeIn(tz, soon) : "23:59", "set", [0, 1, 2]);
  // There's nobody to send a link to in here, so the third of them has brought somebody.
  const { guest_code } = db.prepare("SELECT guest_code FROM nights WHERE id = ?").get(tonight) as { guest_code: string };
  const { key } = joinNight(db, guest_code, undefined, { name: names[GUEST], with: them[2].id }, now);
  const guest: Phone = { id: personWith(db, key!)!.id, key: key! };

  const wrote = db.prepare("INSERT INTO said (id, title_id, episode, person_id, kind, words, pieces, at, said_on, re_id, sent_at) VALUES (?, ?, ?, ?, 'words', ?, 0, ?, ?, (SELECT id FROM said WHERE title_id = ? AND episode = ? AND words = ?), ?)");
  const said = db.prepare("INSERT INTO said (id, title_id, episode, person_id, kind, words, pieces, at, said_on, to_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  const reacted = db.prepare("INSERT INTO reactions (id, said_id, person_id, at, what) VALUES (?, (SELECT id FROM said WHERE title_id = ? AND episode = ? AND words = ?), ?, ?, ?)");
  for (const episode of [THERE, MISSED]) {
    for (const [by, words] of GUESSED[episode]) said.run(newId(), on, episode, idOf(by), "guess", words, 0, 0, lastWeek, null);
    for (const [at, by, what, to] of SAID[episode]) {
      const words = typeof what === "string";
      said.run(newId(), on, episode, idOf(by), words ? "words" : "popcorn", words ? what : "", words ? 0 : what, readTime(at), lastWeek, to === undefined ? null : idOf(to));
    }
    for (const [at, by, what, words] of REACTED[episode]) reacted.run(newId(), on, episode, words, idOf(by), readTime(at), what);
    for (const [by, words, re] of SINCE[episode]) wrote.run(newId(), on, episode, idOf(by), words, AFTER, lastWeek, on, episode, re ?? null, instantOf(lastWeek, "23:30", tz).getTime());
    const seen: Who[] = episode === THERE ? ["you", 0, 1, 2] : [0, 1, 2];
    for (const x of seen) db.prepare("INSERT INTO places (title_id, episode, person_id, position, starts_at, alone, seen) VALUES (?, ?, ?, ?, NULL, 0, 1)").run(on, episode, idOf(x), readTime("44:00"));
  }
  for (const q of ASKED) {
    const id = newId();
    db.prepare("INSERT INTO questions (id, title_id, by_id, words, kind, choices, one, asked_after, locks, prize, season, answer, answered_after, asked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(id, on, idOf(q.by), q.words, q.kind ?? null, JSON.stringify(q.choices), q.one ? 1 : 0, q.after, q.locks, q.prize ? 1 : 0, q.prize ? 1 : 0, q.said ? JSON.stringify(q.happened) : null, q.said ? q.locks : null, now.toISOString());
    q.guesses.forEach((picks, i) => picks && db.prepare("INSERT INTO guesses (question_id, person_id, picks, wrote, opened) VALUES (?, ?, ?, ?, ?)").run(id, idOf(i < 3 ? (i as Them) : "you"), typeof picks === "string" ? "[]" : JSON.stringify(picks), typeof picks === "string" ? picks : null, q.said && i < 3 ? 1 : 0));
  }
  // Something for you to be hit by when you open Now.
  throwPopcorn(as(2), [0, 1, 2, 3].map((piece) => tapped({ id: idOf(2), flavor: "butter" }, you.id, true, piece)));
  return { groupId, you, them, guest };
}
