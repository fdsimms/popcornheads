import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api.ts";
import { DEMO, goFresh, inside } from "./route.tsx";
import { contrast } from "../../shared/color.ts";

// The iPhone app (phone/) is this site with a card on the Lock Screen on the night. The site hands it that card: the server writes what's on it
// (cards.ts), and the app puts it up and takes it down. The site also tells it which icon to have, when somebody asks for that (homeScreen.tsx).

/** The iPhone app, when this is open in it. */
export const app = (window as { ReactNativeWebView?: { postMessage(text: string): void } }).ReactNativeWebView;
/** Whether this is an iPhone or an iPad, in the app or not. An iPad says it's a Mac, and only its touch screen gives it away. */
export const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Whether it can open another app, such as an email one. One built before it could does nothing when asked. */
export const appOpensApps = !!(window as { popcornheadsOpensApps?: boolean }).popcornheadsOpensApps;
/** Whether a photo can be sent. An app built before it had leave to use the camera would close when somebody chose to take one. */
export const appSendsPhotos = !app || !!(window as { popcornheadsPhotos?: boolean }).popcornheadsPhotos;
/** And a video, which takes leave to use the microphone as well. */
export const appSendsVideos = !app || !!(window as { popcornheadsVideos?: boolean }).popcornheadsVideos;
/** Holding a picture offers to save it to Photos. An app built before it had leave to do that closes when somebody picks it, so nothing is offered there. */
export const keepPictures = () => {
  if (app && !(window as { popcornheadsSaves?: boolean }).popcornheadsSaves) document.documentElement.classList.add("no-saving");
};
/** Opened from the Home Screen or in the iPhone app, where there's no reload button and coming back to it doesn't load the page again. */
export const installed = () => !!app || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** What the app is sent: a card to put up, or null when there shouldn't be one. */
const send = (card: unknown) => app!.postMessage(JSON.stringify({ card }));

/** Which group the card that's up is from, for as long as a night can last. Apple takes one that's left behind away by itself. */
const CARD_OF = "card-of", A_NIGHT = 12 * 3_600_000;
const cardOf = (): string | null => {
  try {
    const { group, at } = JSON.parse(localStorage.getItem(CARD_OF)!) as { group: string; at: number };
    return Date.now() - at < A_NIGHT ? group : null;
  } catch {
    return null;
  }
};
/**
 * `night` is the one there should be a card for. Null is none, and undefined is not known yet. `group` is who they are in the group it's from,
 * or null for somebody who's signed out. Looking at another of their groups leaves the card for tonight up.
 */
export function useCardOnPhone(night: string | null | undefined, group: string | null) {
  useEffect(() => {
    if (!app || DEMO || night === undefined) return;
    if (night === null) {
      const of = cardOf();
      if (group && of && of !== group) return;
      localStorage.removeItem(CARD_OF);
      return send(null);
    }
    // Again each time the app is opened, because someone may have swiped the card away.
    const put = () => document.visibilityState === "visible" && void api("POST", "/cards", {}).then((card) => {
      localStorage.setItem(CARD_OF, JSON.stringify({ group, at: Date.now() }));
      send(card);
    }, () => {});
    put();
    document.addEventListener("visibilitychange", put);
    return () => document.removeEventListener("visibilitychange", put);
  }, [night, group]);
}

/** Says what color is behind the clock and the battery, so they can be read on it. Empty is the app's own, light or dark as the phone is. An app built before it could do this would take the card down. */
export function barsOn(back: string) {
  if (app && (window as { popcornheadsBars?: boolean }).popcornheadsBars) app.postMessage(JSON.stringify({ bars: back ? (contrast(back, "#ffffff") > contrast(back, "#000000") ? "light" : "dark") : null }));
}

/** Tapping the card opens the app, which asks for a page this way when it's running already. */
export const openFromPhone = () => app && addEventListener("popcornheads", (e) => goFresh(inside(String((e as CustomEvent).detail))));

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
/** Asks the app for something it answers with an event of its own. `late` is what to go by when it doesn't answer, after long enough to answer what iOS asks. */
const askApp = <T,>(message: Record<string, unknown>, event: string, late: T) =>
  new Promise<T>((done) => {
    const answer = (what: T) => (clearTimeout(waited), removeEventListener(event, heard), done(what));
    const heard = (e: Event) => answer((e as CustomEvent).detail as T);
    const waited = setTimeout(() => answer(late), 60_000);
    addEventListener(event, heard);
    app!.postMessage(JSON.stringify(message));
  });
/**
 * Reads the phone's calendars, and answers with the times only. `ask` lets iOS ask for permission. Null when they can't be read, or the app
 * doesn't answer.
 */
export async function askCalendar(ask: boolean): Promise<{ start: string; end: string }[] | null> {
  const events = await askApp<PhoneEvent[] | null>({ calendar: ask ? "ask" : "read" }, "popcornheads-calendar", null);
  if (!events) return null;
  localStorage.setItem(TITLES, JSON.stringify(Object.fromEntries(events.map((x) => [`${x.start}|${x.end}`, x.title]))));
  return events.map(({ start, end }) => ({ start, end }));
}

/** Whether the app can show notifications. One built before it could doesn't say so. */
export const appNotifies = !!(window as { popcornheadsNotifies?: boolean }).popcornheadsNotifies;
/** Where Apple takes notifications for this phone. `ask` lets iOS ask for permission. Null when iOS doesn't let the app show any, and "failed" when Apple didn't say. */
export const askApple = (ask: boolean) => askApp<string | null>({ notify: ask ? "ask" : "read" }, "popcornheads-notify", "failed");
/** Takes away the notifications that lead to a page. */
export const readInApp = (path: string) => app!.postMessage(JSON.stringify({ read: path }));
