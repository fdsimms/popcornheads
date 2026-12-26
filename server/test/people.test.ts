import { describe, expect, it } from "vitest";
import { dayIn, instantOf } from "../src/time.ts";
import { WEB, setup } from "./helpers.ts";

const token = (url: string) => new URL(url).pathname.split("/").pop();

describe("joining", () => {
  it("needs the setup code to start a group", async () => {
    const a = await setup();
    const x = a.device();
    expect(await x.no("/api/groups", { code: "wrong" })).toBe("That setup code isn't right.");
  });
  it("lets each name be taken once, and says how to add another device", async () => {
    const a = await setup();
    const x = a.device();
    const v = (await x.call("GET", `/api/join/${a.code}`)).body;
    expect(v.people.map((p: any) => [p.name, p.household, p.taken])).toEqual([["Ana", "New York", true], ["Ben", "New York", true], ["Cam", "Boston", true], ["Dee", "Boston", true]]);
    expect(await x.no(`/api/join/${a.code}`, { person: a.ids.Ben })).toContain("Ben has already joined on another device");
    // Somebody in the group makes them a link, which works once.
    const { url } = (await a.Ana.call("POST", "/api/link", { person: a.ids.Ben })).body;
    await x.post("/api/in", { token: token(url) });
    expect((await x.state()).me.id).toBe(a.ids.Ben);
    expect(await a.device().no("/api/in", { token: token(url) })).toContain("expired or was already used");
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
