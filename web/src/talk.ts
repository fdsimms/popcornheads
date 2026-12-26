import { useCallback, useMemo, useState } from "react";
import { useApp } from "./app.tsx";
import { api, messageOf } from "./api.ts";
import { useStream } from "./live.ts";
import type { Heard } from "../../shared/types.ts";

/** One episode's or movie's talk, as far as you can hear it. */
export interface Talk extends Heard {
  /** Sends something about it. Answers whether it worked, after saying what went wrong. */
  send: (path: "say" | "throw" | "guess" | "place" | "alone", body: Record<string, unknown>) => Promise<boolean>;
  /** False while there's no connection, when more may have been said. */
  live: boolean;
}

/** Null until the server has answered, and "gone" when it isn't there. */
export function useTalk(title: string, episode: number | null): Talk | null | "gone" {
  const { say } = useApp();
  const key = `${title}:${episode ?? ""}`;
  const [kept, setKept] = useState<{ key: string; heard: Heard | null } | null>(null);
  const take = useCallback((data: unknown) => {
    const next = data as Heard | null;
    setKept((old) => {
      const before = old?.key === key ? old.heard : null;
      if (!next || next.first || !before) return { key, heard: next };
      return { key, heard: { ...next, lines: [...before.lines.filter((l) => !next.gone.includes(l.id)), ...next.lines] } };
    });
  }, [key]);
  const live = useStream(`/talk/live?title=${encodeURIComponent(title)}${episode ? `&episode=${episode}` : ""}`, take);
  const send = useCallback<Talk["send"]>(
    (path, body) => api("POST", `/talk/${path}`, { ...body, title, episode }).then(() => true, (e) => (say(messageOf(e)), false)),
    [title, episode, say],
  );
  return useMemo(() => (kept?.key !== key ? null : kept.heard ? { ...kept.heard, send, live } : "gone"), [kept, key, send, live]);
}
