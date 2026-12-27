import { describe, expect, it } from "vitest";
import { MOST_THROWN, type Thrown, type Volley, readThrown, tapped } from "../../shared/thrown.ts";
import { plainOutfit } from "../../shared/outfit.ts";
import { MOST_WAITING } from "../../shared/toss.ts";
import { setup } from "./helpers.ts";

const piece = (to: string | null, more: Partial<Record<keyof Thrown, unknown>> = {}) => ({ to, from: null, popped: true, flavor: "butter", piece: 1, hit: null, blocked: false, ...more });
const pieces = (to: string, n: number) => ({ thrown: Array.from({ length: n }, (_, i) => piece(to, { piece: i })) });
type Phone = Awaited<ReturnType<typeof setup>>["Ana"];
const hit = (d: Phone, to: string, n: number) => d.post("/api/popcorn/throw", pieces(to, n));

const from = (hits: { from: string; pieces: number }[]) => hits.map((h) => [h.from, h.pieces]);

describe("popcorn thrown at someone", () => {
  it("waits for them, shows them who threw it, and is gone once they've seen it", async () => {
    const a = await setup();
    await hit(a.Ana, a.ids.Ben, 3);
    await hit(a.Cam, a.ids.Ben, 1);
    const { hits } = await a.Ben.state();
    expect(from(hits)).toEqual([[a.ids.Ana, 3], [a.ids.Cam, 1]]);
    // Something thrown while the first was landing still comes.
    await hit(a.Dee, a.ids.Ben, 2);
    const s = await a.Ben.post("/api/hits/seen", { ids: hits.map((h) => h.id) });
    expect(from(s.hits)).toEqual([[a.ids.Dee, 2]]);
    // Saying so again, as another device of theirs would, changes nothing.
    expect(from((await a.Ben.post("/api/hits/seen", { ids: hits.map((h) => h.id) })).hits)).toEqual([[a.ids.Dee, 2]]);
  });
  it("tells nobody else, and sends no message", async () => {
    const a = await setup();
    await hit(a.Ana, a.ids.Ben, 3);
    for (const x of [await a.Ana.state(), await a.Cam.state(), await a.Dee.state()]) expect(x.hits).toEqual([]);
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM notices").get()).toEqual({ n: 0 });
    const { hits } = await a.Ben.state();
    await a.Cam.post("/api/hits/seen", { ids: hits.map((h) => h.id) });
    expect((await a.Ben.state()).hits).toEqual(hits);
  });
  it("stops at a handful, however many people throw", async () => {
    const a = await setup();
    await hit(a.Ana, a.ids.Ben, MOST_WAITING - 2);
    await hit(a.Cam, a.ids.Ben, 5);
    await hit(a.Dee, a.ids.Ben, 5);
    expect(from((await a.Ben.state()).hits)).toEqual([[a.ids.Ana, MOST_WAITING - 2], [a.ids.Cam, 2]]);
  });
  it("is refused at yourself, at someone in another group, and in amounts that make no sense", async () => {
    const a = await setup();
    expect(await a.Ana.no("/api/popcorn/throw", pieces(a.ids.Ana, 1))).toContain("someone else");
    for (const thrown of [[], pieces(a.ids.Ben, MOST_THROWN + 1).thrown, "3", null, [null], [{ to: a.ids.Ben }]]) expect(await a.Ana.no("/api/popcorn/throw", { thrown })).toContain("between 1 and");
    await a.Ana.post("/api/hits/seen", { ids: "all" });
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    expect((await x.call("POST", "/api/popcorn/throw", pieces(a.ids.Ben, 1))).status).toBe(404);
    expect((await a.device().call("POST", "/api/popcorn/throw", pieces(a.ids.Ben, 1))).status).toBe(401);
    // With one that's fine beside one that isn't, neither is thrown.
    expect((await a.Ana.call("POST", "/api/popcorn/throw", { thrown: [piece(a.ids.Ben), piece("nobody")] })).status).toBe(404);
    expect((await a.Ben.state()).hits).toEqual([]);
  });
  it("goes when whoever threw it leaves the group", async () => {
    const a = await setup();
    await hit(a.Dee, a.ids.Ben, 3);
    await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect((await a.Ben.state()).hits).toEqual([]);
  });
});

