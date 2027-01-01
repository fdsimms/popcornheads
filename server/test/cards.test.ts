import { generateKeyPairSync, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { type IncomingHttpHeaders, createServer } from "node:http2";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { APP_ID, Apple } from "../src/apple.ts";
import type { Card, CardNow, Face } from "../src/cards.ts";
import { GUEST_BOX } from "../../shared/boxes.ts";
import { WEB, setup } from "./helpers.ts";

type Phone = Awaited<ReturnType<typeof setup>>["Ana"];
type Put = { night: string; key: string } & CardNow;
/** When the countdown in these is over: 8:20:10 PM on December 3. */
const ZERO = Date.parse("2026-12-04T01:20:10Z") / 1000;
const START = { episode: 5, position: 0 };

/** Thursday's night, ten minutes before it starts, with a way to put a card on somebody's phone. */
async function night(own = false) {
  const a = await setup();
  await a.Ana.post("/api/titles", { kind: "show", name: "Lantern Hill", season: 2, episodes: 10, to: "now", watched: 4 });
  if (own) await a.Ana.post("/api/group", { ownCountdown: true });
  await a.agree();
  a.go("2026-12-04T01:20:00Z");
  let n = 0;
  const put = async (who: Phone): Promise<Put & { token: string }> => {
    const r = await who.call("POST", "/api/cards", {});
    expect(r.status).toBe(200);
    const token = `${++n}`.padStart(64, "a");
    await a.device().post("/api/card/token", { key: r.body.key, token });
    await settle();
    return { ...r.body, token };
  };
  /** Taps the button on a card, on a phone that isn't signed in: the card's own key is all it has. */
  const tap = async (c: Put, face: Card, does = face.face.button!.does) => {
    const r = await a.device().call("POST", "/api/card/tap", { key: c.key, does, episode: face.episode, position: face.position });
    await settle();
    return r.status === 200 ? (r.body as CardNow).card : (r.body.error as string);
  };
  const told = (c: { token: string }) => a.apple.sent.filter((x) => x.to === c.token).map((x) => x.aps);
  const last = (c: { token: string }): Card => told(c).at(-1)["content-state"];
  return { ...a, put, tap, told, last, go: async (iso: string) => (a.go(iso), await a.cards.sweep()) };
}
/** What's sent to phones isn't waited for by anyone who changes something. */
const settle = () => new Promise((done) => setTimeout(done, 5));
const said = ({ row: _, button, ...words }: Face) => ({ ...words, button: button?.label });
const moods = (f: Face) => f.row.map((r) => `${r.box} ${r.mood}`);

describe("the card on the night", () => {
  it("comes up an hour before, asks ten minutes before, and goes when it's over", async () => {
    const a = await night();
    await a.go("2026-12-04T00:29:00Z");
    expect((await a.Ana.state()).card).toBeNull();
    expect(await a.Ana.no("/api/cards")).toBe("There's nothing to show a card for right now.");
    await a.go("2026-12-04T00:30:00Z");
    expect((await a.Ana.state()).card).toBe((await a.Ana.state()).night!.id);
    const c = await a.put(a.Ana);
    expect(said(c.card.face)).toEqual({ head: "Lantern Hill", sub: "Episode 5 today", text: "8:30", button: undefined });
    expect(c.card.next).toEqual({ at: Date.parse("2026-12-04T01:20:00Z") / 1000, face: expect.objectContaining({ head: "Waiting for you and 3 others" }) });
    await a.go("2026-12-04T01:20:00Z");
    expect(said(a.last(c).face)).toEqual({ head: "Waiting for you and 3 others", sub: "Pause episode 5 right at the start", button: "I'm ready" });
    expect(a.last(c).next).toBeUndefined();
    await a.go("2026-12-04T14:00:00Z");
    expect(a.told(c).at(-1)).toMatchObject({ event: "end" });
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM cards").get()).toEqual({ n: 0 });
  });

  it("stays for a home that's still watching when somebody says how far everyone got, and says when they've finished", async () => {
    const a = await night();
    for (const who of [a.Ana, a.Cam]) await who.post("/api/together/ready", { ready: true, ...START });
    await a.go("2026-12-04T02:10:10Z");
    const title = (await a.Ana.state()).now!.id;
    await a.Dee.post("/api/talk/place", { title, episode: 5, position: 38 * 60_000 });
    const [ana, cam] = [await a.put(a.Ana), await a.put(a.Cam)];
    await a.Ana.post("/api/progress", { title, watched: 5 });
    await settle();
    expect(a.told(ana).at(-1)).toMatchObject({ event: "end" });
    expect((await a.Ana.state()).card).toBeNull();
    expect((await a.Cam.state()).card).not.toBeNull();
    expect(said(a.last(cam)?.face ?? cam.card.face)).toMatchObject({ head: "Watching together" });
    await a.go("2026-12-04T02:22:30Z");
    expect(a.told(cam).at(-1)).toMatchObject({ event: "end" });
  });

  it("says so on the card of whoever has finished it, with no clock and nothing to pause", async () => {
    const a = await night();
    for (const who of [a.Ana, a.Cam]) await who.post("/api/together/ready", { ready: true, ...START });
    await a.go("2026-12-04T02:10:10Z");
    const title = (await a.Ana.state()).now!.id, ana = await a.put(a.Ana);
    await a.Ben.post("/api/talk/seen", { title, episode: 5 });
    await settle();
    const { face } = a.last(ana);
    expect(said(face)).toEqual({ head: "You've finished this one", sub: expect.stringContaining("Episode 5"), button: undefined });
    expect(face.since).toBeUndefined();
  });

  it("goes from ready to the countdown to watching to paused", async () => {
    const a = await night();
    const [ana, cam] = [await a.put(a.Ana), await a.put(a.Cam)];
    const mine = (await a.tap(ana, ana.card)) as Card;
    expect(said(mine.face)).toEqual({ head: "Waiting for Cam and Dee", sub: "The countdown starts when everyone is ready", button: "You're ready" });
    // Yours is first, and one tap is enough for everyone in the same room.
    expect(moods(mine.face)).toEqual(["0 in", "1 in", "2 wait", "3 wait"]);
    expect(moods(a.last(cam).face)).toEqual(["2 wait", "0 in", "1 in", "3 wait"]);
    expect(said(a.last(cam).face)).toMatchObject({ head: "Waiting for you and Dee", button: "I'm ready" });

    // The last home: every phone gets the same moment to count to, and is woken up for it.
    const going = (await a.tap(cam, a.last(cam))) as Card;
    expect(said(going.face)).toEqual({ head: "Press play at 0", sub: "Episode 5 of Lantern Hill", until: ZERO, button: "Stop the countdown" });
    expect(said(going.next!.face)).toEqual({ head: "Watching together", sub: "Episode 5 of Lantern Hill", since: ZERO, button: "Pause everyone" });
    for (const c of [ana, cam]) expect(a.told(c).at(-1)).toMatchObject({ event: "update", "stale-date": ZERO, "content-state": { face: { until: ZERO } }, alert: { title: "Press play at 0", body: "Episode 5 of Lantern Hill", sound: "default" } });
    expect((await a.Ana.state()).together!.startsAt).toBe(ZERO * 1000);

    await a.go("2026-12-04T01:20:11Z");
    expect(a.told(ana).at(-1)).not.toHaveProperty("alert");
    // What the phone changed to by itself, so nothing on it moves when this gets there.
    expect(a.last(cam).face).toEqual(going.next!.face);
    await a.go("2026-12-04T01:32:51Z");
    const paused = (await a.tap(cam, a.last(cam))) as Card;
    expect(said(paused.face)).toEqual({ head: "You paused at", sub: "Go to 12:41 on your TV and leave it paused.", text: "12:41", button: "I'm ready" });
    expect(said(a.last(ana).face)).toMatchObject({ head: "Cam paused at", text: "12:41" });
    expect(a.last(ana)).toMatchObject({ episode: 5, position: 761_000 });
  });

  it("stops the countdown, and takes back being ready", async () => {
    const a = await night();
    const ana = await a.put(a.Ana);
    const mine = (await a.tap(ana, ana.card)) as Card;
    expect(((await a.tap(ana, mine)) as Card).face.button!.does).toBe("ready");
    await a.tap(ana, ana.card);
    await a.Cam.post("/api/together/ready", { ready: true, ...START });
    await settle();
    const stopped = (await a.tap(ana, a.last(ana))) as Card;
    expect(said(stopped.face)).toEqual({ head: "You stopped the countdown", sub: "Pause episode 5 right at the start", button: "I'm ready" });
  });

  it("asks the app to be opened when the group counts down out loud", async () => {
    const a = await night(true);
    const ana = await a.put(a.Ana);
    expect(said(((await a.tap(ana, ana.card)) as Card).face)).toMatchObject({ head: "Waiting for Cam and Dee", sub: "Count down when everyone is ready" });
    await a.Cam.post("/api/together/ready", { ready: true, ...START });
    await settle();
    expect(said(a.last(ana).face)).toEqual({ head: "Everyone is ready", sub: "Count down out loud, then tap this to say you pressed play.", button: "You're ready" });
    await a.Cam.post("/api/together/start");
    await settle();
    expect(said(a.last(ana).face)).toMatchObject({ head: "Watching together", since: ZERO - 10 });
    expect(a.told(ana).some((x) => "alert" in x)).toBe(false);
  });

  it("shows a home's own time after an ad break, and says when it started without them", async () => {
    const a = await night();
    const [ana, cam] = [await a.put(a.Ana), await a.put(a.Cam)];
    await a.tap(ana, ana.card);
    await a.Ana.post("/api/together/start");
    await a.go("2026-12-04T01:30:10Z");
    expect(said(a.last(cam).face)).toEqual({ head: "Everyone started without you", sub: "Tap this to catch up", button: undefined });
    const ep = { title: (await a.Ana.state()).now!.id, episode: 5 };
    await a.Ana.post("/api/talk/place", { ...ep, going: false });
    await settle();
    expect(said(a.last(ana).face)).toMatchObject({ head: "Ad break", text: "10:00" });
    await a.go("2026-12-04T01:32:10Z");
    await a.Ana.post("/api/talk/place", { ...ep, going: true });
    await settle();
    expect(said(a.last(ana).face)).toMatchObject({ head: "Watching together", since: ZERO + 120 });
  });

  it("is in the colors of the show's picture, and small enough for Apple", async () => {
    const a = await night();
    a.db.prepare("UPDATE titles SET name = ?").run("The Extremely Long and Winding Name of a Show about Lanterns".padEnd(120, "!"));
    a.db.prepare("UPDATE people SET name = substr(name || 'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww', 1, 40)").run();
    const c = await a.put(a.Ana);
    await a.tap(c, c.card);
    await a.Cam.post("/api/together/ready", { ready: true, ...START });
    await settle();
    expect(Object.keys(a.last(c).colors)).toEqual(["page", "ink", "title", "soft", "main", "onMain"]);
    // 4 KB is the most Apple takes, and this group has four of the eight people and four guests there can be.
    expect(JSON.stringify({ aps: a.told(c).at(-1) }).length).toBeLessThan(4096 - 2 * 8 * 30);
  });
});

describe("what's kept off it", () => {
  it("is anything anyone says, or that there's something to hear", async () => {
    const a = await night();
    const ana = await a.put(a.Ana);
    await a.tap(ana, ana.card);
    await a.Cam.post("/api/together/ready", { ready: true, ...START });
    await a.go("2026-12-04T01:30:00Z");
    const before = a.told(ana).length;
    const ep = { title: (await a.Ana.state()).now!.id, episode: 5 };
    await a.Cam.post("/api/talk/say", { ...ep, words: "It was the baker" });
    await a.Cam.post("/api/talk/throw", { ...ep, pieces: 3 });
    await settle();
    expect(a.told(ana)).toHaveLength(before);
  });
  it("is a guest's phone, and anyone who can't make it", async () => {
    const a = await night();
    const { night: n } = await a.Ana.state();
    const riley = a.device();
    await riley.post(n!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: null });
    expect((await riley.state()).card).toBeNull();
    expect((await riley.call("POST", "/api/cards", {})).status).toBe(403);
    const dee = await a.put(a.Dee);
    expect(dee.card.face.row).toContainEqual({ box: GUEST_BOX, mood: "wait" });
    await a.Dee.post(`/api/nights/${n!.id}/rsvp`, { can: false });
    await settle();
    expect(a.told(dee).at(-1)).toMatchObject({ event: "end" });
    expect((await a.Dee.state()).card).toBeNull();
    // A lid for whoever can't, on everyone else's.
    expect(moods((await a.put(a.Ana)).card.face)).toContain("3 out");
  });
  it("is everything, on a server with no key from Apple", async () => {
    const a = await night();
    a.apple.ready = false;
    expect((await a.Ana.state()).card).toBeNull();
    expect(await a.Ana.no("/api/cards")).toContain("nothing to show a card for");
  });
});

