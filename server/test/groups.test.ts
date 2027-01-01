import { afterEach, describe, expect, it, vi } from "vitest";
import { WEB, setup } from "./helpers.ts";

const BEN = "ben@example.com";
const sub = { endpoint: "https://push.example/ben", keys: { p256dh: "k", auth: "a" } };
type App = Awaited<ReturnType<typeof setup>>;
type Device = ReturnType<App["device"]>;

const start = async (a: App, d: Device, b: object = {}) =>
  d.post("/api/groups", { setup: "letmein", email: BEN, emailCode: await a.codeFor(d, BEN, { setup: "letmein" }), name: "Ben", tz: "Europe/London", ...b });
const others = async (d: Device) => ((await d.call("GET", "/api/groups")).body as { id: string; group: string }[]).map((g) => g.group);
const here = async (d: Device) => {
  const s = await d.state();
  return [s.group.name, s.me.id];
};

/** Ben's own device, in the group with everyone and in one he has started since, which is the one that's open. */
async function both() {
  const a = await setup();
  await start(a, a.Ben, { group: "Test" });
  return { ...a, test: (await a.Ben.state()).me.id };
}

afterEach(() => void vi.useRealTimers());

describe("being in more than one group", () => {
  it("keeps you signed in to the one you had, and switches between them", async () => {
    const a = await both();
    expect(await here(a.Ben)).toEqual(["Test", a.test]);
    expect((await a.Ben.call("GET", "/api/groups")).body).toEqual([{ id: a.ids.Ben, name: "Ben", box: 1, outfit: expect.any(Object), group: "Popcornheads" }]);
    await a.Ben.post("/api/switch", { person: a.ids.Ben });
    expect(await here(a.Ben)).toEqual(["Popcornheads", a.ids.Ben]);
    expect(await others(a.Ben)).toEqual(["Test"]);
    // Only what this device is signed in to.
    expect(await a.Ben.no("/api/switch", { person: a.ids.Ana })).toContain("isn't signed in to that group");
    expect(await a.Ana.no("/api/switch", { person: a.test })).toContain("isn't signed in to that group");
    expect(await others(a.Ana)).toEqual([]);
    expect(await here(a.Ben)).toEqual(["Popcornheads", a.ids.Ben]);
  });
  it("is called what whoever starts it says", async () => {
    const a = await setup();
    const x = a.device();
    await start(a, x, { group: "  Movie night " });
    expect((await x.state()).group.name).toBe("Movie night");
    await start(a, x, { group: " " });
    expect((await x.state()).group.name).toBe("Popcornheads");
    // The last is the one Ben was in already, on another device.
    expect(await others(x)).toEqual(["Movie night", "Popcornheads"]);
  });
  it("signs a new device in to all of them with one code, and doesn't repeat one it had", async () => {
    const a = await both();
    const x = a.device();
    const sign = async (person: string) => x.post("/api/sign-in", { email: BEN, emailCode: await a.codeFor(x, BEN), person });
    await sign(a.ids.Ben);
    expect([await here(x), await others(x)]).toEqual([["Popcornheads", a.ids.Ben], ["Test"]]);
    const devices = () => (a.db.prepare("SELECT COUNT(*) AS n FROM devices").get() as { n: number }).n;
    const before = devices();
    await sign(a.test);
    expect([await here(x), await others(x)]).toEqual([["Test", a.test], ["Popcornheads"]]);
    expect(devices()).toBe(before);
  });
  it("says which others your email is in, and takes a code to get into one", async () => {
    const a = await setup();
    const phone = a.device();
    await start(a, phone, { group: "Test" });
    const test = (await phone.state()).me.id;
    // Neither device has signed in to what the other has.
    const away = { name: "Ben", box: expect.any(Number), outfit: expect.any(Object), email: BEN };
    expect((await a.Ben.call("GET", "/api/groups")).body).toEqual([{ ...away, id: test, group: "Test" }]);
    expect((await phone.call("GET", "/api/groups")).body).toEqual([{ ...away, id: a.ids.Ben, group: "Popcornheads" }]);
    expect(await others(a.Ana)).toEqual([]);
    expect(await a.Ben.no("/api/switch", { person: test })).toBe("This device isn't signed in to that group. Sign in to it first.");
    expect(await here(a.Ben)).toEqual(["Popcornheads", a.ids.Ben]);
    await a.Ben.post("/api/sign-in", { email: BEN, emailCode: await a.codeFor(a.Ben, BEN), person: test });
    expect(await here(a.Ben)).toEqual(["Test", test]);
    // Signed in to both now, so there's nothing left to send a code for.
    expect((await a.Ben.call("GET", "/api/groups")).body).toEqual([{ id: a.ids.Ben, name: "Ben", box: 1, outfit: expect.any(Object), group: "Popcornheads" }]);
  });
  it("doesn't take people with no email for the same person", async () => {
    const a = await both();
    a.db.exec("UPDATE people SET email = ''");
    expect(await others(a.Ana)).toEqual([]);
    expect(await others(a.Ben)).toEqual(["Popcornheads"]);
  });
  it("signs out of all of them at once", async () => {
    const a = await both();
    await a.Ben.post("/api/sign-out");
    expect((await a.Ben.call("GET", "/api/state")).status).toBe(401);
    expect(a.db.prepare("SELECT * FROM devices WHERE person_id IN (?, ?)").all(a.ids.Ben, a.test)).toEqual([]);
  });
  it("opens the other when you're removed from the one that's open", async () => {
    const a = await both();
    await a.Ben.post("/api/switch", { person: a.ids.Ben });
    await a.Ana.post(`/api/people/${a.ids.Ben}/remove`);
    expect([await here(a.Ben), await others(a.Ben)]).toEqual([["Test", a.test], []]);
  });
  it("ends a connection to a group you've been removed from, even when you're in another", async () => {
    const a = await both();
    await a.Ben.post("/api/switch", { person: a.ids.Ben });
    // It's looked at every 20 seconds.
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const reader = (await a.Ben.raw("GET", "/api/together/live")).body!.getReader();
    await reader.read();
    await a.Ana.post(`/api/people/${a.ids.Ben}/remove`);
    let ended = false;
    void (async () => {
      while (!(await reader.read()).done);
      ended = true;
    })();
    await vi.advanceTimersByTimeAsync(41_000);
    expect(ended).toBe(true);
  });
  it("sends notifications to a device from the group that asked for them last, and an email says who it's for", async () => {
    const a = await both();
    await a.Ben.post("/api/switch", { person: a.ids.Ben });
    await a.Ben.post("/api/push/on", sub);
    await a.Ben.post("/api/me", { emails: true });
    const add = (name: string) => a.Ana.post("/api/titles", { kind: "show", name, season: 1, episodes: 8, to: "now" });
    await add("Low Tide");
    await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    await a.deliver();
    expect(a.push.sent.map((x) => x.to)).toEqual([sub.endpoint]);
    // What the app does when another group is opened.
    await a.Ben.post("/api/switch", { person: a.test });
    await a.Ben.post("/api/push/on", sub);
    a.mailer.sent = [];
    await a.Ana.post(`/api/nights/${(await a.Ana.state()).nights[0].id}/set`);
    await a.deliver();
    expect(a.push.sent).toHaveLength(1);
    expect(a.mailer.sent.map((m) => m.to)).toEqual([BEN]);
    const link = new URL(/https:\S+\/in\/\S+/.exec(a.mailer.sent[0].text)![0]);
    expect([link.origin, link.searchParams.get("as"), link.searchParams.get("to")]).toEqual([WEB, a.ids.Ben, "/"]);
  });
  it("stops a device's notifications when it's signed out, whichever group they were for", async () => {
    const a = await both();
    await a.Ben.post("/api/switch", { person: a.ids.Ben });
    await a.Ben.post("/api/push/on", sub);
    await a.Ben.post("/api/push/on", { iphone: "ab".repeat(32) });
    await a.Ben.post("/api/switch", { person: a.test });
    await a.Ben.call("POST", "/api/sign-out", { endpoint: sub.endpoint });
    expect(a.db.prepare("SELECT endpoint FROM push_devices").all()).toEqual([]);
    expect(a.db.prepare("SELECT token FROM iphones").all()).toHaveLength(1);
  });
  it("has nothing to switch to for a guest, and signing in leaves the guest behind", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    await a.agree();
    const x = a.device();
    await x.post((await a.Ana.state()).night!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: null });
    expect((await x.call("GET", "/api/groups")).status).toBe(403);
    expect((await x.call("POST", "/api/switch", { person: a.ids.Ana })).status).toBe(403);
    await x.post("/api/sign-in", { email: BEN, emailCode: await a.codeFor(x, BEN) });
    expect([await here(x), await others(x)]).toEqual([["Popcornheads", a.ids.Ben], []]);
  });
});