describe("popcorn thrown while others have the app open", () => {
  /** Opens the connection a phone on Now has. `sent` is what has come since the last time. */
  const open = async (d: Phone) => {
    const res = await d.raw("GET", "/api/popcorn/live");
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    const reader = res.body!.getReader();
    let text = "";
    void (async () => {
      for (let r = await reader.read(); !r.done; r = await reader.read()) text += new TextDecoder().decode(r.value);
    })();
    const sent = async (): Promise<(Volley | null)[]> => {
      await new Promise((done) => setTimeout(done, 5));
      const all = text.split("\n\n").filter((x) => x.startsWith("data: ")).map((x) => JSON.parse(x.slice(6)) as Volley | null);
      text = "";
      return all;
    };
    return { sent, close: () => reader.cancel() };
  };

  it("reaches them right away, and still waits for whoever it hit until they've seen it land", async () => {
    const a = await setup();
    const [ana, ben, cam] = [await open(a.Ana), await open(a.Ben), await open(a.Cam)];
    // Only that it's connected: nobody is told who else is here.
    for (const x of [ana, ben, cam]) expect(await x.sent()).toEqual([null]);
    const how = { row: "front", x: 20, y: 90, vx: 1500, vy: -40 };
    const thrown = [piece(a.ids.Ben, { from: a.ids.Dee, flavor: "caramel", popped: false, hit: how }), piece(a.ids.Dee, { piece: 2 }), piece(null, { piece: 3 })];
    expect(await a.Ana.post("/api/popcorn/throw", { thrown })).toEqual({ ok: true });
    // Whoever threw it has seen it.
    expect(await ana.sent()).toEqual([]);
    const [{ id }] = (await a.Ben.state()).hits;
    expect(await ben.sent()).toEqual([{ by: a.ids.Ana, thrown, saved: id }]);
    expect(await cam.sent()).toEqual([{ by: a.ids.Ana, thrown, saved: null }]);
    await a.Ben.post("/api/hits/seen", { ids: [id] });
    expect((await a.Ben.state()).hits).toEqual([]);
    expect(from((await a.Dee.state()).hits)).toEqual([[a.ids.Ana, 1]]);
    await ben.close();
    await hit(a.Cam, a.ids.Ben, 1);
    expect(await ana.sent()).toHaveLength(1);
    await Promise.all([ana.close(), cam.close()]);
  });
  it("is still seen when so much is waiting for someone that no more is saved", async () => {
    const a = await setup();
    await hit(a.Ana, a.ids.Ben, MOST_WAITING);
    const cam = await open(a.Cam), ben = await open(a.Ben);
    await cam.sent(), await ben.sent();
    await hit(a.Ana, a.ids.Ben, 2);
    for (const x of [cam, ben]) expect(await x.sent()).toMatchObject([{ thrown: [{}, {}], saved: null }]);
    expect(from((await a.Ben.state()).hits)).toEqual([[a.ids.Ana, MOST_WAITING]]);
    await Promise.all([cam.close(), ben.close()]);
  });
  it("isn't a hit when it was kept off them, and everyone sees that it was", async () => {
    const a = await setup();
    const [ben, cam] = [await open(a.Ben), await open(a.Cam)];
    await ben.sent(), await cam.sent();
    const how = { row: "front", x: 20, y: 90, vx: 1500, vy: -40 };
    const thrown = [piece(a.ids.Ben, { hit: how, blocked: true }), piece(a.ids.Ben, { piece: 2, hit: how })];
    await a.Ana.post("/api/popcorn/throw", { thrown: thrown.slice(0, 1) });
    expect((await a.Ben.state()).hits).toEqual([]);
    for (const x of [ben, cam]) expect(await x.sent()).toEqual([{ by: a.ids.Ana, thrown: thrown.slice(0, 1), saved: null }]);
    await a.Ana.post("/api/popcorn/throw", { thrown });
    expect(from((await a.Ben.state()).hits)).toEqual([[a.ids.Ana, 1]]);
    expect(await a.Ana.no("/api/popcorn/throw", { thrown: [piece(a.ids.Ana, { hit: how, blocked: true })] })).toContain("someone else");
    await Promise.all([ben.close(), cam.close()]);
  });
  it("stops at a sword or an umbrella from the moment it goes up, which only those can do", async () => {
    const a = await setup();
    const [ana, ben] = [await open(a.Ana), await open(a.Ben)];
    await ana.sent(), await ben.sent();
    const hold = (hand: "sword" | "coconut" | "torch") => a.Ben.post("/api/me", { outfit: { ...plainOutfit(1), hand } });
    for (const hand of ["sword", "coconut"] as const) {
      await hold(hand);
      expect(await a.Ben.post("/api/popcorn/block")).toEqual({ ok: true });
      expect(await ana.sent()).toEqual([{ by: a.ids.Ben, thrown: [], up: true, saved: null }]);
      expect(await ben.sent()).toEqual([]);
    }
    await hold("torch");
    expect(await a.Ben.no("/api/popcorn/block")).toBe("Only a sword or an umbrella keeps popcorn off you.");
    expect(await ana.sent()).toEqual([]);
    expect((await a.device().call("POST", "/api/popcorn/block", {})).status).toBe(401);
    await Promise.all([ana.close(), ben.close()]);
  });
  it("stays in the group, and goes to nobody who isn't signed in", async () => {
    const a = await setup();
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    const xan = await open(x);
    await xan.sent();
    await hit(a.Ana, a.ids.Ben, 1);
    expect(await xan.sent()).toEqual([]);
    await xan.close();
    expect((await a.device().raw("GET", "/api/popcorn/live")).status).toBe(401);
  });
  it("is only what a throw is made of, with nothing out of reach", () => {
    const good = { ...piece("ben"), hit: { row: "front", x: 20.4, y: 90, vx: 1500, vy: 0 } };
    expect(readThrown({ ...good, words: "hello", hit: { ...good.hit, words: "hello" } })).toEqual({ ...good, hit: { ...good.hit, x: 20 } });
    expect(readThrown({ ...good, hit: { ...good.hit, x: 1e9, vy: -1e9 } })!.hit).toMatchObject({ x: 400, vy: -6000 });
    expect(readThrown(tapped({ id: "ana", flavor: "butter" }, null, false, 4))).toEqual({ to: null, from: "ana", popped: false, flavor: "butter", piece: 4, hit: null, blocked: false });
    // An app that was opened before anything could be blocked doesn't say.
    expect(readThrown({ ...good, blocked: undefined })).toMatchObject({ blocked: false });
    expect(readThrown({ ...good, blocked: true })).toMatchObject({ blocked: true });
    for (const bad of [null, 3, [], { ...good, to: 3 }, { ...good, from: undefined }, { ...good, popped: 1 }, { ...good, flavor: "soap" }, { ...good, piece: 1.5 }, { ...good, hit: undefined }, { ...good, to: null }, { ...good, hit: { ...good.hit, vx: NaN } }, { ...good, hit: { ...good.hit, row: 3 } }, { ...good, blocked: 1 }, { ...piece("ben"), blocked: true }]) expect(readThrown(bad)).toBeNull();
  });
  it("can't come from someone who isn't here, and is held back when there's far too much of it", async () => {
    const a = await setup();
    const cam = await open(a.Cam);
    await cam.sent();
    await a.Ana.post("/api/popcorn/throw", { thrown: [piece(a.ids.Ben, { from: "nobody" })] });
    expect(await cam.sent()).toMatchObject([{ thrown: [{ from: null }] }]);
    await cam.close();
    let last = 200;
    for (let i = 0; i < 400 && last === 200; i++) last = (await a.Ana.call("POST", "/api/popcorn/throw", { thrown: [piece(null)] })).status;
    expect(last).toBe(429);
  });
});
