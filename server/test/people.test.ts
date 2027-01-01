import { describe, expect, it } from "vitest";
import { checkCode, newCode } from "../src/codes.ts";
import { openDb } from "../src/db.ts";
import { BadAddress, NoneLeft } from "../src/mail.ts";
import { dayIn, instantOf } from "../src/time.ts";
import type { State } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

const token = (url: string) => new URL(url).pathname.split("/").pop();

describe("joining", () => {
  it("needs the setup code to start a group", async () => {
    const a = await setup();
    const x = a.device();
    expect(await x.no("/api/groups", { setup: "wrong" })).toBe("That setup code isn't right.");
    // Nor does an email go anywhere without it.
    expect(await x.no("/api/code", { email: "xan@example.com", setup: "wrong" })).toBe("That setup code isn't right.");
    expect(a.mailer.sent).toEqual([]);
  });
  it("starts a group with only you in it, and everyone else adds themselves", async () => {
    const a = await setup();
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 3, tz: "Europe/London" });
    const s = await x.state();
    expect(s.people).toEqual([{ id: s.me.id, name: "Xan", household: 0, box: 3, outfit: expect.any(Object), hasEmail: true }]);
    expect(s.group).toMatchObject({ name: "Popcornheads", services: [] });
    const code = token(s.group.inviteUrl)!;
    await a.joinAs(code, { name: " Yaz ", with: s.me.id, box: 0 });
    await a.joinAs(code, { name: "Zed", box: 1 });
    const after = await x.state();
    expect(after.people.map((p) => [p.name, p.household, p.box])).toEqual([["Xan", 0, 3], ["Yaz", 0, 0], ["Zed", 1, 1]]);
    const told = (id: string) => (a.db.prepare("SELECT body FROM notices WHERE person_id = ? ORDER BY rowid").all(id) as { body: string }[]).map((n) => n.body);
    expect(told(s.me.id)).toEqual(["Yaz joined. If you don't know who that is, you can remove them in Settings.", "Zed joined. If you don't know who that is, you can remove them in Settings."]);
    expect(told(after.people[2].id)).toEqual([]);
  });
  it("gives each person a name and a color of their own", async () => {
    const a = await setup();
    const x = a.device();
    const email = "eve@example.com";
    const emailCode = await a.codeFor(x, email, { invite: a.code });
    // The code goes on working while they put right what they typed.
    const join = (b: object) => x.no(`/api/join/${a.code}`, { email, emailCode, name: "Eve", with: null, box: 4, ...b });
    expect(await join({ name: "ben" })).toBe("Ben is already in the group. If that's you, sign in with the email you joined with. If not, add a last initial so people can tell you apart.");
    expect(await join({ box: 1 })).toContain("has that color");
    expect(await join({ box: 8 })).toBe("Pick a color.");
    // Who they watch with is never guessed, and has to be someone who's here.
    expect(await join({ with: undefined })).toBe("Say who watches on your TV.");
    expect(await join({ with: "somebody" })).toBe("Say who watches on your TV.");
    expect((await a.Ana.state()).people).toHaveLength(4);
    for (let i = 4; i < 8; i++) await a.joinAs(a.code, { name: `P${i}`, with: a.ids.Ana, box: i });
    expect(await join({ box: 0 })).toBe("This group is full. 8 people is the most.");
    expect(await a.device().no("/api/code", { email: "fay@example.com", invite: a.code })).toContain("This group is full.");
  });
  it("lets you change your name, your box and who you watch with", async () => {
    const a = await setup();
    await a.Cam.post("/api/services", { services: ["Netflix"] });
    await a.Cam.post("/api/plays-on", { playsOn: ["Switch"] });
    const homes = (s: State) => s.people.map((p) => p.household);
    // Only Cam goes. Dee stays, with what the two of them had.
    let s = await a.Cam.post("/api/me", { name: "Cameron", box: 6, with: null });
    expect(s.people[2]).toMatchObject({ name: "Cameron", box: 6 });
    expect([homes(s), s.group.services[1], s.group.services[2] ?? null]).toEqual([[0, 0, 2, 1], ["Netflix"], null]);
    expect(s.group.playsOn[1]).toEqual(["Switch"]);
    // By themselves already, so nothing about it changes.
    await a.Cam.post("/api/services", { services: ["Hulu"] });
    s = await a.Cam.post("/api/me", { with: null });
    expect([homes(s), s.group.services[2]]).toEqual([[0, 0, 2, 1], ["Hulu"]]);
    // What they said goes with them to people who haven't, and never replaces what others said.
    s = await a.Cam.post("/api/me", { with: a.ids.Ben });
    expect([homes(s), s.group.services]).toEqual([[0, 0, 0, 1], [["Hulu"], ["Netflix"], null]]);
    s = await a.Dee.post("/api/me", { with: a.ids.Ana });
    expect([homes(s), s.group.services]).toEqual([[0, 0, 0, 0], [["Hulu"], null, null]]);
    expect(await a.Dee.no("/api/me", { with: a.ids.Dee })).toBe("Say who watches on your TV.");
    expect(await a.Cam.no("/api/me", { box: 0 })).toContain("has that color");
    expect(await a.Cam.no("/api/me", { name: "ana" })).toContain("has that name");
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

describe("signing in", () => {
  const ben = "ben@example.com";
  it("takes an email and the code sent to it, on any device", async () => {
    const a = await setup();
    const x = a.device();
    const emailCode = await a.codeFor(x, " Ben@Example.com ");
    const mail = a.mailer.sent.at(-1)!;
    expect([mail.to, mail.subject]).toEqual([ben, `${emailCode} is your code`]);
    expect(mail.text).toContain(emailCode);
    // An email app that opens links can't use it up, and it can't be forwarded as a way in.
    expect(mail.text).not.toContain("http");
    expect(mail.html).not.toContain("href=");
    expect(await x.post("/api/sign-in", { email: "BEN@example.com", emailCode: `${emailCode.slice(0, 3)} ${emailCode.slice(3)}` })).toEqual({ ok: true });
    expect((await x.state()).me).toMatchObject({ id: a.ids.Ben, email: ben });
    // Once each. The device they already had stays in.
    expect(await a.device().no("/api/sign-in", { email: ben, emailCode })).toBe("That code has expired. Ask for a new one.");
    expect((await a.Ben.state()).me.id).toBe(a.ids.Ben);
  });
  it("only emails someone who has joined or has an invite, and says so to anyone else", async () => {
    const a = await setup();
    const x = a.device();
    expect(await x.no("/api/code", { email: "stranger@example.com" })).toContain("Nobody has joined with that email.");
    expect(await x.no("/api/code", { email: "stranger@example.com", invite: "nope" })).toContain("That invite link doesn't work anymore.");
    expect(await x.no("/api/code", { email: "stranger@example.com", change: true })).toBe("Sign in first.");
    expect(await x.no("/api/code", { email: "stranger" })).toContain("doesn't look like an email address");
    expect(a.mailer.sent).toEqual([]);
  });
  it("sends whoever has the invite to add themselves, or signs them in if they already have", async () => {
    const a = await setup();
    const x = a.device();
    const eve = { email: "eve@example.com", emailCode: await a.codeFor(x, "eve@example.com", { invite: a.code }) };
    expect(await x.post("/api/sign-in", { ...eve, invite: a.code })).toEqual({ join: true });
    expect((await x.call("GET", "/api/state")).status).toBe(401);
    // There's an hour to pick a name and a box, though a code nobody has used only lasts 15 minutes.
    a.go("2026-12-01T17:50:00Z");
    await x.post(`/api/join/${a.code}`, { ...eve, name: "Eve", with: null, box: 5 });
    expect((await x.state()).me.email).toBe("eve@example.com");
    const y = a.device();
    expect(await y.post("/api/sign-in", { email: ben, emailCode: await a.codeFor(y, ben, { invite: a.code }), invite: a.code })).toEqual({ ok: true });
    expect((await y.state()).me.id).toBe(a.ids.Ben);
  });
  it("needs the code to join, so nobody joins with someone else's address", async () => {
    const a = await setup();
    const x = a.device();
    expect(await x.no(`/api/join/${a.code}`, { email: "eve@example.com", emailCode: "123456", name: "Eve", with: null, box: 5 })).toContain("expired");
    expect(await x.no(`/api/join/${a.code}`, { name: "Eve", with: null, box: 5 })).toContain("doesn't look like an email address");
    expect((await a.Ana.state()).people).toHaveLength(4);
  });
  it("stops a code after 15 minutes, after 5 wrong guesses, and when a newer one is sent", async () => {
    const a = await setup();
    const x = a.device();
    const first = await a.codeFor(x, ben);
    const wrong = first === "000000" ? "000001" : "000000";
    let emailCode = await a.codeFor(x, ben);
    if (emailCode !== first) expect(await x.no("/api/sign-in", { email: ben, emailCode: first })).toContain("isn't the code");
    a.go("2026-12-01T17:15:00Z");
    expect(await x.no("/api/sign-in", { email: ben, emailCode })).toContain("expired");
    do emailCode = await a.codeFor(x, ben);
    while (emailCode === wrong);
    for (let i = 0; i < 4; i++) expect(await x.no("/api/sign-in", { email: ben, emailCode: wrong })).toContain("isn't the code");
    expect(await x.no("/api/sign-in", { email: ben, emailCode: wrong })).toContain("expired");
    expect(await x.no("/api/sign-in", { email: ben, emailCode })).toContain("expired");
  });
  it("isn't used up by somebody else's wrong guesses, unless there are a lot of them", () => {
    const db = openDb(":memory:"), now = new Date("2026-12-01T17:00:00Z"), right = newCode(db, ben, now), wrong = right === "000000" ? "000001" : "000000";
    const guess = (code: string, by: string) => {
      try {
        checkCode(db, ben, code, now, by);
        return "right";
      } catch (e) {
        return (e as Error).message;
      }
    };
    const GONE = "That code has expired. Ask for a new one.";
    for (let i = 0; i < 20; i++) guess(wrong, "a stranger");
    expect([guess(right, "a stranger"), guess(right, "Ben's phone")]).toEqual([GONE, "right"]);
    // One who keeps coming back from somewhere else never gets many out of a million.
    for (let i = 0; i < 50; i++) guess(wrong, `place ${i}`);
    expect(guess(right, "Ben's phone")).toBe(GONE);
    // A new code starts over for everyone.
    expect(guess(newCode(db, ben, now), "a stranger")).toBe("right");
  });
  it("sends only so many codes to one address", async () => {
    const a = await setup();
    const x = a.device();
    // Joining took the first.
    for (let i = 0; i < 4; i++) await a.codeFor(x, ben);
    expect(await x.no("/api/code", { email: ben })).toContain("Several codes were sent to this address already.");
    // Somebody else at home can still get one.
    await a.codeFor(x, "cam@example.com");
  });
  it("asks which one you are when an email is in two groups, once it has the code", async () => {
    const a = await setup();
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: ben, emailCode: await a.codeFor(x, ben, { setup: "letmein" }), name: "Benji", box: 2, tz: "Europe/London" });
    const other = (await x.state()).me.id;
    const y = a.device();
    const checked = { email: ben, emailCode: await a.codeFor(y, ben) };
    const { which } = (await y.call("POST", "/api/sign-in", checked)).body;
    expect(which).toEqual([{ id: a.ids.Ben, name: "Ben", box: 1, outfit: expect.any(Object), group: "Popcornheads" }, { id: other, name: "Benji", box: 2, outfit: expect.any(Object), group: "Popcornheads" }]);
    // Only one of those, whatever else is asked for.
    expect((await y.call("POST", "/api/sign-in", { ...checked, person: a.ids.Ana })).body.which).toHaveLength(2);
    await y.post("/api/sign-in", { ...checked, person: other });
    expect((await y.state()).me.id).toBe(other);
  });
  it("lets you change your email once the new one has its code", async () => {
    const a = await setup();
    expect(await a.Ben.no("/api/code", { email: "ana@example.com", change: true })).toContain("Someone else in the group signs in with that email.");
    const emailCode = await a.codeFor(a.Ben, "Benny@example.com", { change: true });
    const wrong = emailCode === "000000" ? "000001" : "000000";
    expect(await a.Ben.no("/api/me/email", { email: "benny@example.com", emailCode: wrong })).toContain("isn't the code");
    expect((await a.Ben.post("/api/me/email", { email: "benny@example.com", emailCode })).me.email).toBe("benny@example.com");
    const x = a.device();
    expect(await x.no("/api/code", { email: ben })).toContain("Nobody has joined with that email.");
    await x.post("/api/sign-in", { email: "benny@example.com", emailCode: await a.codeFor(x, "benny@example.com") });
    expect((await x.state()).me.id).toBe(a.ids.Ben);
  });
  it("leaves a way back for someone who joined before it took an email, until they add one", async () => {
    const a = await setup();
    a.db.prepare("UPDATE people SET email = '' WHERE id = ?").run(a.ids.Ben);
    expect((await a.Ana.state()).people.filter((p) => !p.hasEmail).map((p) => p.name)).toEqual(["Ben"]);
    const { url } = (await a.Ana.call("POST", "/api/link", { person: a.ids.Ben })).body;
    const x = a.device();
    await x.post("/api/in", { token: token(url) });
    expect((await x.state()).me).toMatchObject({ id: a.ids.Ben, email: "" });
    expect(await a.device().no("/api/in", { token: token(url) })).toContain("expired or was already used");
    // Joining again under the same name says how to get back in instead.
    const y = a.device();
    const checked = { email: "new@example.com", emailCode: await a.codeFor(y, "new@example.com", { invite: a.code }) };
    expect(await y.no(`/api/join/${a.code}`, { ...checked, name: "Ben", with: null, box: 5 })).toContain("ask someone in the group for a sign-in link");
    await x.post("/api/me/email", { email: ben, emailCode: await a.codeFor(x, ben, { change: true }) });
    expect(await a.Ana.no("/api/link", { person: a.ids.Ben })).toBe("Ben can sign in with their email.");
  });
  it("says so when email isn't set up, or doesn't go", async () => {
    const a = await setup();
    const x = a.device();
    const fails = (e: Error) => {
      a.mailer.send = async () => {
        throw e;
      };
      return x.no("/api/code", { email: ben });
    };
    expect(await fails(new BadAddress("Resend answered 422"))).toContain("Check the address");
    expect(await fails(new Error("Resend answered 500"))).toBe("Couldn't send the email right now. Try again in a minute.");
    // It isn't the address, so it says when there are more.
    const IN = 2.5 * 3_600_000;
    expect(await fails(new NoneLeft("none", new Date(Date.now() + IN)))).toBe("This app has sent all the emails it can for now. Try again in 3 hours.");
    expect(await fails(new NoneLeft("none", null))).toBe("This app has sent all the emails it can for now. Try again tomorrow.");
    a.mailer.ready = false;
    expect(await x.no("/api/code", { email: ben })).toContain("This app can't send email yet");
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
    await a.joinAs(a.code, { name: "Eve", box: 3 });
    const after = await a.Ana.state();
    expect(after.people.map((p) => [p.name, p.household])).toEqual([["Ana", 0], ["Ben", 0], ["Eve", 1]]);
    expect(after.group.services).toEqual([null, null]);
  });
  it("ends a vote that was only waiting for them, and gives their turn to whoever is next", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", add("Moss"));
    const { id, options } = (await a.Ana.post("/api/round")).round!;
    for (const p of [a.Ben, a.Cam, a.Dee]) await p.post("/api/round/vote", { title: options[0].id, vote: "fine" });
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
    for (const p of a.everyone) await p.post("/api/round/vote", { title: options[0].id, vote: "fine" });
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
    await a.Ben.post("/api/me", { emails: true });
    await a.Cam.post("/api/push/on", sub("cam"));
    return a;
  }
  it("go to a phone that has notifications on, otherwise to email, each only once", async () => {
    const a = await called();
    const s = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    await a.deliver();
    await a.deliver();
    expect(a.push.sent).toEqual([{ to: "https://push.example/cam", push: { title: "When do we start Low Tide?", body: "When can you start Low Tide, season 1? Say which dates work.", url: `${WEB}/nights` } }]);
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
    await a.Cam.post("/api/me", { emails: true });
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
    expect(a.told("Cam").slice(before)).toEqual(["Today at 8:30 PM"]);
    expect(a.told("Dee")).not.toContain("Today at 8:30 PM");
  });
  it("don't remind anyone of a date that was only just set for that day", async () => {
    const a = await called();
    await a.Ana.post("/api/progress", { watched: 4 });
    a.go("2026-12-03T16:00:00Z"); // 11 AM
    await a.agree("2026-12-03", "20:30");
    a.remind();
    expect(a.told("Cam")).not.toContain("Today at 8:30 PM");
  });
  it("ask about the next night once, when two days have gone by and nobody has", async () => {
    const a = await called();
    const asked = () => a.told("Cam").filter((x) => x === "When's the next one?").length;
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
  it("ask about the next night as well when nobody wrote down how the last one went", async () => {
    const a = await called();
    const asked = () => a.told("Cam").filter((x) => x === "When's the next one?").length;
    await a.agree();
    a.go("2026-12-04T16:00:00Z");
    a.remind();
    expect(asked()).toBe(0);
    a.go("2026-12-05T16:00:00Z");
    a.remind();
    a.remind();
    expect(asked()).toBe(1);
  });
});

describe("the calendar", () => {
  it("moves a date that another one took the place of", async () => {
    const a = await setup();
    await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now" });
    const uid = async () => (await (await a.app.request(new URL((await a.Ana.state()).group.calendarUrl).pathname)).text()).match(/UID:\S+|DTSTART:\S+|SEQUENCE:\d+/g)!;
    await a.agree();
    const [was, seq, day] = await uid();
    a.go("2026-12-02T17:00:00Z");
    await a.agree("2026-12-10", "20:30");
    const [is, later, on] = await uid();
    expect([is, day === on, Number(later.split(":")[1]) > Number(seq.split(":")[1])]).toEqual([was, false, true]);
    a.go("2026-12-02T18:00:00Z");
    await a.agree("2026-12-11", "20:30");
    expect((await uid())[0]).toBe(was);
  });
  it("stops at an old link once it's replaced", async () => {
    const a = await setup();
    const old = new URL((await a.Ana.state()).group.calendarUrl).pathname, next = new URL((await a.Ben.post("/api/group/calendar")).group.calendarUrl).pathname;
    expect([(await a.app.request(old)).status, (await a.app.request(next)).status]).toEqual([404, 200]);
  });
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
