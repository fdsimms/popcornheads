import { LASTS, type Ctx, contextFor, thereOn } from "./context.ts";
import { type CardSender, isToken } from "./apple.ts";
import { type DB, hash, newKey } from "./db.ts";
import { HttpError } from "./errors.ts";
import { colorsOf } from "./pictures.ts";
import { doneWith, isWatching, placesIn } from "./places.ts";
import { type NightRow, type PersonRow, type TitleRow, answersTo } from "./rows.ts";
import { instantOf } from "./time.ts";
import { cantMakeIt, playOf, tonight } from "./together.ts";
import type { Mood } from "../../shared/boxes.ts";
import { type Look, look, standIn } from "../../shared/look.ts";
import { listText, timeText } from "../../shared/rules.ts";
import { clockText, homesWith, waitingFor } from "../../shared/together.ts";

// The card on an iPhone's Lock Screen on the night: everyone's box in a row, and Start together's button. The words are all written here, and the
// iPhone app (phone/) only draws them. Nothing anyone says is ever on it, or that something is waiting, because that would be a clue.

/** What the card says. phone/modules/card/ios/Card.swift reads this, so a change here is one there, and it has to stay under Apple's 4 KB. */
export interface Face {
  head: string;
  sub: string;
  /** At most one of these three is on it, in big letters: words as they are, a countdown to a moment, or a clock counting up from one. In seconds. */
  text?: string;
  until?: number;
  since?: number;
  button?: { label: string; does: "ready" | "unready" | "pause"; main: boolean };
  /** Everyone's box, yours first. */
  row: { box: number; mood: Mood }[];
}
export interface Card {
  colors: Pick<Look, "page" | "ink" | "title" | "soft" | "main" | "onMain">;
  /** Where "I'm ready" says your TV is. */
  episode: number | null;
  position: number;
  face: Face;
  /** What it says from a moment on, in seconds. The phone changes to it by itself, so it's right even when nothing gets through. */
  next?: { at: number; face: Face };
}

type On = { night: NightRow; title: TitleRow };
/** The card comes up an hour before the night. */
const BEFORE = 3_600_000;
/** From here on it asks whether you're ready. */
const GET_READY = 10 * 60_000;

const beginsAt = (ctx: Ctx, n: NightRow) => instantOf(n.on_date, n.at_time, ctx.group.tz).getTime();
/** The night there's a card for now, unless they can't make it. A guest has none: they only have the page they were sent. */
export function cardNight(ctx: Ctx): On | null {
  const on = ctx.me && !ctx.me.guest ? tonight(ctx) : null;
  if (!on || cantMakeIt(ctx, on.night).includes(ctx.me!.id)) return null;
  // Somebody has said how far everyone got, so it goes, but not for a home that's still watching the end.
  if (on.night.state !== "set" && !isWatching(ctx, { title: on.title, episode: playOf(ctx, on).episode })) return null;
  const since = ctx.now.getTime() - beginsAt(ctx, on.night);
  return since >= -BEFORE && since < LASTS ? on : null;
}

const seconds = (ms: number) => ms / 1000;
/** "Pearl and Gus", or how many when they wouldn't all fit. */
function few(people: PersonRow[], me: string): string {
  const you = people.some((p) => p.id === me);
  const names = people.filter((p) => p.id !== me).map((p) => p.name);
  const rest = names.length > 2 ? [`${names.length} ${you ? "others" : "people"}`] : names;
  return listText([...(you ? ["you"] : []), ...rest]);
}

