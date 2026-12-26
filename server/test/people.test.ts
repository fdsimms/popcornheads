import { describe, expect, it } from "vitest";
import { dayIn, instantOf } from "../src/time.ts";
import type { State } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

const token = (url: string) => new URL(url).pathname.split("/").pop();

describe("joining", () => {
  it("needs the setup code to start a group", async () => {
    const a = await setup();
    const x = a.device();
    expect(await x.no("/api/groups", { code: "wrong" })).toBe("That setup code isn't right.");
  });
  it("starts a group with only you in it, and everyone else adds themselves", async () => {
    const a = await setup();
    const x = a.device();
    await x.post("/api/groups", { code: "letmein", name: "Xan", box: 3, tz: "Europe/London" });
    const s = await x.state();
    expect(s.people).toEqual([{ id: s.me.id, name: "Xan", household: 0, box: 3 }]);
    expect(s.group).toMatchObject({ name: "Popcornheads", services: [] });
    const code = token(s.group.inviteUrl);
    const y = a.device();
    await y.post(`/api/join/${code}`, { name: " Yaz ", with: s.me.id, box: 0 });
    const z = a.device();
    await z.post(`/api/join/${code}`, { name: "Zed", with: null, box: 1 });
    const after = await x.state();
    expect(after.people.map((p) => [p.name, p.household, p.box])).toEqual([["Xan", 0, 3], ["Yaz", 0, 0], ["Zed", 1, 1]]);
    const told = (id: string) => (a.db.prepare("SELECT body FROM notices WHERE person_id = ? ORDER BY rowid").all(id) as { body: string }[]).map((n) => n.body);
    expect(told(s.me.id)).toEqual(["Yaz joined. If you don't know who that is, you can remove them in Settings.", "Zed joined. If you don't know who that is, you can remove them in Settings."]);
    expect(told(after.people[2].id)).toEqual([]);
  });
  it("gives each person a name and a box of their own", async () => {
    const a = await setup();
    const x = a.device();
    const join = (b: object) => x.no(`/api/join/${a.code}`, { name: "Eve", with: null, box: 4, ...b });
    expect(await join({ name: "ben" })).toBe("Ben is already in the group. If that's you, tap \"I've already joined\". If not, add a last initial so people can tell you apart.");
    expect(await join({ box: 1 })).toContain("has that box");
    expect(await join({ box: 8 })).toBe("Pick a box.");
    // Who they watch with is never guessed, and has to be someone who's here.
    expect(await join({ with: undefined })).toBe("Say who you watch with.");
    expect(await join({ with: "somebody" })).toBe("Say who you watch with.");
    expect((await a.Ana.state()).people).toHaveLength(4);
    for (let i = 4; i < 8; i++) await a.device().post(`/api/join/${a.code}`, { name: `P${i}`, with: a.ids.Ana, box: i });
    expect(await join({ box: 0 })).toBe("This group is full. 8 people is the most.");
  });
  it("lets another device in with a link that works once", async () => {
    const a = await setup();
    const { url } = (await a.Ana.call("POST", "/api/link", { person: a.ids.Ben })).body;
    const x = a.device();
    await x.post("/api/in", { token: token(url) });
    expect((await x.state()).me.id).toBe(a.ids.Ben);
    expect(await a.device().no("/api/in", { token: token(url) })).toContain("expired or was already used");
  });
  it("lets you change your name, your box and who you watch with", async () => {
    const a = await setup();
    await a.Cam.post("/api/services", { services: ["Netflix"] });
    const homes = (s: State) => s.people.map((p) => p.household);
    // Only Cam goes. Dee stays, with what the two of them had.
    let s = await a.Cam.post("/api/me", { name: "Cameron", box: 6, with: null });
    expect(s.people[2]).toMatchObject({ name: "Cameron", box: 6 });
    expect([homes(s), s.group.services[1], s.group.services[2] ?? null]).toEqual([[0, 0, 2, 1], ["Netflix"], null]);
    // By themselves already, so nothing about it changes.
    await a.Cam.post("/api/services", { services: ["Hulu"] });
    s = await a.Cam.post("/api/me", { with: null });
    expect([homes(s), s.group.services[2]]).toEqual([[0, 0, 2, 1], ["Hulu"]]);
    // What they said goes with them to people who haven't, and never replaces what others said.
    s = await a.Cam.post("/api/me", { with: a.ids.Ben });
    expect([homes(s), s.group.services]).toEqual([[0, 0, 0, 1], [["Hulu"], ["Netflix"], null]]);
    s = await a.Dee.post("/api/me", { with: a.ids.Ana });
    expect([homes(s), s.group.services]).toEqual([[0, 0, 0, 0], [["Hulu"], null, null]]);
    expect(await a.Dee.no("/api/me", { with: a.ids.Dee })).toBe("Say who you watch with.");
    expect(await a.Cam.no("/api/me", { box: 0 })).toContain("has that box");
    expect(await a.Cam.no("/api/me", { name: "ana" })).toContain("has that name");
  });
  it("emails a link to someone who's locked out, but never says what their address is", async () => {
    const a = await setup();
    await a.Ben.post("/api/me", { email: "ben@example.com" });
    const x = a.device();
    const v = await x.call("GET", `/api/join/${a.code}`);
    expect(JSON.stringify(v.body)).not.toContain("ben@example.com");
    expect(await x.no(`/api/join/${a.code}/email`, { person: a.ids.Ana })).toContain("There's no email address");
    await x.post(`/api/join/${a.code}/email`, { person: a.ids.Ben });
    const mail = a.mailer.sent.at(-1)!;
    expect(mail.to).toBe("ben@example.com");
    await x.post("/api/in", { token: /\/in\/(\S+)/.exec(mail.text)![1] });
    expect((await x.state()).me.email).toBe("ben@example.com");
  });
  it("stops an old invite link when a new one is made", async () => {
    const a = await setup();
    const s = await a.Ana.post("/api/group/invite");
    expect((await a.device().call("GET", `/api/join/${a.code}`)).status).toBe(404);
    expect((await a.device().call("GET", `/api/join/${token(s.group.inviteUrl)}`)).status).toBe(200);
  });
  it("stops guessing after a while", async () => {
    const a = await setup();
    const x = a.device();
    let status = 0;
    for (let i = 0; i < 25; i++) status = (await x.call("POST", "/api/in", { token: `guess${i}` })).status;
    expect(status).toBe(429);
  });
  it("refuses a change sent from another site", async () => {
    const a = await setup();
    expect((await a.Ana.raw("POST", "/api/finish", {}, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await a.Ana.raw("POST", "/api/finish", {}, { "Content-Type": "text/plain" })).status).toBe(403);
    expect((await a.Ana.raw("POST", "/api/group/invite", {}, { Origin: WEB })).status).toBe(200);
  });
  it("forgets a device that signs out", async () => {
    const a = await setup();
    await a.Dee.call("POST", "/api/sign-out", {});
    expect((await a.Dee.call("GET", "/api/state")).status).toBe(401);
    expect((await a.Cam.call("GET", "/api/state")).status).toBe(200);
  });
});

describe("removing someone", () => {
  const add = (name: string) => ({ kind: "show", name, season: 1, episodes: 8 });
  it("signs them out everywhere, tells everyone else, and leaves what they added", async () => {
    const a = await setup();
    await a.Dee.post("/api/titles", add("Moss"));
    const s = await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect(s.people.map((p) => p.name)).toEqual(["Ana", "Ben", "Cam"]);
    expect(s.shelf[0]).toMatchObject({ name: "Moss", addedBy: null, fromApp: false });
    expect((await a.Dee.call("GET", "/api/state")).status).toBe(401);
    expect(a.told("Ben")).toEqual(["Dee isn't in the group anymore"]);
    expect(a.told("Ana")).toEqual([]);
    expect(await a.Ana.no(`/api/people/${a.ids.Dee}/remove`)).toContain("isn't in the group");
    expect(await a.Ana.no(`/api/people/${a.ids.Ana}/remove`)).toContain("can't remove yourself");
    // Their box is free. Once Cam has gone too, nobody new is taken to have what those two did.
    await a.Cam.post("/api/services", { services: ["Netflix"] });
    await a.Ana.post(`/api/people/${a.ids.Cam}/remove`);
    await a.device().post(`/api/join/${a.code}`, { name: "Eve", with: null, box: 3 });
    const after = await a.Ana.state();
    expect(after.people.map((p) => [p.name, p.household])).toEqual([["Ana", 0], ["Ben", 0], ["Eve", 1]]);
    expect(after.group.services).toEqual([null, null]);
  });
  it("ends a vote that was only waiting for them, and gives their turn to whoever is next", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", add("Moss"));
    const { id, options } = (await a.Ana.post("/api/round")).round!;
    for (const p of [a.Ben, a.Cam, a.Dee]) await p.post("/api/round/vote", { title: options[0].id, vote: "want" });
    expect((await a.Ben.state()).round).toMatchObject({ state: "voting", pickerId: a.ids.Ana });
    const { round } = await a.Ben.post(`/api/people/${a.ids.Ana}/remove`);
    // Cam comes after Ana, since turns go from one household to the next.
    expect(round).toMatchObject({ id, state: "picking", pickerId: a.ids.Cam, remaining: 1 });
    expect(a.told("Cam")).toContain("It's your turn to pick");
  });
  it("puts back a pick of theirs that hasn't started", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...add("Low Tide"), to: "now" });
    await a.Ana.post("/api/titles", add("Moss"));
    const { options } = (await a.Ana.post("/api/round")).round!;
    for (const p of a.everyone) await p.post("/api/round/vote", { title: options[0].id, vote: "want" });
    await a.Ana.post("/api/round/pick", { title: options[0].id });
    const s = await a.Ben.post(`/api/people/${a.ids.Ana}/remove`);
    expect(s.round).toMatchObject({ state: "picking", pickerId: a.ids.Cam, picked: null });
    expect(s.shelf.map((t) => t.name)).toEqual(["Moss"]);
    expect((await a.Cam.post("/api/round/pick", { title: options[0].id })).round!.picked!.name).toBe("Moss");
  });
  it("sets a night that was only waiting for them", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { ...add("Low Tide"), to: "now" });
    const { nights } = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    for (const p of [a.Ben, a.Cam]) await p.post("/api/nights/answers", { answers: { [nights[0].id]: true } });
    expect((await a.Ana.state()).night).toBeNull();
    expect((await a.Ana.post(`/api/people/${a.ids.Dee}/remove`)).night).toMatchObject({ on: "2026-12-05" });
  });
});