describe("deleting a group", () => {
  it("is only for the last one in it, and leaves nothing of it behind", async () => {
    const a = await both();
    await a.Ben.post("/api/switch", { person: a.ids.Ben });
    // Something in as many places as a group has.
    const show = (name: string, more: object = {}) => ({ kind: "show", name, season: 1, episodes: 8, ...more });
    await a.Ana.post("/api/titles", show("Moss"));
    await a.Ben.post("/api/titles", show("Low Tide", { to: "now", watched: 7 }));
    const { night, now } = await a.agree("2026-12-01", "20:00");
    await a.device().post(night!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: null });
    a.go("2026-12-02T01:30:00Z");
    for (const p of a.everyone) await p.post("/api/together/ready", { ready: true, episode: 8, position: 0 });
    a.go("2026-12-02T01:40:00Z");
    await a.Ben.post("/api/talk/say", { title: now!.id, episode: 8, words: "No way" });
    await a.Ana.post("/api/round").catch(() => {});
    await a.Ben.post("/api/round/vote", { title: (await a.Ben.state()).round!.options[0].id, vote: "want" });
    await a.Ben.post("/api/push/on", sub);
    await a.Ben.post("/api/push/on", { iphone: "ab".repeat(32) });
    expect(await a.Ben.no("/api/group/delete")).toBe("Other people are still in this group. Remove everyone else first, then delete it.");
    for (const p of ["Ana", "Cam", "Dee"]) await a.Ben.post(`/api/people/${a.ids[p]}/remove`);
    const live = (await a.Ben.raw("GET", "/api/together/live")).body!.getReader();
    await live.read();
    await a.Ben.post("/api/group/delete");
    await live.cancel();
    // The other one opens by itself, with everything it had.
    expect([await here(a.Ben), await others(a.Ben)]).toEqual([["Test", a.test], []]);
    const tables = (a.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name);
    const left = Object.fromEntries(tables.map((t) => [t, (a.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n]).filter(([, n]) => n));
    expect(left).toEqual({ groups: 1, people: 1, devices: 1 });
    expect((await a.device().call("GET", `/api/join/${a.code}`)).status).toBe(404);
  });
  it("takes every table with it, a new one too", async () => {
    const { db } = await setup();
    // An email's code and a picture's colors aren't any one group's.
    const shared = ["groups", "codes", "pictures"];
    const names = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name);
    const goes = new Set(["groups"]);
    const goesWith = (t: string) => (db.prepare(`PRAGMA foreign_key_list(${t})`).all() as { table: string; on_delete: string }[]).some((k) => k.on_delete === "CASCADE" && goes.has(k.table));
    for (let before = 0; before !== goes.size; ) {
      before = goes.size;
      for (const t of names) if (goesWith(t)) goes.add(t);
    }
    expect(names.filter((t) => !goes.has(t) && !shared.includes(t))).toEqual([]);
  });
  it("signs you out when it was the only one you were in", async () => {
    const a = await setup();
    const x = a.device();
    await start(a, x);
    await x.post("/api/group/delete");
    expect((await x.call("GET", "/api/state")).status).toBe(401);
    expect((await a.Ana.state()).people).toHaveLength(4);
  });
});
