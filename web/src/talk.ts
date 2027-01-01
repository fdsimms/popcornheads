import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { ApiError, api, messageOf } from "./api.ts";
import { useStream } from "./live.ts";
import { type Line, type Reaction, reactionsOn, withEdits, withPreviews } from "../../shared/talk.ts";
import type { Heard } from "../../shared/types.ts";

/** Something you've said that hasn't come back from the server yet. It has the id it will have there, so it's known when it does. */
export interface Unsent {
  id: string;
  words: string;
  /** What it's a reply to. */
  re?: string;
  /** "sent" is when the server has it, and only its coming back is still to happen. */
  state: "going" | "sent" | "failed";
  /** When it was said, for one that only failed because there was no connection. That's sent again by itself. */
  lost?: number;
}
/** What you're about to say is a reply to something, or new words for something you'd said. */
export interface About {
  how: "reply" | "edit";
  line: Line;
}
/** One episode's or movie's talk, as far as you can hear it. The words in `lines` are the ones they have now. */
export interface Talk extends Heard {
  /** Sends something about it. Answers whether it worked, after saying what went wrong. */
  send: (path: "throw" | "use" | "guess" | "place" | "alone" | "gif" | "photo" | "video", body: Record<string, unknown>) => Promise<boolean>;
  /** Says something. It's in `unsent` right away, and stays there when it couldn't be sent. */
  speak: (words: string) => void;
  /** Gives something you'd said other words, from the moment you do. */
  edit: (id: string, words: string) => void;
  /** Takes back something you'd said. */
  unsay: (id: string) => void;
  about: About | null;
  /** Starts a reply or an edit, or goes back to saying something new. What had been typed is there again after an edit. */
  setAbout: (about: About | null) => void;
  /** Tries one that failed again. One that had no connection is tried by itself too, for a few minutes. */
  again: (id: string) => void;
  unsent: Unsent[];
  /** What's on each thing that was said, by person, with yours from the moment you pick it. */
  on: ReadonlyMap<string, ReadonlyMap<string, Reaction>>;
  /** Puts a reaction on something, in place of the one you had there. Null takes it back. */
  react: (id: string, what: Reaction | null) => void;
  /** What's been typed and not sent. The screen changes when someone pauses, and it should still be there. */
  draft: MutableRefObject<string>;
  /** False while there's no connection, when more may have been said. */
  live: boolean;
}

