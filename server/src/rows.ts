import type { DB } from "./db.ts";
import { episodesText, gameNights, hasCome } from "../../shared/rules.ts";
import { savedOutfit } from "../../shared/outfit.ts";
import type { Kind, ReleaseState, When } from "../../shared/types.ts";

// The tables as they're read, and the few reads nearly everything needs.

export interface GroupRow {
  id: string;
  name: string;
  tz: string;
  invite_code: string;
  calendar_key: string;
  last_picker_id: string | null;
  checked_on: string | null;
  checked_at: string | null;
  services: string;
  plays_on: string;
  night_minutes: number;
  own_countdown: number;
  /** Whoever started it, who draws the things to wear (wanted.ts). Null once they've left. */
  started_by: string | null;
}
export interface PersonRow {
  id: string;
  group_id: string;
  name: string;
  /** Everyone who watches in the same room has the same number. */
  household: number;
  /** The order they joined in, which is the order they're listed and pick in. */
  seat: number;
  /** What color their popcorn box is, as an index into BOXES. */
  box: number;
  /** What it's dressed in, as JSON, or empty: read it with `savedOutfit` (shared/outfit.ts). */
  outfit: string;
  /** What they had on where they're wearing a prize, as JSON (prizes.ts). */
  had_on: string;
  /** What they sign in with. Empty only for someone who joined before that and hasn't added it. */
  email: string;
  /** 1 unless they've turned off messages by email. */
  emails: number;
  /** What they want to be notified of from the chat: replies to them during a show, and what's said after the end. */
  ping_replies: number;
  ping_after: number;
  joined_at: string;
  /** 1 for a guest, who isn't in the group (guests.ts). */
  guest: number;
}
export interface TitleRow {
  id: string;
  group_id: string;
  kind: Kind;
  name: string;
  season: number | null;
  episodes: number | null;
  per_night: number;
  /** What somebody said, or worked out from how long a game takes. `set_nights` is only what was said. */
  nights: number | null;
  set_nights: number | null;
  hours: number | null;
  where_on: string;
  art: string | null;
  wide: string | null;
  source: string | null;
  source_id: string | null;
  added_by: string | null;
  why: string;
  /** `now` is the one pinned to the top. One that's `aside` is on too, further down Now. */
  status: "shelf" | "picked" | "now" | "aside" | "done" | "quit";
  back_on: string | null;
  /** Somebody tapped Take a break. */
  on_break: number;
  back_weekly: number;
  watched: number;
  finished_on: string | null;
  /** An `Ended` as JSON (actions.ts). Null for what was never on. */
  ended_from: string | null;
  /** How the scenery was when it was finished, as a JSON list (scenery.ts). */
  scene: string | null;
  /** What was behind it then. Null when nobody had picked it. */
  scene_background: string | null;
  /** What light it was in then (shared/daylight.ts). Null when it was finished before there was any but day. */
  scene_light: string | null;
  created_at: string;
  not_out: number;
  out_on: string | null;
  out_set: number;
  /** A `Stored` setup as JSON (weekly.ts). */
  weekly: string | null;
  no_drawings: number;
}
export interface RoundRow {
  id: string;
  group_id: string;
  state: "voting" | "picking" | "picked" | "over";
  picker_id: string;
  picked_id: string | null;
  /** The vote picked it, and nobody's turn was used. */
  by_vote: number;
  created_at: string;
  /** When the picker's turn began. Null is when the vote opened. */
  turn_at: string | null;
}
export interface NightRow {
  id: string;
  group_id: string;
  title_id: string;
  on_date: string;
  at_time: string;
  state: "asked" | "set" | "done";
  instead_id: string | null;
  calendar_id: string | null;
  episodes: number | null;
  /** What the link for its guests ends in. Null until it's set. */
  guest_code: string | null;
}
export interface ReleaseRow {
  id: string;
  group_id: string;
  kind: Kind;
  source: string;
  source_id: string;
  season: number | null;
  after_id: string | null;
  name: string;
  art: string | null;
  wide: string | null;
  where_on: string;
  state: ReleaseState;
  start_on: string | null;
  end_on: string | null;
  end_guessed: number;
  episodes: number | null;
  ready_when: When;
  maybe: number;
  hidden: number;
  title_id: string | null;
  shelved: number;
}

export interface SuggestionRow {
  id: string;
  group_id: string;
  kind: "show" | "game" | "movie";
  source: "tvmaze" | "wikidata";
  source_id: string;
  after_id: string | null;
  name: string;
  art: string | null;
  wide: string | null;
  where_on: string;
  hours: number | null;
  place: number;
  hidden: number;
}

/** The ones to show: not turned down, not something that's since been added, and after something that's still in History as finished. */
export const suggestionsOf = (db: DB, groupId: string) =>
  db
    .prepare(
      `SELECT s.*, a.name AS after_name FROM suggestions s JOIN titles a ON a.id = s.after_id AND a.status = 'done'
       WHERE s.group_id = ? AND s.hidden = 0 AND NOT EXISTS (SELECT 1 FROM titles t WHERE t.group_id = s.group_id AND t.source = s.source AND t.source_id = s.source_id)
       ORDER BY s.place`,
    )
    .all(groupId) as unknown as (SuggestionRow & { after_name: string })[];