describe("messages", () => {
  const sub = (n: string) => ({ endpoint: `https://push.example/${n}`, keys: { p256dh: "k", auth: "a" } });
  async function called() {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, whereOn: "Hulu", to: "now" });
    await a.Ben.post("/api/me", { email: "ben@example.com" });
    await a.Cam.post("/api/push/on", sub("cam"));
    return a;
  }
  it("go to a phone that has notifications on, otherwise to email, each only once", async () => {
    const a = await called();
    const s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    await a.deliver();
    await a.deliver();
    expect(a.push.sent).toEqual([{ to: "https://push.example/cam", push: { title: "When do we start Low Tide?", body: "When can you start Low Tide, season 1? Say which nights work.", url: `${WEB}/nights` } }]);
    expect(a.mailer.sent.map((m) => [m.to, m.subject])).toEqual([["ben@example.com", "When do we start Low Tide?"]]);
    // The night that's set comes with a calendar event, and the button signs them in.
    await a.Ana.post(`/api/nights/${s.nights[0].id}/set`);
    await a.deliver();
    const mail = a.mailer.sent.at(-1)!;
    expect(mail.subject).toBe("Sat, Dec 5 at 8:00 PM");
    expect(mail.ics).toContain("DTSTART:20261206T010000Z");
    const x = a.device();
    await x.post("/api/in", { token: /\/in\/([^?\s]+)/.exec(mail.text)![1] });
    expect((await x.state()).me.id).toBe(a.ids.Ben);
  });
  it("fall back to email when the phone is gone, and drop it", async () => {
    const a = await called();
    await a.Cam.post("/api/me", { email: "cam@example.com" });
    a.push.gone.add("https://push.example/cam");
    await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    await a.deliver();
    expect(a.mailer.sent.map((m) => m.to).sort()).toEqual(["ben@example.com", "cam@example.com"]);
    expect((await a.Cam.state()).me.pushOn).toBe(false);
  });
  it("remind everyone on the day, except whoever can't make it", async () => {
    const a = await called();
    await a.Ana.post("/api/progress", { watched: 4 });
    const s = await a.agree();
    await a.Dee.post(`/api/nights/${s.night!.id}/rsvp`, { can: false });
    const before = a.told("Cam").length;
    a.go("2026-12-03T14:00:00Z"); // 9 AM
    a.remind();
    expect(a.told("Cam")).toHaveLength(before);
    a.go("2026-12-03T15:05:00Z");
    a.remind();
    a.remind();
    expect(a.told("Cam").slice(before)).toEqual(["Tonight at 8:30 PM"]);
    expect(a.told("Dee")).not.toContain("Tonight at 8:30 PM");
  });
  it("ask about the next night once, when two days have gone by and nobody has", async () => {
    const a = await called();
    const asked = () => a.told("Cam").filter((x) => x === "When's the next night?").length;
    await a.agree();
    a.go("2026-12-04T16:00:00Z");
    await a.Ana.post("/api/progress", { watched: 2 });
    a.remind();
    expect(asked()).toBe(0);
    // Somebody is asking already.
    a.go("2026-12-05T16:00:00Z");
    const { nights } = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-09", at: "20:00" }] });
    a.remind();
    expect(asked()).toBe(1); // Ana's own, sent as she asked
    await a.Ana.post(`/api/nights/${nights[0].id}/remove`);
    a.remind();
    a.go("2026-12-07T16:00:00Z");
    a.remind();
    expect(asked()).toBe(2);
  });
});