export const makeId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replace(/\+/g, "-").replace(/\//g, "_");

/** How long after it was said something is still sent by itself once there's a connection, and how long it waits for that, in milliseconds. Later on, it would be about a minute that's long gone. */
const STILL_SENT = 5 * 60_000, SENT_AFTER = 3000;
/** What's been typed about each show and not sent, so it's still there after looking at another page. */
const typed = new Map<string, string>();

/** What you've changed that hasn't come back from the server yet, by what it's about, and how many times each is still being sent. */
function useAhead<T>() {
  const [ahead, setAhead] = useState<Record<string, T>>({});
  const sending = useRef<Record<string, number>>({});
  const settle = useCallback((over: (id: string) => boolean) => setAhead((old) => (Object.keys(old).some(over) ? Object.fromEntries(Object.entries(old).filter(([id]) => !over(id))) : old)), []);
  /** Something has come from the server, and it has everything that isn't still on its way there. */
  const heard = useCallback(() => settle((id) => !sending.current[id]), [settle]);
  /** `sent` answers whether that worked, and `there` whether it has come back already. */
  const put = useCallback((id: string, what: T, sent: Promise<boolean>, there: (what: T) => boolean) => {
    setAhead((old) => ({ ...old, [id]: what }));
    sending.current[id] = (sending.current[id] ?? 0) + 1;
    void sent.then((ok) => {
      // Whatever was done last is what counts, so nothing changes back while that's still on its way.
      if (--sending.current[id]) return;
      if (!ok || there(what)) settle((x) => x === id);
    });
  }, [settle]);
  return { ahead, heard, put };
}

/** Null until the server has answered, and "gone" when it isn't there. */
export function useTalk(title: string, episode: number | null): Talk | null | "gone" {
  const { say, me } = useApp();
  const key = `${title}:${episode ?? ""}`;
  const [kept, setKept] = useState<{ key: string; heard: Heard | null } | null>(null);
  const [unsent, setUnsent] = useState<Unsent[]>([]);
  const mine = useAhead<Reaction | null>(), edited = useAhead<string>(), unsaid = useAhead<true>();
  const known = useRef<Heard | null>(null);
  const draft = useMemo<Talk["draft"]>(() => ({ get current() { return typed.get(title) ?? ""; }, set current(words) { typed.set(title, words); } }), [title]);
  const take = useCallback((data: unknown) => {
    const next = data as Heard | null;
    setKept((old) => {
      const before = old?.key === key ? old.heard : null;
      if (!next || next.first || !before) return { key, heard: next };
      const merged = <T extends { id: string }>(old: T[], more: T[]) => [...old.filter((x) => !next.gone.includes(x.id)), ...more];
      return { key, heard: { ...next, lines: merged(before.lines, next.lines), reactions: merged(before.reactions, next.reactions), edits: merged(before.edits, next.edits), previews: merged(before.previews, next.previews) } };
    });
    if (!next) return;
    setUnsent((old) => old.filter((u) => !next.lines.some((l) => l.id === u.id)));
    for (const x of [mine, edited, unsaid]) x.heard();
  }, [key, mine.heard, edited.heard, unsaid.heard]);
  const live = useStream(`/talk/live?title=${encodeURIComponent(title)}${episode ? `&episode=${episode}` : ""}&after=1`, take);
  const send = useCallback<Talk["send"]>(
    (path, body) => api("POST", `/talk/${path}`, { ...body, title, episode }).then(() => true, (e) => (say(messageOf(e)), false)),
    [title, episode, say],
  );
  // One at a time, so two quick ones get there in the order they were said.
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const inTurn = useCallback((path: string, body: Record<string, unknown>) => {
    const sent = line.current.then(() => api("POST", `/talk/${path}`, { ...body, title, episode })).then(() => true, (e) => (say(messageOf(e)), false));
    line.current = sent;
    return sent;
  }, [title, episode, say]);
  const post = useCallback(({ id, words, re }: Omit<Unsent, "state">, said = Date.now()) => {
    const now = (state: Unsent["state"], lost?: number) => setUnsent((old) => old.map((u) => (u.id === id ? { ...u, state, lost } : u)));
    line.current = line.current.then(() => api("POST", "/talk/say", { id, words, re, title, episode })).then(
      () => now("sent"),
      (e) => {
        // It says by itself that it wasn't sent. Being refused has a reason, too.
        const refused = !(e instanceof ApiError) || !!e.status;
        now("failed", refused ? undefined : said);
        if (refused) say(messageOf(e));
      },
    );
  }, [title, episode, say]);

  /** What had been typed before you started changing something. */
  const [picked, setPicked] = useState<{ how: About["how"]; id: string; before: string } | null>(null);
  const heard = kept?.key === key ? kept.heard : null;
  known.current = heard;
  const lines = useMemo(() => {
    const now = heard ? withPreviews(withEdits(heard.lines, heard.edits), heard.previews) : [];
    return now.flatMap((l) => (l.id in unsaid.ahead ? [] : l.id in edited.ahead ? { ...l, words: edited.ahead[l.id], edited: true as const } : l));
  }, [heard, edited.ahead, unsaid.ahead]);
  const about = useMemo(() => {
    // It can be taken back while you're answering it.
    const line = picked && lines.find((l) => l.id === picked.id);
    return line ? { how: picked.how, line } : null;
  }, [picked, lines]);
  // Words for something that was said already aren't the start of something new.
  const changing = useRef<string | null>(null);
  changing.current = picked?.how === "edit" ? picked.before : null;
  useEffect(() => () => void (changing.current !== null && (draft.current = changing.current)), [draft]);
  const setAbout = useCallback((next: About | null) => {
    const before = picked?.how === "edit" ? picked.before : draft.current;
    draft.current = next?.how === "edit" ? next.line.words : before;
    setPicked(next && { how: next.how, id: next.line.id, before });
  }, [picked, draft]);

  const speak = useCallback((words: string) => {
    const u = { id: makeId(), words, ...(about?.how === "reply" && { re: about.line.id }) };
    setUnsent((old) => [...old, { ...u, state: "going" }]);
    setPicked(null);
    post(u);
  }, [post, about]);
  const again = useCallback((id: string, said?: number) => {
    const u = unsent.find((x) => x.id === id);
    if (u?.state !== "failed") return;
    setUnsent((old) => old.map((x) => (x.id === id ? { ...x, state: "going" } : x)));
    post(u, said);
  }, [unsent, post]);
  // In the order they were said. The server knows one that it has already by its id.
  useEffect(() => {
    const lost = live ? unsent.filter((u) => u.state === "failed" && u.lost && Date.now() - u.lost < STILL_SENT) : [];
    if (!lost.length || unsent.some((u) => u.state === "going")) return;
    const t = setTimeout(() => lost.forEach((u) => again(u.id, u.lost)), SENT_AFTER);
    return () => clearTimeout(t);
  }, [live, unsent, again]);
  const edit = useCallback((id: string, words: string) => {
    const sent = inTurn("edit", { id, words });
    void sent.then((ok) => {
      // It's there to try again, unless something else is being typed by now.
      if (ok || draft.current) return;
      draft.current = words;
      setPicked({ how: "edit", id, before: "" });
    });
    edited.put(id, words, sent, (words) => !!known.current && withEdits(known.current.lines, known.current.edits).find((l) => l.id === id)?.words === words);
  }, [inTurn, edited.put]);
  const unsay = useCallback((id: string) => unsaid.put(id, true, inTurn("unsay", { id }), () => !known.current?.lines.some((l) => l.id === id)), [inTurn, unsaid.put]);
  const react = useCallback((id: string, what: Reaction | null) => {
    mine.put(id, what, inTurn("react", { id, what }), (what) => (reactionsOn(known.current?.reactions ?? []).get(id)?.get(me.id) ?? null) === what);
  }, [inTurn, mine.put, me.id]);
  const on = useMemo(() => {
    const all = reactionsOn(heard?.reactions ?? []);
    for (const [id, what] of Object.entries(mine.ahead)) {
      const here = all.get(id) ?? new Map<string, Reaction>();
      if (what) all.set(id, here.set(me.id, what));
      else if (here.delete(me.id) && !here.size) all.delete(id);
    }
    return all;
  }, [heard?.reactions, mine.ahead, me.id]);
  return useMemo(
    () => (kept?.key !== key ? null : heard ? { ...heard, lines, send, speak, again, edit, unsay, about, setAbout, unsent, on, react, draft, live } : "gone"),
    [kept, heard, lines, key, send, speak, again, edit, unsay, about, setAbout, unsent, on, react, live],
  );
}
