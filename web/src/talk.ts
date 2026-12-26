import { type MutableRefObject, useCallback, useMemo, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { ApiError, api, messageOf } from "./api.ts";
import { useStream } from "./live.ts";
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
  send: (path: "throw" | "guess" | "place" | "alone", body: Record<string, unknown>) => Promise<boolean>;
  /** Says something. It's in `unsent` right away, and stays there when it couldn't be sent. */
  speak: (words: string) => void;
  /** Tries one that failed again. */
  again: (id: string) => void;
  unsent: Unsent[];
  /** What's been typed and not sent. The screen changes when someone pauses, and it should still be there. */
  draft: MutableRefObject<string>;
  /** False while there's no connection, when more may have been said. */
  live: boolean;
}

const makeId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replace(/\+/g, "-").replace(/\//g, "_");

/** Null until the server has answered, and "gone" when it isn't there. */
export function useTalk(title: string, episode: number | null): Talk | null | "gone" {
  const { say } = useApp();
  const key = `${title}:${episode ?? ""}`;
  const [kept, setKept] = useState<{ key: string; heard: Heard | null } | null>(null);
  const [unsent, setUnsent] = useState<Unsent[]>([]);
  const draft = useRef("");
  const take = useCallback((data: unknown) => {
    const next = data as Heard | null;
    setKept((old) => {
      const before = old?.key === key ? old.heard : null;
      if (!next || next.first || !before) return { key, heard: next };
      return { key, heard: { ...next, lines: [...before.lines.filter((l) => !next.gone.includes(l.id)), ...next.lines] } };
    });
    if (next) setUnsent((old) => old.filter((u) => !next.lines.some((l) => l.id === u.id)));
  }, [key]);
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
  return useMemo(() => (kept?.key !== key ? null : kept.heard ? { ...kept.heard, send, speak, again, unsent, draft, live } : "gone"), [kept, key, send, speak, again, unsent, live]);
}
