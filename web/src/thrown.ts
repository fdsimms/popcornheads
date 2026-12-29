import { useCallback, useEffect, useRef } from "react";
import { ApiError, api } from "./api.ts";
import { useApp } from "./app.tsx";
import { useStream } from "./live.ts";
import type { Touched } from "../../shared/scenery.ts";
import { MOST_THROWN, type Thrown, type Tooled, type Used, type Volley } from "../../shared/thrown.ts";
import type { State } from "../../shared/types.ts";

// Popcorn going between phones, on Now (toss.tsx) and on Start together before it starts (stage.tsx). It's only popcorn, so nothing is said
// when some of it doesn't get there.

/** Hits that have landed on this phone. The server is told, but an answer already on its way can still have them. */
export const landed = new Set<string>();

/** What the server hasn't been told yet. A few at a time, not a request for each. */
let thrown: Thrown[] = [];
let seen: string[] = [];
let sending = 0, saying = 0;
const SOON = 150, LATER = 1200;

/** Something thrown here, for everyone else to see. */
export function send(more: Thrown[]) {
  thrown.push(...more);
  sending ||= window.setTimeout(() => sendThrown(), SOON);
}
/** What somebody is holding has just been tapped here. It goes at once, because a blade or an umbrella isn't up for long. */
export const sendUsed = (used: Omit<Used, "hand">) => void api("POST", "/popcorn/use", { ...used }).catch(() => {});
/** A tool out of the tray has just hit somebody here, made them sneeze, or got them wet (tools.tsx). */
export const sendTooled = (t: Tooled) => void api("POST", "/popcorn/tool", { ...t }).catch(() => {});
/** Something was just done to the scenery here (scenery.tsx). */
export const sendTouched = (t: Touched) => void api("POST", "/popcorn/touch", t).catch(() => {});
/** One of this person's own hits (`State.hits`) has landed, so it doesn't hit them again. */
export function saw(ids: string[]) {
  for (const id of ids) landed.add(id);
  seen.push(...ids);
  saying ||= window.setTimeout(() => sendSeen(), LATER);
}
function sendThrown(last = false) {
  clearTimeout(sending);
  sending = 0;
  while (thrown.length) {
    const some = thrown.splice(0, MOST_THROWN);
    // With no connection it goes with the next one, unless there's more than anyone would wait for.
    api("POST", "/popcorn/throw", { thrown: some }, last).catch((e) => {
      if (e instanceof ApiError && !e.status) thrown = [...some, ...thrown].slice(-MOST_THROWN);
    });
  }
}
function sendSeen(last = false) {
  clearTimeout(saying);
  saying = 0;
  const ids = seen.splice(0);
  // If this doesn't get there, it lands again another time.
  if (ids.length) void api<State>("POST", "/hits/seen", { ids }, last).catch(() => {});
}

/** Hears what everyone else throws while the page is showing, asks again when somebody has something else on or has moved the scenery, and sends what's left as it's closed. `take` gets each lot. With `on` false it does neither. */
export function useVolleys(on: boolean, take: (v: Volley) => void) {
  const { refresh } = useApp(), latest = useRef(take);
  latest.current = take;
  // The first thing it's sent is only that it's connected.
  useStream(on ? "/popcorn/live" : null, useCallback((data) => data && ((data as Volley).dressed ? void refresh() : latest.current(data as Volley)), [refresh]));
  useEffect(() => {
    if (!on) return;
    const all = (last: boolean) => (sendThrown(last), sendSeen(last));
    const leave = () => document.visibilityState === "hidden" && all(true);
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      all(true);
    };
  }, [on]);
}
