import { useEffect } from "react";
import { api } from "./api.ts";
import { DEMO, go, inside } from "./route.tsx";

// The iPhone app (phone/) is this site with a card on the Lock Screen on the night. All the site does for it is hand it that card: the server
// writes what's on it (cards.ts), and the app puts it up and takes it down.

/** The iPhone app, when this is open in it. */
export const app = (window as { ReactNativeWebView?: { postMessage(text: string): void } }).ReactNativeWebView;
/** Whether it can open another app, such as an email one. One built before it could does nothing when asked. */
export const appOpensApps = !!(window as { popcornheadsOpensApps?: boolean }).popcornheadsOpensApps;
/** What the app is sent: a card to put up, or null when there shouldn't be one. */
const send = (card: unknown) => app!.postMessage(JSON.stringify({ card }));

/** `night` is the one there should be a card for. Null is none, and undefined is not known yet. */
export function useCardOnPhone(night: string | null | undefined) {
  useEffect(() => {
    if (!app || DEMO || night === undefined) return;
    if (night === null) return send(null);
    // Again each time the app is opened, because someone may have swiped the card away.
    const put = () => document.visibilityState === "visible" && void api("POST", "/cards", {}).then(send, () => {});
    put();
    document.addEventListener("visibilitychange", put);
    return () => document.removeEventListener("visibilitychange", put);
  }, [night]);
}

/** Tapping the card opens the app, which asks for a page this way when it's running already. */
export const openFromPhone = () => app && addEventListener("popcornheads", (e) => go(inside(String((e as CustomEvent).detail))));
