import { useCallback, useEffect, useState } from "react";
import { useApp } from "./app.tsx";
import { addressOf, api } from "./api.ts";
import { BEAT, BEAT_EVERY, type Sample, offsetFrom } from "../../shared/together.ts";
import type { Live } from "../../shared/types.ts";

// What Start together needs: hearing about a change right away, and one clock for every phone.

/** Counts up each time the page is shown again. A phone that was locked has missed things, and its connections are gone. */
export function useShown(): [boolean, number] {
  const [shown, setShown] = useState({ on: document.visibilityState === "visible", n: 0 });
  useEffect(() => {
    const look = () => setShown((old) => ({ on: document.visibilityState === "visible", n: old.n + 1 }));
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  return [shown.on, shown.n];
}

/** Two beats that never came, and a bit for a slow connection. */
const QUIET = BEAT_EVERY * 2 + 5000;
/** Keeps a connection open while the page is showing, and hands `take` what comes. False while there isn't one, when what's on screen may be old. No `path` is no connection. */
export function useStream(path: string | null, take: (data: unknown) => void): boolean {
  const [on, setOn] = useState(false);
  const [shown, n] = useShown();
  useEffect(() => {
    if (!shown || path === null) return;
    let from: EventSource;
    let again: ReturnType<typeof setTimeout> | undefined, quiet: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      const beats = () => {
        setOn(true);
        clearTimeout(quiet);
        // A phone that loses its signal isn't always told that the connection is gone. Then nothing comes, and nothing says so.
        quiet = setTimeout(() => (setOn(false), from.close(), open()), QUIET);
      };
      from = new EventSource(addressOf(path));
      from.onopen = beats;
      from.addEventListener(BEAT, beats);
      from.onmessage = (e) => {
        beats();
        take(JSON.parse(e.data as string));
      };
      from.onerror = () => {
        setOn(false);
        clearTimeout(quiet);
        // It tries again by itself after losing the connection, but not after being refused, as it is while the server restarts.
        if (from.readyState === EventSource.CLOSED) again = setTimeout(open, 3000);
      };
    };
    open();
    return () => {
      clearTimeout(again);
      clearTimeout(quiet);
      from.close();
      setOn(false);
    };
  }, [path, take, shown, n]);
  return on;
}
export function useLive(): boolean {
  const { hear } = useApp();
  return useStream("/together/live", useCallback((data) => hear(data as Live), [hear]));
}

const ASKS = 6;
/** How far ahead the server's clock is of this phone's, in milliseconds. Null until it has answered. */
export function useOffset(): number | null {
  const [offset, setOffset] = useState<number | null>(null);
  const [shown, n] = useShown();
  useEffect(() => {
    if (!shown) return;
    let over = false;
    let again: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      const samples: Sample[] = [];
      for (let i = 0; i < ASKS && !over; i++) {
        const asked = Date.now();
        const server = await api<{ now: number }>("GET", "/clock").then((r) => r.now, () => null);
        if (server !== null) samples.push({ asked, answered: Date.now(), server });
      }
      if (over) return;
      const found = offsetFrom(samples);
      if (found !== null) setOffset(found);
      // A phone's clock drifts, and now and then it's set right.
      again = setTimeout(ask, found === null ? 3000 : 120_000);
    };
    void ask();
    return () => {
      over = true;
      clearTimeout(again);
    };
  }, [shown, n]);
  return offset;
}

/** The server's time now, drawn again each time another whole second has gone by since (or is left until) `from`. */
export function useNow(offset: number, from: number | null): number {
  const [, draw] = useState(0);
  useEffect(() => {
    if (from === null) return;
    let t: ReturnType<typeof setTimeout>;
    const wait = () => {
      const into = (((Date.now() + offset - from) % 1000) + 1000) % 1000;
      // A few milliseconds late, so it's never drawn just before the second it's for.
      t = setTimeout(() => (draw((x) => x + 1), wait()), 1005 - into);
    };
    wait();
    return () => clearTimeout(t);
  }, [offset, from]);
  return Date.now() + offset;
}

/** Keeps the screen from turning itself off, where the phone allows it. */
export function useAwake(on: boolean) {
  const [shown, n] = useShown();
  useEffect(() => {
    if (!on || !shown || !("wakeLock" in navigator)) return;
    let over = false;
    let lock: WakeLockSentinel | undefined;
    navigator.wakeLock.request("screen").then(
      (l) => (over ? void l.release() : (lock = l)),
      () => {}, // On low power, for one. The screen turns off as it always does.
    );
    return () => {
      over = true;
      void lock?.release();
    };
  }, [on, shown, n]);
}
