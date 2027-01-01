import { fadeOut } from "./comings.ts";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, messageOf } from "./api.ts";
import { useCardOnPhone } from "./phone.ts";
import { usePhoneCalendar } from "./conflicts.tsx";
import { DEMO, FRESH } from "./route.tsx";
import type { Live, Person, State } from "../../shared/types.ts";

// Everything the server knows that this person can see, and the one way to change it.

export interface App {
  s: State;
  /** Does something on the server and shows the result. Resolves the new state, or null after saying what went wrong. */
  act: (path: string, body?: unknown) => Promise<State | null>;
  busy: boolean;
  /** Takes in what the server sends between answers (live.ts). */
  hear: (live: Live) => void;
  say: (text: string) => void;
  /** Asks for everything again, after something that isn't a change `act` can make. */
  refresh: () => Promise<void>;
  person: (id: string | null) => Person | undefined;
  me: Person;
  /** Everyone who can be there tonight: the group and tonight's guests. */
  crowd: Person[];
  /** "You", or their name. */
  name: (id: string | null) => string;
}
const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;
/** The same, or null on a page for someone who isn't in yet. */
export const useAppIfIn = () => useContext(Ctx);

/** An answer can be passed on its way by something the server sent after it, so whichever left last is what's shown. Unless it's from another group, opened in another tab. */
const latest = (old: State | null, next: State): State => (old && old.me.id === next.me.id && old.sentAt > next.sentAt ? { ...next, sentAt: old.sentAt, together: old.together } : next);

export function AppState({ children, out, loading }: { children: ReactNode; /** For someone the server doesn't know, or a guest with no night (`noNight`). */ out: (retry: () => Promise<void>, noNight: boolean) => ReactNode; loading: ReactNode }) {
  const [s, setS] = useState<State | null>(null);
  const [gone, setGone] = useState<401 | 410 | null>(null);
  const [busy, setBusy] = useState(0);
  const [note, setNote] = useState<{ text: string; n: number } | null>(null);
  const say = useCallback((text: string) => setNote({ text, n: Date.now() }), []);
  // Changes go one at a time, in the order they were made, so a quick second tap can't arrive first.
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const changes = useRef(0);

  const refresh = useCallback(async () => {
    const before = changes.current;
    try {
      const next = await api<State>("GET", "/state");
      // Something changed while this was on its way, so it may be older than what's on screen.
      if (changes.current === before) setS((old) => latest(old, next));
      setGone(null);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 410)) setGone(e.status);
      else if (e instanceof ApiError) setS((old) => (old ? old : (say(e.message), old)));
    }
  }, [say]);

  useEffect(() => {
    void refresh();
    const again = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", again);
    addEventListener("online", again);
    addEventListener(FRESH, again);
    // The pretend people do in seconds what takes real ones hours, so there's more to see.
    const timer = setInterval(again, DEMO ? 3_000 : 30_000);
    return () => {
      document.removeEventListener("visibilitychange", again);
      removeEventListener("online", again);
      removeEventListener(FRESH, again);
      clearInterval(timer);
    };
  }, [refresh]);

  useCardOnPhone(gone ? null : s?.card, gone ? null : (s?.me.id ?? null));

  const act = useCallback(
    (path: string, body?: unknown) => {
      changes.current++;
      setBusy((n) => n + 1);
      const mine = line.current.then(async () => {
        try {
          const next = await api<State>("POST", path, body);
          setS((old) => latest(old, next));
          return next;
        } catch (e) {
          say(messageOf(e));
          // What's on screen may be why it was refused.
          changes.current++;
          await refresh();
          return null;
        } finally {
          changes.current++;
          setBusy((n) => n - 1);
        }
      });
      line.current = mine;
      return mine;
    },
    [refresh, say],
  );
  usePhoneCalendar(!!s?.calendar.phone, (events) => void act("/calendar/phone", { events }));

  const hear = useCallback((live: Live) => setS((old) => (old && old.sentAt <= live.sentAt ? { ...old, ...live } : old)), []);

  const app = useMemo<App | null>(() => {
    if (!s) return null;
    const crowd = [...s.people, ...(s.together?.guests ?? [])];
    // Tonight's come first, because they say who a guest is in the room with tonight.
    const person = (id: string | null) => [...crowd, ...s.guests].find((p) => p.id === id);
    return { s, act, busy: busy > 0, hear, say, refresh, person, crowd, me: person(s.me.id)!, name: (id) => (id === s.me.id ? "You" : (person(id)?.name ?? "Someone")) };
  }, [s, act, busy, hear, say, refresh]);

  return (
    <>
      {gone ? out(refresh, gone === 410) : app ? <Ctx.Provider key={app.s.me.id} value={app}>{children}</Ctx.Provider> : loading}
      {note && <Toast key={note.n} text={note.text} close={() => setNote(null)} retry={!s && !gone ? refresh : undefined} />}
    </>
  );
}

function Toast({ text, close, retry }: { text: string; close: () => void; retry?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const leave = () => fadeOut(ref.current, close);
  const go = useRef(leave), stays = !!retry;
  go.current = leave;
  // Once, or the page coming up to date behind it would start the time again.
  useEffect(() => {
    if (stays) return;
    const t = setTimeout(() => go.current(), 7000);
    return () => clearTimeout(t);
  }, [stays]);
  return (
    <div ref={ref} className="toast" role="alert">
      <span>{text}</span>
      <button onClick={() => (leave(), retry?.())}>{retry ? "Try again" : "OK"}</button>
    </div>
  );
}