describe("a card's key", () => {
  it("does what's on the card and nothing else", async () => {
    const a = await night();
    const c = await a.put(a.Ana);
    expect(await a.tap(c, c.card, "start" as "ready")).toBe("Open Popcornheads to do that.");
    for (const key of [undefined, "", "nope", { key: c.key }]) expect((await a.device().call("POST", "/api/card/tap", { key, does: "ready", ...START })).status).toBe(410);
    expect((await a.device().call("GET", "/api/state")).status).toBe(401);
    // It isn't a way to sign in, and what's kept here isn't the key.
    expect((await a.app.request("/api/state", { headers: { Cookie: `popcornheads=${c.key}` } })).status).toBe(401);
    expect(JSON.stringify(a.db.prepare("SELECT * FROM cards").all())).not.toContain(c.key);
    expect(await a.device().no("/api/card/token", { key: c.key, token: "../../3/device/x" })).toBe("That isn't an address from Apple.");
  });
  it("isn't ready at a place that has changed since the card was drawn", async () => {
    const a = await night();
    const c = await a.put(a.Ana);
    await a.Cam.post("/api/together/time", { position: 60_000 });
    const now = (await a.tap(c, c.card)) as Card;
    expect(now).toMatchObject({ position: 60_000, face: { head: "Starting from", text: "1:00", button: { does: "ready" } } });
  });
  it("stops working, and the card goes, when they sign out, are removed, or the night is called off", async () => {
    for (const end of [
      (a: Awaited<ReturnType<typeof night>>) => a.Dee.post("/api/sign-out"),
      (a: Awaited<ReturnType<typeof night>>) => a.Ana.post(`/api/people/${a.ids.Dee}/remove`),
      async (a: Awaited<ReturnType<typeof night>>) => a.Ana.post(`/api/nights/${(await a.Ana.state()).night!.id}/cancel`),
    ]) {
      const a = await night();
      const c = await a.put(a.Dee);
      await end(a);
      await settle();
      expect(a.told(c).at(-1)).toMatchObject({ event: "end" });
      expect(await a.tap(c, c.card, "ready")).toBe("This card is out of date. Open Popcornheads to see today's.");
    }
  });
});

