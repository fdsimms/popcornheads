import { type MutableRefObject, useCallback, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { ApiError, api, messageOf } from "./api.ts";
import { useStream } from "./live.ts";
import { type Reaction, reactionsOn } from "../../shared/talk.ts";
import type { Heard } from "../../shared/types.ts";

/** Something you've said that hasn't come back from the server yet. It has the id it will have there, so it's known when it does. */
export interface Unsent {
  id: string;
  words: string;
  /** "sent" is when the server has it, and only its coming back is still to happen. */
  state: "going" | "sent" | "failed";
}
/** One episode's or movie's talk, as far as you can hear it. */
export interface Talk extends Heard {
  /** Sends something about it. Answers whether it worked, after saying what went wrong. */
  send: (path: "throw" | "use" | "guess" | "place" | "alone" | "gif" | "photo", body: Record<string, unknown>) => Promise<boolean>;
  /** Says something. It's in `unsent` right away, and stays there when it couldn't be sent. */
  speak: (words: string) => void;
  /** Tries one that failed again. */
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

/** Null until the server has answered, and "gone" when it isn't there. */
export function useTalk(title: string, episode: number | null): Talk | null | "gone" {
  const { say, me } = useApp();
  const key = `${title}:${episode ?? ""}`;
  const [kept, setKept] = useState<{ key: string; heard: Heard | null } | null>(null);
  const [unsent, setUnsent] = useState<Unsent[]>([]);
  /** The reactions you've picked that haven't come back from the server yet, and how many times each is still being sent. */
  const [mine, setMine] = useState<Record<string, Reaction | null>>({});
  const sending = useRef<Record<string, number>>({});
  const known = useRef<Heard["reactions"]>([]);
  const settle = useCallback((over: (id: string) => boolean) => setMine((old) => (Object.keys(old).some(over) ? Object.fromEntries(Object.entries(old).filter(([id]) => !over(id))) : old)), []);
  const draft = useRef("");
  const take = useCallback((data: unknown) => {
    const next = data as Heard | null;
    setKept((old) => {
      const before = old?.key === key ? old.heard : null;
      if (!next || next.first || !before) return { key, heard: next };
      const merged = <T extends { id: string }>(old: T[], more: T[]) => [...old.filter((x) => !next.gone.includes(x.id)), ...more];
      return { key, heard: { ...next, lines: merged(before.lines, next.lines), reactions: merged(before.reactions, next.reactions) } };
    });
    if (!next) return;
    setUnsent((old) => old.filter((u) => !next.lines.some((l) => l.id === u.id)));
    settle((id) => !sending.current[id]);
  }, [key, settle]);
  const live = useStream(`/talk/live?title=${encodeURIComponent(title)}${episode ? `&episode=${episode}` : ""}`, take);
  const send = useCallback<Talk["send"]>(
    (path, body) => api("POST", `/talk/${path}`, { ...body, title, episode }).then(() => true, (e) => (say(messageOf(e)), false)),
    [title, episode, say],
  );
  // One at a time, so two quick ones get there in the order they were said.
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const post = useCallback((id: string, words: string) => {
    const now = (state: Unsent["state"]) => setUnsent((old) => old.map((u) => (u.id === id ? { ...u, state } : u)));
    line.current = line.current.then(() => api("POST", "/talk/say", { id, words, title, episode })).then(
      () => now("sent"),
      (e) => {
        now("failed");
        // It says by itself that it wasn't sent. Being refused has a reason, too.
        if (!(e instanceof ApiError) || e.status) say(messageOf(e));
      },
    );
  }, [title, episode, say]);
  const speak = useCallback((words: string) => {
    const id = makeId();
    setUnsent((old) => [...old, { id, words, state: "going" }]);
    post(id, words);
  }, [post]);
  const again = useCallback((id: string) => {
    const u = unsent.find((x) => x.id === id);
    if (u?.state !== "failed") return;
    setUnsent((old) => old.map((x) => (x.id === id ? { ...x, state: "going" } : x)));
    post(id, u.words);
  }, [unsent, post]);
  const heard = kept?.key === key ? kept.heard : null;
  known.current = heard?.reactions ?? [];
  const react = useCallback((id: string, what: Reaction | null) => {
    setMine((old) => ({ ...old, [id]: what }));
    sending.current[id] = (sending.current[id] ?? 0) + 1;
    const sent = (ok: boolean) => {
      // Whatever was picked last is what counts, so nothing changes back while that's still on its way.
      if (--sending.current[id]) return;
      if (!ok || (reactionsOn(known.current).get(id)?.get(me.id) ?? null) === what) settle((x) => x === id);
    };
    line.current = line.current.then(() => api("POST", "/talk/react", { id, what, title, episode })).then(() => sent(true), (e) => (say(messageOf(e)), sent(false)));
  }, [title, episode, say, me.id, settle]);
  const on = useMemo(() => {
    const all = reactionsOn(heard?.reactions ?? []);
    for (const [id, what] of Object.entries(mine)) {
      const here = all.get(id) ?? new Map<string, Reaction>();
      if (what) all.set(id, here.set(me.id, what));
      else if (here.delete(me.id) && !here.size) all.delete(id);
    }
    return all;
  }, [heard?.reactions, mine, me.id]);
  return useMemo(() => (kept?.key !== key ? null : heard ? { ...heard, send, speak, again, unsent, on, react, draft, live } : "gone"), [kept, heard, key, send, speak, again, unsent, on, react, live]);
}
