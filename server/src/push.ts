import { Agent } from "node:https";
import { sendNotification } from "web-push";
import { mayConnect, publicLookup } from "./addresses.ts";
import { isToken } from "./apple.ts";
import type { DB } from "./db.ts";
import { HttpError } from "./errors.ts";

// Notifications on a phone or computer that asked for them (Settings, "Notifications"). In a browser, or on a Home Screen, each is encrypted to the
// device, so the services that carry them (Apple, Google, Mozilla) can't read it. The iPhone app's go through Apple (apple.ts), which can.

export interface Push {
  title: string;
  body: string;
  /** The screen it opens, as a full address. */
  url: string;
}
/** How long a notification is worth delivering, in seconds, to a phone that's off or has no signal. */
export const A_DAY = 24 * 3600;
export interface Device {
  endpoint: string;
  p256dh: string;
  auth: string;
}
/** An iPhone with the app, by the address Apple gave it. `test` is whether that's from Apple's test service, as builds put on from Xcode are. */
export interface Iphone {
  token: string;
  test: boolean;
}
export interface IphoneSender {
  /** Where it was taken, which may be the other service than the one asked for. Null when the app is gone from that phone. */
  notify(to: Iphone, push: Push, goodFor: number): Promise<Iphone | null>;
}
export interface PushSender {
  /** Null when this server has no key from Apple. */
  iphones: IphoneSender | null;
  /** What a browser needs to subscribe, or null when this server has no keys. */
  publicKey: string | null;
  /** False when the device is gone for good, so it can be dropped. */
  send(to: Device, push: Push, goodFor?: number): Promise<boolean>;
}

const guarded = new Agent({ lookup: publicLookup });
function pushAddress(raw: string): boolean {
  if (raw.length > 1000 || !URL.canParse(raw)) return false;
  const url = new URL(raw);
  return url.protocol === "https:" && mayConnect(url);
}

/** Sends with this server's own keys (`npx web-push generate-vapid-keys` makes a pair). */
export class WebPushSender implements PushSender {
  iphones: IphoneSender | null;
  publicKey: string;
  private privateKey: string;
  private subject: string;
  constructor(publicKey: string, privateKey: string, subject: string, iphones: IphoneSender | null = null) {
    this.iphones = iphones;
    this.publicKey = publicKey;
    this.privateKey = privateKey;
    this.subject = subject;
  }
  async send(to: Device, push: Push, goodFor = A_DAY): Promise<boolean> {
    if (!pushAddress(to.endpoint)) return false;
    try {
      await sendNotification({ endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } }, JSON.stringify(push), {
        vapidDetails: { subject: this.subject, publicKey: this.publicKey, privateKey: this.privateKey },
        TTL: goodFor,
        timeout: 10_000,
        agent: guarded,
      });
      return true;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return false;
      throw e;
    }
  }
}

/** For a server without keys of its own, which can still have one from Apple. */
export class NoPush implements PushSender {
  publicKey = null;
  iphones: IphoneSender | null;
  constructor(iphones: IphoneSender | null = null) {
    this.iphones = iphones;
  }
  async send(): Promise<boolean> {
    return true;
  }
}

const COULDNT = "Couldn't turn on notifications on this device. Try again.";
export function subscribe(db: DB, personId: string, b: Record<string, unknown>) {
  if ("iphone" in b) {
    if (!isToken(b.iphone)) throw new HttpError(400, COULDNT);
    db.prepare("INSERT INTO iphones (token, person_id) VALUES (?, ?) ON CONFLICT DO UPDATE SET person_id = excluded.person_id").run(b.iphone, personId);
    return;
  }
  const keys = (b.keys ?? {}) as Record<string, unknown>;
  const { endpoint } = b;
  const { p256dh, auth } = keys;
  if (typeof endpoint !== "string" || typeof p256dh !== "string" || typeof auth !== "string" || !pushAddress(endpoint) || p256dh.length > 200 || auth.length > 100) {
    throw new HttpError(400, COULDNT);
  }
  // A device belongs to whoever turned them on last.
  db.prepare(
    "INSERT INTO push_devices (endpoint, person_id, p256dh, auth) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET person_id = excluded.person_id, p256dh = excluded.p256dh, auth = excluded.auth",
  ).run(endpoint, personId, p256dh, auth);
}
export const unsubscribe = (db: DB, personId: string, b: Record<string, unknown>) =>
  "iphone" in b
    ? db.prepare("DELETE FROM iphones WHERE token = ? AND person_id = ?").run(String(b.iphone), personId)
    : db.prepare("DELETE FROM push_devices WHERE endpoint = ? AND person_id = ?").run(String(b.endpoint), personId);
export const devicesOf = (db: DB, personId: string) => db.prepare("SELECT endpoint, p256dh, auth FROM push_devices WHERE person_id = ?").all(personId) as unknown as Device[];
export const iphonesOf = (db: DB, personId: string): Iphone[] =>
  (db.prepare("SELECT token, test FROM iphones WHERE person_id = ?").all(personId) as { token: string; test: number }[]).map((x) => ({ token: x.token, test: !!x.test }));
/** Whether anything of theirs gets notifications. */
export const hasPush = (db: DB, personId: string) => devicesOf(db, personId).length + iphonesOf(db, personId).length > 0;