describe("the calendar", () => {
  it("has the nights that are set, at the right instant", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Salt, and Water", season: 2, episodes: 8, to: "now" });
    await a.Ana.post("/api/progress", { watched: 2 });
    const s = await a.agree();
    const res = await a.app.request(new URL(s.group.calendarUrl).pathname);
    const text = await res.text();
    expect(res.headers.get("content-type")).toContain("text/calendar");
    expect(text).toContain("DTSTART:20261204T013000Z\r\n");
    expect(text).toContain("SUMMARY:Salt\\, and Water\\, season 2\r\n");
    expect(text).toContain("DESCRIPTION:Episodes 3 and 4");
    expect(text.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
    expect((await a.app.request("/calendar/nope.ics")).status).toBe(404);
  });
  it("gets the hour right on both sides of a clock change", () => {
    expect(instantOf("2027-03-13", "20:30", "America/New_York").toISOString()).toBe("2027-03-14T01:30:00.000Z");
    expect(instantOf("2027-03-14", "20:30", "America/New_York").toISOString()).toBe("2027-03-15T00:30:00.000Z");
    expect(instantOf("2026-11-01", "20:30", "America/New_York").toISOString()).toBe("2026-11-02T01:30:00.000Z");
    expect(dayIn("America/New_York", new Date("2026-12-26T03:00:00Z"))).toBe("2026-12-25");
  });
});
