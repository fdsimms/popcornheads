import { Agent } from "node:https";
import { sendNotification } from "web-push";
import { mayConnect, publicLookup } from "./addresses.ts";
import type { DB } from "./db.ts";
import { HttpError } from "./errors.ts";

// Notifications on a phone or computer that asked for them (Settings, "Notifications"). Each is encrypted to the device, so
// the services that carry them (Apple, Google, Mozilla) can't read it.

export interface Push {
  title: string;
  body: string;
  /** The screen it opens, as a full address. */
  url: string;
}
/** How long a notification is worth delivering, in seconds, to a phone that's off or has no signal. */
const A_DAY = 24 * 3600;
export interface Device {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface PushSender {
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
  publicKey: string;
  private privateKey: string;
  private subject: string;
  constructor(publicKey: string, privateKey: string, subject: string) {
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

export class NoPush implements PushSender {
  publicKey = null;
  async send(): Promise<boolean> {
    return true;
  }
}

export function subscribe(db: DB, personId: string, b: Record<string, unknown>) {
  const keys = (b.keys ?? {}) as Record<string, unknown>;
  const { endpoint } = b;
  const { p256dh, auth } = keys;
  if (typeof endpoint !== "string" || typeof p256dh !== "string" || typeof auth !== "string" || !pushAddress(endpoint) || p256dh.length > 200 || auth.length > 100) {
    throw new HttpError(400, "Couldn't turn on notifications on this device. Try again.");
  }
  // A device belongs to whoever turned them on last.
  db.prepare(
    "INSERT INTO push_devices (endpoint, person_id, p256dh, auth) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET person_id = excluded.person_id, p256dh = excluded.p256dh, auth = excluded.auth",
  ).run(endpoint, personId, p256dh, auth);
}
export const unsubscribe = (db: DB, personId: string, endpoint: unknown) => db.prepare("DELETE FROM push_devices WHERE endpoint = ? AND person_id = ?").run(String(endpoint), personId);
export const devicesOf = (db: DB, personId: string) => db.prepare("SELECT endpoint, p256dh, auth FROM push_devices WHERE person_id = ?").all(personId) as unknown as Device[];