/** What `ctx.me`'s card says now. */
export function cardFor(ctx: Ctx, on: On): Card {
  const { night, title } = on;
  const now = ctx.now.getTime();
  const me = ctx.me!.id;
  const p = playOf(ctx, on);
  const people = thereOn(ctx, night.id);
  const out = cantMakeIt(ctx, night);
  const episode = p.episode ? `Episode ${p.episode}` : "";
  const by = p.by === null ? null : p.by === me ? "You" : (people.find((x) => x.id === p.by)?.name ?? "Someone");
  const rowOf = (mood: (x: PersonRow) => Mood) => [...people].sort((a, b) => Number(b.id === me) - Number(a.id === me)).map((x) => ({ box: x.box, mood: mood(x) }));

  const stopped = (): Face => {
    const there = homesWith(people, p.ready);
    const waiting = waitingFor(people, out, p.ready);
    const mine = there.some((x) => x.id === me);
    const row = rowOf((x) => (there.includes(x) ? "in" : out.includes(x.id) ? "out" : "wait"));
    const button: Face["button"] = mine ? { label: "You're ready", does: "unready", main: false } : { label: "I'm ready", does: "ready", main: true };
    if (!waiting.length) return { head: "Everyone is ready", sub: "Count down out loud, then tap this to say you pressed play.", button, row };
    const wait = `Waiting for ${few(waiting, me)}`;
    if (p.position) {
      const text = clockText(p.position);
      return { head: by ? `${by} paused at` : "Starting from", sub: mine ? wait : `Go to ${text} on your TV and leave it paused.`, text, button, row };
    }
    const next = ctx.group.own_countdown ? "Count down when everyone is ready" : "The countdown starts when everyone is ready";
    const stop = ctx.group.own_countdown ? "paused at the start" : "stopped the countdown";
    return { head: by ? `${by} ${stop}` : wait, sub: mine ? next : `Pause ${p.episode ? `episode ${p.episode}` : title.name} right at the start`, button, row };
  };
  const places = placesIn(ctx.db, { title, episode: p.episode });
  const theirs = rowOf((x) => (places.has(x.id) && !places.get(x.id)!.alone ? "in" : out.includes(x.id) ? "out" : "wait"));
  const what = episode ? `${episode} of ${title.name}` : title.name;
  const watching = (): Face => {
    // Their own TV's time, since ads put a home behind the others.
    const mine = places.get(me);
    if (!mine || mine.alone) return { head: "Everyone started without you", sub: "Tap this to catch up", row: theirs };
    if (doneWith(ctx, { title, episode: p.episode }, places)) return { head: "You've finished this one", sub: what, row: theirs };
    const button: Face["button"] = { label: "Pause everyone", does: "pause", main: false };
    if (mine.startsAt === null) return { head: "Ad break", sub: what, text: clockText(mine.position), button, row: theirs };
    return { head: "Watching together", sub: what, since: seconds(mine.startsAt - mine.position), button, row: theirs };
  };

  const { page, ink, title: big, soft, main, onMain } = look(colorsOf(ctx.db, title.art) ?? standIn(title.name));
  const card = { colors: { page, ink, title: big, soft, main, onMain }, episode: p.episode, position: p.position };
  if (p.startsAt !== null) {
    if (p.startsAt <= now) return { ...card, face: watching() };
    const face: Face = { head: "Press play at 0", sub: what, until: seconds(p.startsAt), button: { label: "Stop the countdown", does: "pause", main: false }, row: theirs };
    return { ...card, face, next: { at: seconds(p.startsAt), face: watching() } };
  }
  const readyAt = beginsAt(ctx, night) - GET_READY;
  if (now >= readyAt || p.ready.length || p.position || p.by) return { ...card, face: stopped() };
  const said = answersTo(ctx.db, night.id);
  const face: Face = { head: title.name, sub: episode ? `${episode} today` : "Today", text: timeText(night.at_time).replace(/ [AP]M$/, ""), row: rowOf((x) => (x.id in said ? (said[x.id] ? "in" : "out") : "wait")) };
  return { ...card, face, next: { at: seconds(readyAt), face: stopped() } };
}

/** What a phone is told, and when it was true: Apple and the phone both keep whichever is newest. */
export interface CardNow {
  card: Card;
  at: number;
}
export interface Cards {
  /** The night this person's iPhone should have a card for, or null. */
  due(ctx: Ctx): string | null;
  /** A card for the phone that's signed in with `device`, and a key that can only be used for this night's card. */
  start(ctx: Ctx, device: string): { night: string; key: string } & CardNow;
  /** Who a card is for. Refused once there's no card for them that night. */
  holder(key: unknown): Ctx;
  /** Keeps where Apple takes updates to a card. */
  keepToken(key: unknown, token: unknown): void;
  /** For the phone that asked, so it doesn't wait for Apple. It's sent the same through Apple too, in case this doesn't get there. Call it before `tell`. */
  answer(ctx: Ctx, key: unknown): CardNow;
  /** Brings every card in a group up to date. */
  tell(groupId: string): Promise<void>;
  /** The same for every group: for whatever time has changed, what didn't get through, and after a restart. */
  sweep(): Promise<void>;
}

interface CardRow {
  key_hash: string;
  group_id: string;
  night_id: string;
  token: string | null;
  test: number;
  sent: string;
  /** Null once they've signed out there or aren't in the group anymore, and then the card goes. */
  person_id: string | null;
}
/** An address from Apple comes within seconds, so a card that still has none was never put up. */
const UNUSED = 10 * 60_000;