describe("keeping cards up to date", () => {
  it("is for the group that's open on a phone that's in two, and goes when it's signed out of both", async () => {
    const a = await night();
    const c = await a.put(a.Ana);
    await a.Ana.post("/api/groups", { setup: "letmein", email: "ana@example.com", emailCode: await a.codeFor(a.Ana, "ana@example.com", { setup: "letmein" }), name: "Ana", tz: "Europe/London", group: "Test" });
    expect((await a.Ana.state()).card).toBeNull();
    expect((await a.Ana.call("POST", "/api/cards", {})).status).toBe(409);
    // The one that's up already still works, because it goes by its own key.
    expect(moods(((await a.tap(c, c.card)) as Card).face)).toContain("0 in");
    await a.Ana.post("/api/switch", { person: a.ids.Ana });
    const again = await a.put(a.Ana);
    expect(again.night).toBe(c.night);
    await a.Ana.post("/api/switch", { person: ((await a.Ana.call("GET", "/api/groups")).body as { id: string }[])[0].id });
    await a.Ana.post("/api/sign-out");
    await settle();
    for (const x of [c, again]) expect(a.told(x).at(-1)).toMatchObject({ event: "end" });
  });
  it("sends each change once, every one newer than the last, even in the same second", async () => {
    const a = await night();
    const c = await a.put(a.Ana);
    const first = a.told(c).length;
    await a.cards.sweep();
    await a.Ben.post("/api/me", { name: "Ben" });
    await settle();
    expect(a.told(c)).toHaveLength(first);
    for (const ready of [true, false, true]) await a.Cam.post("/api/together/ready", { ready, ...START });
    await settle();
    const at = a.told(c).map((x) => x.timestamp);
    expect(at.length).toBe(first + 3);
    expect(at).toEqual([...new Set(at)].sort((x, y) => x - y));
  });
  it("tries again when Apple can't be reached, and gives up on a card that's gone from the phone", async () => {
    const a = await night();
    const c = await a.put(a.Ana);
    a.apple.down = true;
    await a.Cam.post("/api/together/ready", { ready: true, ...START });
    await settle();
    a.apple.down = false;
    await a.cards.sweep();
    expect(moods(a.last(c).face)).toContain("2 in");
    a.apple.gone.add(c.token);
    await a.Cam.post("/api/together/ready", { ready: false, ...START });
    await settle();
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM cards").get()).toEqual({ n: 0 });
  });
  it("keeps the ones being put up, and drops the ones that never were", async () => {
    const a = await night();
    const [one, two] = [(await a.Ana.call("POST", "/api/cards", {})).body as Put, (await a.Ana.call("POST", "/api/cards", {})).body as Put];
    await a.device().post("/api/card/token", { key: one.key, token: "b".repeat(64) });
    a.go("2026-12-04T01:31:00Z");
    await a.put(a.Ana);
    expect(await a.device().no("/api/card/token", { key: two.key, token: "c".repeat(64) })).toContain("out of date");
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM cards").get()).toEqual({ n: 2 });
  });
});

