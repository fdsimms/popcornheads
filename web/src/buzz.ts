import { useEffect, useRef } from "react";
import { app } from "./phone.ts";
import { type Feel, GAP, type Tap, countFeel, isStronger } from "../../shared/buzz.ts";

// Taps a phone can feel, which only the iPhone app can do: Safari gives a page no way to. What buzzes, and how, is in shared/buzz.ts.

/** Whether this is an app that can. One built before it could takes every message for the card, and would take it down. */
const appBuzzes = !!app && !!(window as { popcornheadsBuzzes?: boolean }).popcornheadsBuzzes;

let next: Tap | null = null;
let last: { tap: Tap; at: number } | null = null;
/** One tap. What happens at the same moment is felt as the strongest of it. */
export function buzz(tap: Tap) {
  if (!appBuzzes || document.visibilityState !== "visible") return;
  if (next) return void (isStronger(tap, next) && (next = tap));
  next = tap;
  queueMicrotask(() => {
    const now = next!, at = performance.now();
    next = null;
    if (last && at - last.at < GAP && !isStronger(now, last.tap)) return;
    last = { tap: now, at };
    app!.postMessage(JSON.stringify({ buzz: now }));
  });
}
export function play(feel: Feel) {
  for (const [after, tap] of feel) after ? setTimeout(buzz, after * 1000, tap) : buzz(tap);
}

/** Buzzes along with a countdown on the screen, in whole seconds. Null while there isn't one. */
export function useCountBuzz(left: number | null) {
  const was = useRef(left);
  useEffect(() => {
    const feel = countFeel(was.current, left);
    was.current = left;
    if (feel) play(feel);
  }, [left]);
}