export const getGroup = (db: DB, id: string) => db.prepare("SELECT * FROM groups WHERE id = ?").get(id) as unknown as GroupRow;
/** Everyone in the group. Never its guests, so nothing that counts people or asks them something has to leave them out. */
export const getPeople = (db: DB, groupId: string) => db.prepare("SELECT * FROM people WHERE group_id = ? AND guest = 0 ORDER BY seat").all(groupId) as unknown as PersonRow[];
/** Everyone who has ever been a guest, for the names on what they said. */
export const pastGuests = (db: DB, groupId: string) => db.prepare("SELECT * FROM people WHERE group_id = ? AND guest = 1 ORDER BY joined_at, rowid").all(groupId) as unknown as PersonRow[];
/** A night's guests, in the order they joined. Their household is the one they're in the room with that night. */
export const guestsOf = (db: DB, nightId: string): PersonRow[] =>
  (
    db
      .prepare("SELECT p.*, w.household AS beside FROM guests g JOIN people p ON p.id = g.person_id LEFT JOIN people w ON w.id = g.with_id WHERE g.night_id = ? ORDER BY g.rowid")
      .all(nightId) as unknown as (PersonRow & { beside: number | null })[]
  ).map(({ beside, ...p }) => ({ ...p, household: beside ?? p.household }));
/** A title as it's read: how many nights a game takes follows how long this group's nights are. */
function counted(db: DB, t: Omit<TitleRow, "set_nights">): TitleRow {
  const nights = t.nights ?? (t.kind === "game" && t.hours ? gameNights(t.hours, getGroup(db, t.group_id).night_minutes) : null);
  return { ...t, nights, set_nights: t.nights };
}
export const getTitle = (db: DB, groupId: string, id: unknown): TitleRow | undefined => {
  const t = typeof id === "string" ? (db.prepare("SELECT * FROM titles WHERE id = ? AND group_id = ?").get(id, groupId) as unknown as TitleRow | undefined) : undefined;
  return t && counted(db, t);
};
export const titlesIn = (db: DB, groupId: string, status: TitleRow["status"]): TitleRow[] =>
  (db.prepare("SELECT * FROM titles WHERE group_id = ? AND status = ? ORDER BY created_at DESC, rowid DESC").all(groupId, status) as unknown as TitleRow[]).map((t) => counted(db, t));
/** How many episodes a night is for. */
export const perNightOn = (t: TitleRow, n: NightRow) => n.episodes ?? t.per_night;
/** "Episodes 5 to 7", for a night. */
export const whatOn = (t: TitleRow, n: NightRow) => episodesText({ kind: t.kind, episodes: t.episodes, perNight: perNightOn(t, n) }, t.watched);
/** What's set aside for a night that's coming, while what's on waits. It sits out of the vote until then. */
export const booked = (db: DB, groupId: string) => new Map(nightsIn(db, groupId, "set").flatMap((n) => (n.instead_id ? [[n.instead_id, n] as const] : [])));
/** Whether it can be watched or played by now. The day it comes out counts, without waiting for the next lookup. */
export const isOut = (t: TitleRow, today: string) => !t.not_out || hasCome(t.out_on, today);
export const getNow = (db: DB, groupId: string) => titlesIn(db, groupId, "now")[0];
export const getRound = (db: DB, groupId: string) => db.prepare("SELECT * FROM rounds WHERE group_id = ? AND state <> 'over'").get(groupId) as unknown as RoundRow | undefined;
export const nightsIn = (db: DB, groupId: string, state: NightRow["state"]) =>
  db.prepare("SELECT * FROM nights WHERE group_id = ? AND state = ? ORDER BY on_date, at_time").all(groupId, state) as unknown as NightRow[];
export const copiesOf = (db: DB, titleId: string) =>
  Object.fromEntries((db.prepare("SELECT person_id, play_on FROM copies WHERE title_id = ?").all(titleId) as { person_id: string; play_on: string | null }[]).map((c) => [c.person_id, c.play_on]));
/** What each household can watch, by its number. One that's past the end hasn't said. */
export const servicesOf = (group: GroupRow) => JSON.parse(group.services) as (string[] | null)[];
/** What each household plays games on, the same way. */
export const playsOnOf = (group: GroupRow) => JSON.parse(group.plays_on) as (string[] | null)[];
/** The app put it there: a new season or a sequel. Something with nobody's name on it can also be from someone who has left. */
export const fromApp = (db: DB, titleId: string) => !!db.prepare("SELECT 1 FROM releases WHERE title_id = ?").get(titleId);
export const answersTo = (db: DB, nightId: string) =>
  Object.fromEntries((db.prepare("SELECT person_id, can FROM night_answers WHERE night_id = ?").all(nightId) as { person_id: string; can: number }[]).map((a) => [a.person_id, !!a.can]));
/** Popcorn on its way to someone, oldest first. */
export const hitsOn = (db: DB, personId: string) => db.prepare("SELECT id, from_id, pieces FROM hits WHERE to_id = ? ORDER BY rowid").all(personId) as { id: string; from_id: string; pieces: number }[];
/** The outfits someone has saved, newest first. */
export const outfitsOf = (db: DB, { id, box }: Pick<PersonRow, "id" | "box">) =>
  (db.prepare("SELECT id, outfit FROM outfits WHERE person_id = ? ORDER BY rowid DESC").all(id) as { id: string; outfit: string }[]).map((o) => ({ id: o.id, outfit: savedOutfit(o.outfit, box) }));