describe("Apple's side", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const PEM = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
  const TOKEN = "ab".repeat(32);
  /** Something that answers the way Apple does. Null cuts off the connection. */
  async function apple(answer: (n: number) => [status: number, reason?: string] | null) {
    const seen: { headers: IncomingHttpHeaders; body: any }[] = [];
    const s = createServer();
    s.on("stream", (stream, headers) => {
      let text = "";
      stream.on("error", () => {});
      stream.on("data", (d) => (text += d));
      stream.on("end", () => {
        // Cut off along with another one on the same connection.
        if (!text) return;
        seen.push({ headers, body: JSON.parse(text) });
        const a = answer(seen.length);
        if (!a) return stream.session!.destroy();
        stream.respond({ ":status": a[0] });
        stream.end(a[1] ? JSON.stringify({ reason: a[1] }) : "");
      });
    });
    await new Promise<void>((done) => s.listen(0, "127.0.0.1", done));
    return { seen, url: `http://127.0.0.1:${(s.address() as AddressInfo).port}` };
  }

  it("is asked the way it wants to be", async () => {
    const real = await apple(() => [200]);
    // As it's kept in a setting, on one line.
    const cards = new Apple(PEM.replaceAll("\n", "\\n"), "KEYID12345", "TEAMID1234", { real: real.url, test: "http://127.0.0.1:1" });
    expect(await cards.send({ token: TOKEN, test: false }, { event: "update", timestamp: 1 })).toEqual({ token: TOKEN, test: false });
    const { headers, body } = real.seen[0];
    expect(headers).toMatchObject({ ":method": "POST", ":path": `/3/device/${TOKEN}`, "apns-push-type": "liveactivity", "apns-topic": `${APP_ID}.push-type.liveactivity`, "apns-priority": "10" });
    expect(body).toEqual({ aps: { event: "update", timestamp: 1 } });
    const [head, claims, signature] = String(headers.authorization).replace("bearer ", "").split(".");
    const read = (x: string) => JSON.parse(Buffer.from(x, "base64url").toString());
    expect([read(head), read(claims)]).toEqual([{ alg: "ES256", kid: "KEYID12345" }, { iss: "TEAMID1234", iat: expect.any(Number) }]);
    expect(verify("sha256", Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))).toBe(true);
    // The same pass is used again, because Apple turns away one that's new every time.
    await cards.send({ token: TOKEN, test: false }, {});
    expect(real.seen[1].headers.authorization).toBe(headers.authorization);
  });
  it("is sent a notification with what the app needs to open the right page", async () => {
    const real = await apple(() => [200]), to = { token: TOKEN, test: false };
    const sender = new Apple(PEM, "K", "T", { real: real.url, test: real.url });
    const push = { title: "Pearl replied to you", body: "No way", url: "https://popcornheads.example/together" };
    expect([await sender.notify(to, push, 60), await sender.notify(to, push, 60)]).toEqual([to, to]);
    const [{ headers, body }, again] = real.seen;
    expect(headers).toMatchObject({ "apns-push-type": "alert", "apns-topic": APP_ID, "apns-priority": "10" });
    expect(Number(headers["apns-expiration"]) - Date.now() / 1000).toBeLessThanOrEqual(60);
    expect(body).toEqual({ aps: { alert: { title: push.title, body: push.body }, sound: "default" }, body: { url: push.url } });
    // Two with the same name would show as one.
    expect(again.headers["apns-collapse-id"]).not.toBe(headers["apns-collapse-id"]);
  });
  it("is tried at the other service when a build came from Xcode", async () => {
    const [real, test] = [await apple(() => [400, "BadDeviceToken"]), await apple(() => [200])];
    const cards = new Apple(PEM, "K", "T", { real: real.url, test: test.url });
    expect(await cards.send({ token: TOKEN, test: false }, {})).toEqual({ token: TOKEN, test: true });
    expect(await cards.send({ token: TOKEN, test: true }, {})).toEqual({ token: TOKEN, test: true });
    expect([real.seen.length, test.seen.length]).toEqual([1, 2]);
  });
  it("works with a key that's only for one of the two, and says so when it's the wrong one", async () => {
    const [other, right, no] = [await apple(() => [403, "BadEnvironmentKeyIdInToken"]), await apple(() => [200]), await apple(() => [400, "BadDeviceToken"])];
    const to = { token: TOKEN, test: false };
    expect(await new Apple(PEM, "K", "T", { real: other.url, test: right.url }).send(to, {})).toEqual({ token: TOKEN, test: true });
    await expect(new Apple(PEM, "K", "T", { real: other.url, test: no.url }).send(to, {})).rejects.toThrow("isn't for Production");
  });
  it("says when a card is gone, and why anything else didn't work", async () => {
    const make = async (a: [number, string]) => {
      const s = await apple(() => a);
      return new Apple(PEM, "K", "T", { real: s.url, test: s.url }).send({ token: TOKEN, test: false }, {});
    };
    expect(await make([410, "Unregistered"])).toBeNull();
    expect(await make([400, "BadDeviceToken"])).toBeNull();
    await expect(make([403, "InvalidProviderToken"])).rejects.toThrow("Apple answered 403 InvalidProviderToken");
  });
  it("is tried again on a new connection, for everything that was on the old one", async () => {
    const s = await apple((n) => (n < 2 ? null : [200]));
    const cards = new Apple(PEM, "K", "T", { real: s.url, test: s.url });
    const to = { token: TOKEN, test: false };
    expect(await Promise.all([cards.send(to, { n: 1 }), cards.send(to, { n: 2 })])).toEqual([to, to]);
    await expect(new Apple(PEM, "K", "T", { real: "http://127.0.0.1:1", test: "http://127.0.0.1:1" }).send(to, {})).rejects.toThrow();
  });
});

