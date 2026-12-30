import { type Ctx, contextFor } from "./context.ts";
import type { DB } from "./db.ts";
import type { Listener } from "./hearing.ts";
import { pushTo } from "./notices.ts";
import type { On } from "./places.ts";
import type { PushSender } from "./push.ts";
import { type PersonRow, getTitle } from "./rows.ts";
import { playOf, tonight } from "./together.ts";
import { talkFor } from "./views.ts";
import { picText } from "../../shared/pics.ts";
import { AFTER, type Line, afterPath, talkPath, watching, withEdits } from "../../shared/talk.ts";

// Notifications from the chat, for whoever doesn't have it open: every message during a show and after the end (the owner's choice, 30 December 2026,
// over only replies during a show). Who a message is for is written down as it's said (`add`, talk.ts), and it's settled
// here, once that person could read it in the chat: a notification that came sooner would give something away, and so would one that only said there's
// something to read. Never by email, which is too late for a chat.

export interface Pings {
  /** Something changed in a group, so whoever could now read what's for them is notified. */
  tell(groupId: string): void;
  /** The same for every group, after a restart. */
  sweep(): void;
}
/** As much of what was said as there's room for. */
const MOST = 200;
const A_MOMENT = 60_000;

/** What a notification about `line` says to `ctx.me`, or null when they'd rather not have it, or not now. */
function wording(ctx: Ctx, on: On, line: Line, done: boolean, lines: Line[]): { title: string; body: string; path: string } | null {
  const me = ctx.me!, by = (ctx.db.prepare("SELECT name FROM people WHERE id = ?").get(line.by) as { name: string } | undefined)?.name;
  if (!by) return null;
  const words = [...(line.pic ? picText(line.pic) : line.words)], body = words.length > MOST ? `${words.slice(0, MOST - 1).join("")}…` : words.join("");
  if (line.at === AFTER) {
    // Not in the middle of the next one.
    const places = ctx.db.prepare("SELECT position, starts_at AS startsAt, alone, seen FROM places WHERE person_id = ? AND starts_at IS NOT NULL AND seen = 0").all(me.id) as unknown as Parameters<typeof watching>[0][];
    if (!me.ping_after || places.some((p) => watching(p, ctx.now.getTime()))) return null;
    return { title: `${by}, on ${on.episode ? `episode ${on.episode}` : on.title.name}`, body, path: afterPath(on.title, on.episode) };
  }
  if (!me.ping_replies) return null;
  const replied = lines.find((l) => l.id === line.re)?.by === me.id;
  const t = done ? null : tonight(ctx), here = t?.title.id === on.title.id && playOf(ctx, t).episode === on.episode;
  return { title: replied ? `${by} replied to you` : `${by}, on ${on.episode ? `episode ${on.episode}` : on.title.name}`, body, path: here ? "/together" : talkPath(on.title, on.episode) };
}

/** `open` is whether somebody has a chat in front of them. */
export function createPings(db: DB, push: PushSender, webUrl: string, now: () => Date, open: (who: Pick<Listener, "personId" | "title" | "episode">) => boolean): Pings {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** What's going to each person, one after another, so it comes in the order it was said in. */
  const going = new Map<string, Promise<unknown>>();
  const send = (personId: string, { title, body, path }: { title: string; body: string; path: string }) => {
    const sent = (going.get(personId) ?? Promise.resolve()).then(() => pushTo(db, push, personId, { title, body, url: `${webUrl}${path}` })).catch(oops);
    going.set(personId, sent);
    void sent.then(() => going.get(personId) === sent && going.delete(personId));
  };
  const look = (groupId: string) => {
    clearTimeout(timers.get(groupId));
    timers.delete(groupId);
    const rows = db
      .prepare("SELECT x.said_id, x.person_id, s.title_id, s.episode, s.sent_at FROM pings x JOIN said s ON s.id = x.said_id JOIN titles t ON t.id = s.title_id WHERE t.group_id = ? ORDER BY s.sent_at, s.rowid")
      .all(groupId) as { said_id: string; person_id: string; title_id: string; episode: number; sent_at: number }[];
    const read = new Map<string, { ctx: Ctx; on: On; done: boolean; lines: Line[]; next: number | null }>();
    let next = Infinity;
    for (const r of rows) {
      const key = `${r.person_id} ${r.title_id} ${r.episode}`;
      if (!read.has(key)) {
        const ctx = contextFor(db, groupId, db.prepare("SELECT * FROM people WHERE id = ?").get(r.person_id) as unknown as PersonRow, now());
        const on = { title: getTitle(db, groupId, r.title_id)!, episode: r.episode || null }, { talk, next } = talkFor(ctx, on);
        read.set(key, { ctx, on, done: talk.done, lines: withEdits(talk.lines, talk.edits), next });
      }
      const at = read.get(key)!, line = at.lines.find((l) => l.id === r.said_id);
      if (!line) {
        next = Math.min(next, at.next ?? Infinity);
        continue;
      }
      db.prepare("DELETE FROM pings WHERE said_id = ? AND person_id = ?").run(r.said_id, r.person_id);
      // Finishing it shows them everything, so what was waiting for them until then doesn't come all at once as well.
      const waited = at.done && now().getTime() - r.sent_at > A_MOMENT;
      const says = waited || open({ personId: r.person_id, title: r.title_id, episode: at.on.episode }) ? null : wording(at.ctx, at.on, line, at.done, at.lines);
      if (says) send(r.person_id, says);
    }
    // A few milliseconds late, as in hearing.ts.
    if (next < Infinity) timers.set(groupId, setTimeout(() => tell(groupId), next + 5).unref());
  };
  /** What was said has been sent whatever happens here, so nothing that goes wrong gets back to whoever said it. */
  const tell = (groupId: string) => {
    try {
      look(groupId);
    } catch (e) {
      oops(e);
    }
  };
  return {
    tell,
    sweep() {
      for (const { id } of db.prepare("SELECT DISTINCT t.group_id AS id FROM pings x JOIN said s ON s.id = x.said_id JOIN titles t ON t.id = s.title_id").all() as { id: string }[]) tell(id);
    },
  };
}
const oops = (e: unknown) => console.error("Couldn't send a notification from the chat:", e);