export function createCards(db: DB, sender: CardSender, now: () => Date): Cards {
  const READ = "SELECT c.*, d.person_id FROM cards c LEFT JOIN devices d ON d.key_hash = c.device";
  /** Apple takes whole seconds and ignores an update that isn't newer than the last, and two people can be ready in the same second. */
  const stamps = new Map<string, number>();
  const stamp = (card: string) => {
    const at = Math.max(Math.floor(now().getTime() / 1000), (stamps.get(card) ?? 0) + 1);
    stamps.set(card, at);
    return at;
  };
  const drop = (card: string) => {
    stamps.delete(card);
    db.prepare("DELETE FROM cards WHERE key_hash = ?").run(card);
  };
  /** What a card is about, or null when it should go. */
  const read = (r: CardRow): { ctx: Ctx; on: On } | null => {
    const p = r.person_id && (db.prepare("SELECT * FROM people WHERE id = ?").get(r.person_id) as unknown as PersonRow | undefined);
    if (!p || p.guest) return null;
    const ctx = contextFor(db, r.group_id, p, now());
    const on = cardNight(ctx);
    return on?.night.id === r.night_id ? { ctx, on } : null;
  };
  const find = (key: unknown) => {
    const r = typeof key === "string" ? (db.prepare(`${READ} WHERE c.key_hash = ?`).get(hash(key)) as unknown as CardRow | undefined) : undefined;
    const at = r && read(r);
    if (!at) throw new HttpError(410, "This card is out of date. Open Popcornheads to see today's.");
    return { r, ...at };
  };
  /** A phone changes a card to what's next by itself, but over a minute late in the simulator, so it's told as well. */
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  async function bring(r: CardRow, card: Card | null) {
    if (!r.token) return card ? undefined : drop(r.key_hash);
    const sent = JSON.stringify(card);
    if (card && sent === r.sent) return;
    const at = stamp(r.key_hash);
    const before = r.sent ? (JSON.parse(r.sent) as Card) : null;
    // Before it's sent, so whatever changes meanwhile is compared with this.
    db.prepare("UPDATE cards SET sent = ? WHERE key_hash = ?").run(card ? sent : "", r.key_hash);
    // Only a new countdown lights up the screen and makes a sound.
    const alert = card?.face.until && card.face.until !== before?.face.until ? { alert: { title: card.face.head, body: card.face.sub, sound: "default" } } : {};
    const aps = card ? { timestamp: at, event: "update", "content-state": card, ...(card.next ? { "stale-date": Math.ceil(card.next.at) } : {}), ...alert } : { timestamp: at, event: "end", "dismissal-date": at };
    try {
      const took = await sender.send({ token: r.token, test: !!r.test }, aps);
      if (!took || !card) drop(r.key_hash);
      else if (took.test !== !!r.test) db.prepare("UPDATE cards SET test = ? WHERE key_hash = ?").run(took.test ? 1 : 0, r.key_hash);
    } catch (e) {
      // The next sweep sends it again, unless something newer has gone since.
      if (card) db.prepare("UPDATE cards SET sent = '' WHERE key_hash = ? AND sent = ?").run(r.key_hash, sent);
      console.error("Couldn't change a card:", e instanceof Error ? e.message : e);
    }
  }

  const cards: Cards = {
    due: (ctx) => (sender.ready ? (cardNight(ctx)?.night.id ?? null) : null),
    start(ctx, device) {
      const on = sender.ready ? cardNight(ctx) : null;
      if (!on) throw new HttpError(409, "There's nothing to show a card for right now.");
      const key = newKey();
      // The app asks each time it's opened, and when its phone already has a card, this one is never used.
      db.prepare("DELETE FROM cards WHERE device = ? AND token IS NULL AND created_at < ?").run(device, new Date(now().getTime() - UNUSED).toISOString());
      db.prepare("INSERT INTO cards (key_hash, device, group_id, night_id, created_at) VALUES (?, ?, ?, ?, ?)").run(hash(key), device, ctx.group.id, on.night.id, now().toISOString());
      return { night: on.night.id, key, card: cardFor(ctx, on), at: stamp(hash(key)) };
    },
    holder: (key) => find(key).ctx,
    keepToken(key, token) {
      const { r } = find(key);
      if (!isToken(token)) throw new HttpError(400, "That isn't an address from Apple.");
      db.prepare("UPDATE cards SET token = ? WHERE key_hash = ?").run(token, r.key_hash);
    },
    answer(ctx, key) {
      const { r, on } = find(key);
      return { card: cardFor(ctx, on), at: stamp(r.key_hash) };
    },
    async tell(groupId) {
      if (!sender.ready) return;
      const rows = (db.prepare(`${READ} WHERE c.group_id = ?`).all(groupId) as unknown as CardRow[]).map((r) => {
        const at = read(r);
        return { r, card: at && cardFor(at.ctx, at.on) };
      });
      clearTimeout(timers.get(groupId));
      timers.delete(groupId);
      const next = Math.min(...rows.map(({ card }) => card?.next?.at ?? Infinity)) * 1000;
      if (next < Infinity) timers.set(groupId, setTimeout(() => void cards.tell(groupId).catch(oops), Math.max(0, next - now().getTime()) + 20).unref());
      await Promise.all(rows.map(({ r, card }) => bring(r, card)));
    },
    async sweep() {
      for (const { id } of db.prepare("SELECT DISTINCT group_id AS id FROM cards").all() as { id: string }[]) await cards.tell(id);
    },
  };
  return cards;
}
/** A card is never worth failing anything else over. */
export const oops = (e: unknown) => console.error("Couldn't change the cards:", e);
