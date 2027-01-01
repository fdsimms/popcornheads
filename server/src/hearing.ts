import { during } from "../../shared/talk.ts";
import type { Heard } from "../../shared/types.ts";

// Phones that have a talk open. Each hears something once it's been said and that person's own TV has reached the minute, whichever is later,
// so each has a timer for the next thing. A phone is never told that something is waiting. Kept in memory, like live.ts.

export interface Listener extends Record<string, unknown> {
  groupId: string;
  personId: string;
  title: string;
  episode: number | null;
  /** Whether its page knows what's said after the end. One that has been open since before there was any would show it at a minute that isn't there. */
  after: boolean;
}
interface Phone extends Listener {
  send: (data: string) => void;
  /** What it's already been sent, so moving a time back doesn't send anything twice. Null before the first time. */
  sent: Set<string> | null;
  /** The last thing it was told besides what was said. */
  rest: string;
  timer?: ReturnType<typeof setTimeout>;
}
export interface Hearing {
  /** Adds a phone and sends it everything it can hear so far. Call what it answers with once it's gone. */
  join(who: Listener, send: (data: string) => void): () => void;
  /** Something changed in a group, so each phone is sent what's new to it. */
  tell(groupId: string): void;
  /** Whether somebody has this one in front of them. A page closes its connection when it's put away (`useStream`, web/src/live.ts). */
  open(who: Pick<Listener, "personId" | "title" | "episode">): boolean;
}

export interface Reading {
  talk: Omit<Heard, "first" | "gone">;
  /** How long until the next thing they haven't heard, in milliseconds. */
  next: number | null;
  /** Everything that's been said, every reaction, every change and what every link goes to, by id, to tell what someone has taken back. */
  ids: string[];
}
/** `read` is what one person can hear now. Null once it isn't there anymore. */
export function createHearing(read: (who: Listener) => Reading | null): Hearing {
  const phones = new Set<Phone>();
  const catchUp = (p: Phone) => {
    clearTimeout(p.timer);
    const r = read(p);
    if (!r) {
      phones.delete(p);
      return p.send("null");
    }
    const { lines, reactions, edits, previews, ...others } = r.talk;
    const first = p.sent === null;
    const sent = (p.sent ??= new Set());
    const unsent = <T extends { id: string }>(all: T[]) => all.filter((x) => !sent.has(x.id) && sent.add(x.id));
    const fresh = { lines: unsent(p.after ? lines : during(lines)), reactions: unsent(reactions), edits: unsent(edits), previews: unsent(previews) };
    const gone = [...sent].filter((id) => !r.ids.includes(id));
    for (const id of gone) sent.delete(id);
    const rest = JSON.stringify(others);
    if (first || Object.values(fresh).some((x) => x.length) || gone.length || rest !== p.rest) p.send(JSON.stringify({ ...others, ...fresh, first, gone } satisfies Heard));
    p.rest = rest;
    // A few milliseconds late, so it never wakes just before the minute and has to wait again.
    if (r.next !== null) p.timer = setTimeout(() => later(p), r.next + 5).unref();
  };
  /** Nobody asked for this, so there's nobody to tell that it went wrong, and it may not stop the server. */
  const later = (p: Phone) => {
    try {
      catchUp(p);
    } catch (e) {
      console.error("Couldn't send what was said:", e);
    }
  };
  return {
    join(who, send) {
      const p: Phone = { ...who, send, sent: null, rest: "" };
      phones.add(p);
      catchUp(p);
      return () => {
        clearTimeout(p.timer);
        phones.delete(p);
      };
    },
    tell(groupId) {
      for (const p of phones) if (p.groupId === groupId) catchUp(p);
    },
    open: (who) => [...phones].some((p) => p.personId === who.personId && p.title === who.title && p.episode === who.episode),
  };
}
