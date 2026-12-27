import { api } from "./api.ts";
import type { State } from "../../shared/types.ts";

// Notifications on this device. They need the service worker (public/sw.js), so only the built app has them, and a browser that
// has push: on an iPhone that means Popcornheads added to the Home Screen.

const built = () => import.meta.env.PROD && "serviceWorker" in navigator;
export const canPush = () => built() && "PushManager" in window && "Notification" in window;
/** An iPhone or iPad in the browser, where adding it to the Home Screen is what's missing. */
export const needsHomeScreen = () => !canPush() && /iPhone|iPad/.test(navigator.userAgent);

export function registerWorker() {
  if (built()) addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

const current = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
export async function pushOnHere(): Promise<boolean> {
  return canPush() && Notification.permission === "granted" && !!(await current());
}

const keyBytes = (base64Url: string) => {
  const raw = atob(base64Url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64Url.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Who this device's notifications were last turned on as, or brought to. */
const HAS = "popcornheads-push";
const remember = (personId: string | null) => {
  try {
    if (personId) localStorage.setItem(HAS, personId);
    else localStorage.removeItem(HAS);
  } catch {
    // Not allowed. They're only brought along again the next time.
  }
};
/** Moves this device's notifications to whoever is open on it now, when they're on. The server sends a device only what's for whoever asked last. */
export async function bringPush(personId: string) {
  let had: string | null = null;
  try {
    had = localStorage.getItem(HAS);
  } catch {
    // As if it had never been done.
  }
  if (had === personId || !(await pushOnHere())) return;
  await api<State>("POST", "/push/on", (await current())!.toJSON());
  remember(personId);
}

/** False when they said no, now or before. */
export async function turnOnPush(key: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== "granted") return false;
  const { pushManager } = await navigator.serviceWorker.ready;
  const sub = (await pushManager.getSubscription()) ?? (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  await api<State>("POST", "/push/on", sub.toJSON());
  remember(null);
  return true;
}
export async function turnOffPush() {
  const sub = await current();
  if (!sub) return;
  await api<State>("POST", "/push/off", { endpoint: sub.endpoint });
  remember(null);
  await sub.unsubscribe();
}