describe("the iPhone app", () => {
  it("opens links to the site, but not the demo or the server's own, which Apple hears from the server", async () => {
    const a = await setup();
    const { body } = await a.Ana.call("GET", "/.well-known/apple-app-site-association");
    expect(body).toEqual({ applinks: { details: [{ appIDs: [`TEAM123456.${APP_ID}`], components: [{ "/": "/api/*", exclude: true }, { "/": "/demo", exclude: true }, { "/": "/demo/*", exclude: true }, { "/": "/*" }] }] } });
    expect(JSON.parse(readFileSync("phone/app.json", "utf8")).expo.ios.associatedDomains).toEqual([`applinks:${/WEB_URL = "https:\/\/([^"]+)"/.exec(readFileSync("fly.toml", "utf8"))![1]}`]);
  });
  it("is the one Apple is told to send to", () => {
    expect(JSON.parse(readFileSync("phone/app.json", "utf8")).expo.ios.bundleIdentifier).toBe(APP_ID);
  });
  // The Swift that has to fit these exactly isn't compiled here. On a Mac, phone/check/run.sh reads and draws them with it.
  // When what the server sends is meant to change, change phone/modules/card/ios/Card.swift too, then run this with -u.
  it("is checked against what the server really sends", async () => {
    const a = await night();
    const cards: { name: string; card: Card; at: number }[] = [];
    const keep = (name: string, card: Card) => cards.push({ name, card, at: a.now().getTime() / 1000 });
    await a.go("2026-12-04T00:40:00Z");
    keep("Before", (await a.put(a.Ana)).card);
    await a.go("2026-12-04T01:20:00Z");
    const [ana, cam] = [await a.put(a.Ana), await a.put(a.Cam)];
    keep("Getting ready", ana.card);
    keep("Ready", (await a.tap(ana, ana.card)) as Card);
    keep("Countdown", (await a.tap(cam, a.last(cam))) as Card);
    await a.go("2026-12-04T01:32:51Z");
    keep("Paused", (await a.tap(cam, a.last(cam))) as Card);
    a.db.prepare("UPDATE titles SET name = ?").run("The Slow Cartographers");
    await a.tap(ana, a.last(ana));
    await a.tap(cam, a.last(cam));
    await a.go("2026-12-04T01:40:00Z");
    await a.Ana.post("/api/talk/place", { title: (await a.Ana.state()).now!.id, episode: 5, going: false });
    await settle();
    keep("Ad break", a.last(ana));
    a.db.prepare("UPDATE titles SET name = ?").run("Harbor Nine");
    for (const [n, name] of ["Eli", "Fay", "Gus", "Hal"].entries()) await a.joinAs(a.code, { name, box: n + 4 });
    await a.device().post((await a.Ana.state()).night!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: null });
    await a.Dee.post(`/api/nights/${(await a.Dee.state()).night!.id}/rsvp`, { can: false });
    await a.Ana.post("/api/together/pause");
    await settle();
    keep("Eight and a guest", a.last(ana));
    await expect(`${JSON.stringify(cards, null, 2)}\n`).toMatchFileSnapshot("../../phone/check/cards.json");
  });
});
