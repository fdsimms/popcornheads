import { type KeyObject, createPrivateKey, sign } from "node:crypto";
import { type ClientHttp2Session, connect } from "node:http2";

// Sends what's on a card on an iPhone's Lock Screen (cards.ts) through Apple, which only takes HTTP/2, so `fetch` can't. Nothing else goes this way:
// notifications are push.ts.

/** The iPhone app's bundle identifier, as in phone/app.json (server/test/cards.test.ts checks). */
export const APP_ID = "com.fdsimms.popcornheads";

/** Where to send to. A build put on a phone from Xcode gets its address from Apple's test service, and one from TestFlight or the App Store from the real one. */
export interface CardAddress {
  token: string;
  test: boolean;
}
export interface CardSender {
  /** False when this server has no key from Apple, so nobody is offered a card. */
  ready: boolean;
  /** Where it was taken, which may be the other service than the one asked for. Null when that card is gone from the phone. */
  send(to: CardAddress, aps: Record<string, unknown>): Promise<CardAddress | null>;
}
export class NoCards implements CardSender {
  ready = false;
  async send(): Promise<null> {
    return null;
  }
}

/** Apple wants a new pass at least every hour, and no more often than every 20 minutes. */
const PASS_LASTS = 40 * 60_000;
/** A card is worth bringing up to date this long after, on a phone with no signal. */
const GOOD_FOR = 4 * 3600;
/** A connection that's been quiet is closed, since one that has silently died would hold up the next countdown. */
const QUIET = 60_000;
/** A countdown is ten seconds, so one that hasn't been taken by now is sent again. */
const PATIENCE = 3000;

export class AppleCards implements CardSender {
  ready = true;
  private key: KeyObject;
  private keyId: string;
  private teamId: string;
  private hosts: { real: string; test: string };
  private open = new Map<string, ClientHttp2Session>();
  private pass = { text: "", at: 0 };

  /** `key` is what's in the .p8 file Apple gives out. */
  constructor(key: string, keyId: string, teamId: string, hosts = { real: "https://api.push.apple.com", test: "https://api.sandbox.push.apple.com" }) {
    this.key = createPrivateKey(key.replaceAll("\\n", "\n"));
    this.keyId = keyId;
    this.teamId = teamId;
    this.hosts = hosts;
  }

  async send(to: CardAddress, aps: Record<string, unknown>): Promise<CardAddress | null> {
    // The phone doesn't say which service its address is from, and the wrong one answers that there's no such address. A key can be for only one
    // of them as well.
    let notOurs = "";
    for (const test of [to.test, !to.test]) {
      const { status, reason } = await this.post(test, to.token, aps);
      if (status === 200) return { token: to.token, test };
      if (status === 410) return null;
      if (reason === "BadEnvironmentKeyIdInToken") notOurs = test ? "Sandbox" : "Production";
      else if (reason !== "BadDeviceToken") throw new Error(`Apple answered ${status} ${reason}`);
    }
    if (notOurs) throw new Error(`The key from Apple isn't for ${notOurs}, which this phone's app needs. Make one for ${notOurs} and set APPLE_KEY and APPLE_KEY_ID to it.`);
    return null;
  }

  private async post(test: boolean, token: string, aps: Record<string, unknown>) {
    const host = test ? this.hosts.test : this.hosts.real;
    const on = this.connection(host);
    try {
      return await this.ask(on, token, aps);
    } catch {
      // The connection may have been the problem, so once more on a new one.
      on.destroy();
      if (this.open.get(host) === on) this.open.delete(host);
      return this.ask(this.connection(host), token, aps);
    }
  }

  private ask(on: ClientHttp2Session, token: string, aps: Record<string, unknown>): Promise<{ status: number; reason: string }> {
    return new Promise((resolve, reject) => {
      const req = on.request({
        ":method": "POST",
        ":path": `/3/device/${token}`,
        authorization: `bearer ${this.passNow()}`,
        "apns-topic": `${APP_ID}.push-type.liveactivity`,
        "apns-push-type": "liveactivity",
        "apns-priority": "10",
        "apns-expiration": String(Math.floor(Date.now() / 1000) + GOOD_FOR),
      });
      let status = 0;
      let body = "";
      req.setEncoding("utf8");
      req.setTimeout(PATIENCE, () => req.destroy(new Error("Apple didn't answer")));
      req.on("response", (h) => (status = Number(h[":status"])));
      req.on("data", (d: string) => (body += d));
      req.on("error", reject);
      req.on("close", () => {
        if (!status) return reject(new Error("The connection to Apple closed"));
        let reason = "";
        try {
          reason = body ? String((JSON.parse(body) as { reason?: unknown }).reason) : "";
        } catch {
          // Not from Apple itself. The status says enough.
        }
        resolve({ status, reason });
      });
      req.end(JSON.stringify({ aps }));
    });
  }

  private connection(host: string): ClientHttp2Session {
    const now = this.open.get(host);
    if (now && !now.closed && !now.destroyed) return now;
    const s = connect(host);
    const drop = () => this.open.get(host) === s && this.open.delete(host);
    // What was being sent on it hears about it too, and that's where it's dealt with.
    s.on("error", drop);
    s.on("goaway", drop);
    s.on("close", drop);
    s.setTimeout(QUIET, () => s.close());
    this.open.set(host, s);
    return s;
  }

  private passNow(): string {
    if (Date.now() - this.pass.at > PASS_LASTS) {
      const part = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url");
      const text = `${part({ alg: "ES256", kid: this.keyId })}.${part({ iss: this.teamId, iat: Math.floor(Date.now() / 1000) })}`;
      this.pass = { text: `${text}.${sign("sha256", Buffer.from(text), { key: this.key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`, at: Date.now() };
    }
    return this.pass.text;
  }
}
