import { useEffect } from "react";
import { ApiError, api } from "./api.ts";
import { useShown } from "./live.ts";
import { app, appNotifies, askApple, iphone, readInApp } from "./phone.ts";
import { DEMO, goFresh, inside } from "./route.tsx";
import type { State } from "../../shared/types.ts";

// Notifications on this device. In a browser they need the service worker (public/sw.js), so only the built app has them, and a browser that
// has push: on an iPhone that means Popcornheads added to the Home Screen. The iPhone app has its own, which go through Apple.

const built = () => import.meta.env.PROD && "serviceWorker" in navigator;
const browserCan = () => built() && "PushManager" in window && "Notification" in window;
/** Whether this device can have them, from this server. */
export const canPush = (s: Pick<State, "pushKey" | "pushApp">) => (app ? s.pushApp && appNotifies : !!s.pushKey && browserCan());
/** An iPhone or iPad in the browser, where adding it to the Home Screen is what's missing. */
export const needsHomeScreen = () => !browserCan() && iphone();

/** A notification that's tapped while the app is open only goes to its page. Loading it again would lose what's being typed. */
function openFromWorker(e: MessageEvent) {
  const to = new URL(String((e.data as { go?: string } | null)?.go), location.origin);
  // The worker opens it itself when this doesn't answer.
  if (DEMO || to.origin !== location.origin || !e.ports[0]) return;
  e.ports[0].postMessage(true);
  goFresh(inside(to.pathname + to.search));
}
export function registerWorker() {
  if (built()) navigator.serviceWorker.addEventListener("message", openFromWorker);
  if (built()) addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

/** Who this device's notifications were last turned on as, or brought to. */
const HAS = "popcornheads-push";
/** The same for the iPhone app, with where Apple takes them. Without it they're off here, whatever iOS allows. */
const APP_HAS = "popcornheads-push-app";
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key: string, what: string | null) => {
  try {
    if (what) localStorage.setItem(key, what);
    else localStorage.removeItem(key);
  } catch {
    // Not allowed. They're only brought along again the next time.
  }
};
/** They're brought again once a day, in case the server doesn't have this device anymore and it still says that they're on. */
const today = () => new Date().toDateString().replace(/ /g, "-");
const FAILED = "Couldn't turn on notifications. Check your internet connection, then try again.";
async function address(ask: boolean): Promise<string | null> {
  const at = await askApple(ask);
  if (at === "failed") throw new ApiError(0, FAILED);
  return at;
}

/** Null without a service worker. `ready` would wait for one forever. */
const current = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;
export async function pushOnHere(): Promise<boolean> {
  if (app) return appNotifies && !!read(APP_HAS) && !!(await address(false));
  return browserCan() && Notification.permission === "granted" && !!(await current());
}

const keyBytes = (base64Url: string) => {
  const raw = atob(base64Url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64Url.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Moves this device's notifications to whoever is open on it now, when they're on. The server sends a device only what's for whoever asked last. */
export async function bringPush(personId: string) {
  if (app) {
    if (!(await pushOnHere())) return;
    // Apple can give a phone another address, after an update for one.
    const at = (await address(false))!, now = `${personId} ${at} ${today()}`;
    if (read(APP_HAS) === now) return;
    await api<State>("POST", "/push/on", { iphone: at });
    return remember(APP_HAS, now);
  }
  if (!(await pushOnHere())) return;
  // A browser can change its address too, and then the server only has one that goes nowhere.
  const sub = (await current())!, now = `${personId} ${sub.endpoint} ${today()}`;
  if (read(HAS) === now) return;
  await api<State>("POST", "/push/on", sub.toJSON());
  remember(HAS, now);
}

/** False when they said no, now or before. */
export async function turnOnPush(key: string | null): Promise<boolean> {
  if (app) {
    const at = await address(true);
    if (!at) return false;
    await api<State>("POST", "/push/on", { iphone: at });
    remember(APP_HAS, ` ${at}`);
    return true;
  }
  if ((await Notification.requestPermission()) !== "granted") return false;
  const { pushManager } = await navigator.serviceWorker.ready;
  const sub = (await pushManager.getSubscription()) ?? (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key!) }));
  await api<State>("POST", "/push/on", sub.toJSON());
  remember(HAS, null);
  return true;
}
/** Where this device gets them, for the server to forget. Empty where they aren't on. */
export async function pushAddress(): Promise<{ iphone?: string; endpoint?: string }> {
  if (app) {
    const at = read(APP_HAS)?.split(" ")[1];
    return at ? { iphone: at } : {};
  }
  const sub = browserCan() ? await current().catch(() => null) : null;
  return sub ? { endpoint: sub.endpoint } : {};
}
/** Once the server has. */
export async function forgetPush() {
  remember(app ? APP_HAS : HAS, null);
  if (!app && browserCan()) await current().then((sub) => sub?.unsubscribe()).catch(() => {});
}
/** Does nothing where they aren't on. */
export async function turnOffPush() {
  const at = await pushAddress();
  if (at.iphone || at.endpoint) await api<State>("POST", "/push/off", at);
  await forgetPush();
}

/** Takes away the notifications that lead to the page that's showing, as Messages does with what's been read. */
async function clear(path: string) {
  if (app) return appNotifies && readInApp(path);
  if (!browserCan() || Notification.permission !== "granted") return;
  for (const n of await (await navigator.serviceWorker.ready).getNotifications()) if (new URL(String((n.data as { url?: string } | null)?.url), location.origin).pathname === path) n.close();
}
export function useRead(path: string) {
  const [shown, n] = useShown();
  useEffect(() => {
    if (shown && !DEMO) void clear(path).catch(() => {});
  }, [path, shown, n]);
}
