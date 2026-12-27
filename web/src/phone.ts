import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api.ts";
import { DEMO, go, inside } from "./route.tsx";

// The iPhone app (phone/) is this site with a card on the Lock Screen on the night. The site hands it that card: the server writes what's on it
// (cards.ts), and the app puts it up and takes it down. The site also tells it which icon to have, when somebody asks for that (homeScreen.tsx).

/** The iPhone app, when this is open in it. */
export const app = (window as { ReactNativeWebView?: { postMessage(text: string): void } }).ReactNativeWebView;
/** Whether it can open another app, such as an email one. One built before it could does nothing when asked. */
export const appOpensApps = !!(window as { popcornheadsOpensApps?: boolean }).popcornheadsOpensApps;
/** Whether a photo can be sent. An app built before it had leave to use the camera would close when somebody chose to take one. */
export const appSendsPhotos = !app || !!(window as { popcornheadsPhotos?: boolean }).popcornheadsPhotos;
/** And a video, which takes leave to use the microphone as well. */
export const appSendsVideos = !app || !!(window as { popcornheadsVideos?: boolean }).popcornheadsVideos;
/** Opened from the Home Screen or in the iPhone app, where there's no reload button and coming back to it doesn't load the page again. */
export const installed = () => !!app || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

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

/** The icons that are built into the app (appIcons.ts), and which of them it has on now. Null is the usual one. */
interface AppIcon { all: string[]; now: string | null }
/** The app says so before the page loads, and again when it changes. A version from before there were any icons never does. */
const appIcon = () => (window as { popcornheadsIcon?: AppIcon }).popcornheadsIcon;
const onIcon = (tell: () => void) => {
  addEventListener("popcornheads-icon", tell);
  return () => removeEventListener("popcornheads-icon", tell);
};
export const useAppIcon = () => useSyncExternalStore(onIcon, appIcon);
/** Only for an app that has icons. An older one would take the card down. */
export const putIcon = (name: string | null) => app!.postMessage(JSON.stringify({ icon: name }));

/** Whether the app can read the phone's calendars. One built before it could doesn't say so. */
export const phoneCalendar = !!(window as { popcornheadsCalendar?: boolean }).popcornheadsCalendar;
/** What the app read: when each thing is, and its name, which stays on this phone. */
interface PhoneEvent { start: string; end: string; title: string }
const TITLES = "calendar-titles";
export const titleOnPhone = (key: string): string => {
  try {
    return (JSON.parse(localStorage.getItem(TITLES) ?? "{}") as Record<string, string>)[key] ?? "";
  } catch {
    return "";
  }
};
/**
 * Reads the phone's calendars, and answers with the times only. `ask` lets iOS ask for permission. Null when they can't be read, or the app
 * doesn't answer.
 */
export const askCalendar = (ask: boolean) =>
  new Promise<{ start: string; end: string }[] | null>((done) => {
    const heard = (e: Event) => {
      clearTimeout(late);
      removeEventListener("popcornheads-calendar", heard);
      const events = (e as CustomEvent).detail as PhoneEvent[] | null;
      if (!events) return done(null);
      localStorage.setItem(TITLES, JSON.stringify(Object.fromEntries(events.map((x) => [`${x.start}|${x.end}`, x.title]))));
      done(events.map(({ start, end }) => ({ start, end })));
    };
    // Long enough to answer what iOS asks.
    const late = setTimeout(() => (removeEventListener("popcornheads-calendar", heard), done(null)), 60_000);
    addEventListener("popcornheads-calendar", heard);
    app!.postMessage(JSON.stringify({ calendar: ask ? "ask" : "read" }));
  });
