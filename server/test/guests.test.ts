import { describe, expect, it } from "vitest";
import { FOR_GUESTS } from "../src/app.ts";
import { GUEST_BOX } from "../../shared/boxes.ts";
import { PART_NAMES, choicesOf, plainOutfit } from "../../shared/outfit.ts";
import { MOST_GUESTS } from "../../shared/rules.ts";
import { COUNTDOWN } from "../../shared/together.ts";
import { type Volley, tapped } from "../../shared/thrown.ts";
import type { GuestView, Heard, Live, State } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

const MIN = 60_000;

/** The group with a night on Thursday, December 3, and a way to be a guest at it. */
async function night() {
  const a = await setup();
  const { now } = await a.Ana.post("/api/titles", { kind: "show", name: "Lantern Hill", season: 2, episodes: 10, to: "now", watched: 4 });
  await a.agree();
  type Device = ReturnType<typeof a.device>;
  const ep = { title: now!.id, episode: 5 };
  const link = async () => (await a.Ana.state()).night!.guestUrl!.replace(WEB, "").replace("/guest/", "/api/guest/");
  const look = async (d: Device, at?: string) => (await d.call("GET", at ?? (await link()))) as { status: number; body: GuestView & { error?: string } };
  const joins = async (name: string, beside: string | null = null, d = a.device()) => {
    await d.post(await link(), { name, with: beside });
    return Object.assign(d, { id: (await d.state()).me.id });
  };
  const wait = (ms: number) => a.go(new Date(a.now().getTime() + ms).toISOString());
  /** To ten minutes before it begins. */
  const evening = () => a.go("2026-12-04T01:20:00Z");
  const ready = (d: Device, on = true) => d.post("/api/together/ready", { ready: on, episode: 5, position: 0 });
  const stream = async <T>(d: Device, path: string) => {
    const reader = (await d.raw("GET", path)).body!.getReader();
    let text = "";
    const next = async () => {
      while (!text.includes("\n\n")) text += new TextDecoder().decode((await reader.read()).value);
      const [first, ...rest] = text.split("\n\n");
      text = rest.join("\n\n");
      return JSON.parse(first.replace("data: ", "")) as T;
    };
    return { next, close: () => reader.cancel() };
  };
  /** What someone can hear of an episode now. Null when it isn't theirs. */
  const hears = async (d: Device, on: { title: string; episode: number } = ep) => {
    const s = await stream<Heard | null>(d, `/api/talk/live?title=${on.title}&episode=${on.episode}`);
    const h = await s.next();
    await s.close();
    return h;
  };
  const said = async (d: Device, on = ep) => (await hears(d, on))?.lines.map((l) => l.words || `${l.pieces} pieces`);
  return { ...a, ep, link, look, joins, wait, evening, ready, stream, hears, said };
}

describe("a guest's link", () => {
  it("gives them a box to start with, with nothing on it from a show", async () => {
    const a = await night();
    for (const name of ["Riley", "Sky", "Toni", "Uma"].slice(0, MOST_GUESTS)) {
      const d = await a.joins(name), { box, outfit } = (await d.state()).guests.find((p) => p.id === d.id)!;
      expect(box).toBe(GUEST_BOX);
      expect(PART_NAMES.filter((part) => choicesOf(part).find((c) => c.id === outfit[part])!.from)).toEqual([]);
    }
  });
  it("shows the night to whoever has it, and lets them in with only a name", async () => {
    const a = await night();
    const d = a.device();
    const { body } = await a.look(d);
    expect(body).toMatchObject({ state: "open", today: "2026-12-01", back: null, visit: { title: { name: "Lantern Hill", season: 2 }, night: { on: "2026-12-03", at: "20:30", what: "Episodes 5 and 6", guestUrl: null }, startsAt: Date.parse("2026-12-04T01:30:00Z") } });
    expect(body.state === "open" && body.people.map((p) => p.name)).toEqual(["Ana", "Ben", "Cam", "Dee"]);
    await d.post(await a.link(), { name: " Riley ", with: null });
    const s = await d.state();
    expect(s).toMatchObject({ me: { email: "", emails: false }, visit: { title: { name: "Lantern Hill" }, night: { on: "2026-12-03" } }, now: null, scenery: null });
    expect(s.guests).toMatchObject([{ id: s.me.id, name: "Riley", box: GUEST_BOX }]);
    // It takes them straight in from then on.
    expect((await a.look(d)).body).toEqual({ state: "in", group: "Popcornheads" });
    expect((await a.Ana.state()).night!.guests.map((g) => g.name)).toEqual(["Riley"]);
    expect(a.told("Ben")).toContain("Riley is coming on Thu, Dec 3");
  });

  it("doesn't make them one of the group", async () => {
    const a = await night();
    await a.joins("Riley");
    const s = await a.Ana.state();
    expect(s.people.map((p) => p.name)).toEqual(["Ana", "Ben", "Cam", "Dee"]);
    // Everyone's answers are in without theirs, and so are the votes.
    const asked = await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:00" }] });
    for (const d of [a.Ben, a.Cam, a.Dee]) await d.post("/api/nights/answers", { answers: { [asked.nights[0].id]: true } });
    expect((await a.Ana.state()).night).toMatchObject({ on: "2026-12-05", guests: [] });
    await a.Ana.post("/api/titles", { kind: "show", name: "Quarry", season: 1, episodes: 8 });
    const { round } = await a.Ana.post("/api/round");
    for (const d of a.everyone) await d.post("/api/round/vote", { title: round!.options[0].id, vote: "fine" });
    expect((await a.Ana.state()).round!.state).toBe("picking");
    // Nor do they take up a place or a color.
    for (const [i, name] of ["Eve", "Flo", "Gil", "Hal"].entries()) await a.joinAs(a.code, { name, box: 4 + i });
    expect((await a.Ana.state()).people).toHaveLength(8);
  });

  it("asks who they are and where, and tells two people with one name apart", async () => {
    const a = await night();
    const d = a.device();
    const at = await a.link();
    expect(await d.no(at, { name: " ", with: null })).toBe("Type your name.");
    expect(await d.no(at, { name: "Riley" })).toBe("Say who watches on your TV.");
    expect(await d.no(at, { name: "ana", with: null })).toBe("Ana is already in the group. If that's you, sign in instead. If not, add a last initial so people can tell you apart.");
    await a.joins("Riley", null, d);
    expect(await a.device().no(at, { name: "riley", with: null })).toContain("Riley is already coming.");
    for (let i = 1; i < MOST_GUESTS; i++) await a.joins(`Guest ${i}`);
    expect(await a.device().no(at, { name: "Sam", with: null })).toBe("4 guests is the most for one date.");
  });

  it("never signs somebody out of a group", async () => {
    const a = await night();
    const at = await a.link();
    // For someone in this group, it's the app.
    expect((await a.look(a.Ben)).body.state).toBe("in");
    await a.Ben.post(at, { name: "Benny", with: null });
    expect((await a.Ben.state()).me.id).toBe(a.ids.Ben);
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "gil@example.com", emailCode: await a.codeFor(x, "gil@example.com", { setup: "letmein" }), name: "Gil", box: 0, tz: "Europe/Paris" });
    expect((await a.look(x)).body.state).toBe("open");
    expect(await x.no(at, { name: "Gil", with: null })).toContain("You're signed in to Popcornheads here.");
    expect((await x.state()).group.tz).toBe("Europe/Paris");
    expect((await a.Ana.state()).night!.guests).toEqual([]);
  });

  it("lasts through the day after, and lets nobody new in once the night is over", async () => {
    const a = await night();
    const at = await a.link();
    const riley = await a.joins("Riley");
    const inAt = async (iso: string) => {
      a.go(iso);
      return [(await riley.call("GET", "/api/state")).status, (await a.look(riley, at)).body.state, (await a.look(a.device(), at)).body.state];
    };
    // Past midnight, while it could still be on.
    expect(await inAt("2026-12-04T06:00:00Z")).toEqual([200, "in", "open"]);
    expect(await inAt("2026-12-04T18:00:00Z")).toEqual([200, "in", "over"]);
    expect(await inAt("2026-12-05T04:59:00Z")).toEqual([200, "in", "over"]);
    expect(await inAt("2026-12-05T05:01:00Z")).toEqual([410, "over", "over"]);
    expect(await a.device().no(at, { name: "Sam", with: null })).toContain("That's over.");
    expect((await a.look(a.device(), "/api/guest/nope")).body.error).toContain("That link doesn't work anymore.");
  });

  it("knows them the next time, however much later", async () => {
    const a = await night();
    const riley = await a.joins("Riley", a.ids.Ana);
    await riley.post("/api/me", { outfit: { ...plainOutfit(0), print: "hearts" } });
    a.go("2027-03-01T17:00:00Z");
    await a.Ana.post("/api/progress", { watched: 5 });
    await a.agree("2027-03-04");
    const { body } = await a.look(riley);
    expect(body).toMatchObject({ state: "open", back: { name: "Riley", box: GUEST_BOX, outfit: { print: "hearts" } } });
    expect((await a.look(a.device())).body).toMatchObject({ back: null });
    expect(await a.device().no(await a.link(), { again: true, with: null })).toContain("doesn't know you anymore");
    // Where they are is asked every time.
    expect(await riley.no(await a.link(), { again: true })).toContain("Say who watches on your TV");
    await riley.post(await a.link(), { again: true, with: null });
    expect((await riley.state()).me.id).toBe(riley.id);
    // It can be somebody else with the same phone.
    const sam = await a.joins("Sam", null, riley);
    expect(sam.id).toBe(riley.id);
    await a.Ana.post(`/api/nights/${(await a.Ana.state()).night!.id}/guests/remove`, { person: riley.id });
    await riley.post(await a.link(), { name: "Sam", with: null });
    const s = await a.Ana.state();
    expect(s.night!.guests.map((g) => g.name)).toEqual(["Sam"]);
    expect(s.guests.map((g) => g.name)).toEqual(["Riley", "Sam"]);
  });
});

describe("what a guest can't see or do", () => {
  it("is anything but their night", async () => {
    const a = await night();
    await a.Ana.post("/api/titles", { kind: "show", name: "Quarry", season: 1, episodes: 8 });
    await a.Ben.post("/api/titles", { kind: "show", name: "Old Favorite", season: 1, episodes: 8, to: "past" });
    const { history } = await a.Ana.state();
    await a.Ana.post(`/api/titles/${history[0].title.id}/rate`, { stars: 5 });
    await a.Ana.post("/api/services", { services: ["Hulu"] });
    await a.Ana.post(`/api/titles/${a.ep.title}/why`, { why: "Because of the foghorn" });
    // The picture is on their page too, but what the group has put on it stays in the group.
    a.db.prepare("UPDATE titles SET wide = 'https://static.tvmaze.com/1.jpg' WHERE id = ?").run(a.ep.title);
    await a.Ana.post("/api/stickers", { title: a.ep.title, add: { id: "on-the-picture", sticker: "mustache", color: "black", x: 0.5, y: 0.5, wide: 0.1, turn: 0, flip: false } });
    const { round } = await a.Ana.post("/api/round");
    await a.Ana.post("/api/round/vote", { title: round!.options[0].id, vote: "veto" });
    // The rest of the group hears that she's busy then. A guest doesn't.
    await a.Ana.post("/api/calendar/phone", { events: [{ start: "2026-12-04T00:00:00.000Z", end: "2026-12-04T05:00:00.000Z", title: "Dentist" }] });
    a.evening();
    const at = await a.link();
    const door = JSON.stringify((await a.look(a.device())).body);
    const riley = await a.joins("Riley");
    const s = await riley.state();
    const ana = await a.Ana.state();
    expect([s.visit!.night.busy, JSON.parse(door).visit.night.busy]).toEqual([[], []]);
    const sent = [door, JSON.stringify(s), JSON.stringify(await a.hears(riley)), JSON.stringify(await (await a.stream<Live>(riley, "/api/together/live")).next())];
    for (const x of sent) for (const secret of ["Quarry", "Old Favorite", "Hulu", "foghorn", "veto", "on-the-picture", "@", ana.group.calendarUrl.split("/").pop()!, a.code, at.split("/").pop()!, '"addedBy":"']) expect(x).not.toContain(secret);
    // Everything else in the state is empty. A new field belongs in one list or the other.
    const { sentAt, together, me, visit, group, people, guests, today, talked, ...rest } = s;
    expect(rest).toEqual({ now: null, aside: [], night: null, after: null, coming: [], nights: [], nightTime: "", calendar: { events: [], link: null, phone: false }, answered: [], atRiver: [], shelf: [], releases: [], suggestions: [], round: null, nextPickerId: "", toRate: null, hits: [], history: [], chat: null, questions: [], later: [], sets: ["outlast"], scenery: null, stickers: {}, light: "night", unveil: null, exile: null, prizes: [], wants: { drawer: null, show: null, list: [], later: [] }, pushKey: null, pushApp: false, card: null, checkedAt: null, drawings: [], noArt: [], keeper: false, gifs: false, videos: false });
    expect(group).toEqual({ name: "Popcornheads", tz: "America/New_York", inviteUrl: "", calendarUrl: "", services: [], playsOn: [], nightMinutes: 120, ownCountdown: false });
    expect([sentAt > 0, together!.episode, me.id, visit!.night.guests.length, people.length, guests.length, today, talked]).toEqual([true, 5, riley.id, 1, 4, 1, "2026-12-03", []]);
  });

  it("is refused at every address that isn't for them", async () => {
    const a = await night();
    a.evening();
    const riley = await a.joins("Riley");
    const open = /^\/api\/(health|clock|broken|start|code|sign-in|groups|join\/:code|guest\/:code|in|card\/token|card\/tap)$/;
    const routes = [...new Set(a.app.routes.filter((r) => r.path.startsWith("/api/") && !r.path.includes("*") && !open.test(r.path)).map((r) => `${r.method} ${r.path}`))];
    expect(routes.length).toBeGreaterThan(50);
    expect([...FOR_GUESTS].filter((x) => !routes.includes(x))).toEqual([]);
    for (const x of routes) {
      if (FOR_GUESTS.has(x)) continue;
      const [method, path] = x.split(" ");
      expect([x, (await riley.call(method, path.replace(/:\w+/g, "x"), method === "GET" ? undefined : {})).status]).toEqual([x, 403]);
    }
    expect(await riley.no("/api/code", { email: "riley@example.com", change: true })).toBe("Sign in first.");
    // Nor can they be someone else's color, or be moved into the group.
    await riley.post("/api/me", { box: 6, name: "Ana", with: a.ids.Ana, outfit: plainOutfit(0) });
    expect((await riley.state()).guests).toMatchObject([{ name: "Riley", box: GUEST_BOX }]);
    expect((await riley.state()).guests[0].household).toBeLessThan(0);
  });

  it("is a night that isn't theirs, even when it's tonight", async () => {
    const a = await night();
    // Thursday is for something else, so the next one can be set too.
    const movie = (await a.Ana.post("/api/titles", { kind: "movie", name: "Goose Chase" })).shelf[0].id;
    const thursday = (await a.Ana.state()).night!.id;
    await a.Ana.post(`/api/nights/${thursday}/instead`, { title: movie });
    const s = await a.agree("2026-12-05");
    const d = a.device();
    await d.post(s.after!.guestUrl!.replace(`${WEB}/`, "/api/"), { name: "Riley", with: null });
    a.evening();
    expect((await a.Ana.state()).together!.title.name).toBe("Goose Chase");
    expect((await d.state()).together).toBeNull();
    const live = await a.stream<Live>(d, "/api/together/live");
    expect((await live.next()).together).toBeNull();
    await a.Ana.post("/api/together/ready", { ready: true, episode: null, position: 0 });
    expect((await live.next()).together).toBeNull();
    expect((await a.Ana.state()).together!.here).toEqual([]);
    expect(await d.no("/api/together/ready", { ready: true, episode: null, position: 0 })).toContain("nothing to start together");
    for (const on of [{ title: movie }, a.ep]) {
      expect(await d.no("/api/talk/say", { ...on, words: "Hi" })).toBe("That isn't here anymore.");
      expect(await a.hears(d, { episode: 0, ...on })).toBeNull();
    }
  });
});

describe("a guest on the night", () => {
  it("is waited for, unless the others start without them", async () => {
    const a = await night();
    const riley = await a.joins("Riley");
    a.evening();
    expect((await a.Ana.state()).together!.guests.map((g) => g.name)).toEqual(["Riley"]);
    await a.ready(a.Ana);
    expect((await a.ready(a.Cam)).together!.startsAt).toBeNull();
    expect((await a.ready(riley)).together!.startsAt).toBe(a.now().getTime() + COUNTDOWN);
    a.wait(COUNTDOWN + 5 * MIN);
    await a.Cam.post("/api/push/on", { endpoint: "https://push.example/Cam", keys: { p256dh: "p", auth: "a" } });
    expect((await riley.post("/api/together/pause")).together).toMatchObject({ position: 5 * MIN, by: riley.id });
    expect(a.push.sent).toMatchObject([{ push: { title: "Riley paused at 5:00" } }]);
    const b = await night();
    const sam = await b.joins("Sam");
    b.evening();
    await b.ready(b.Ana);
    await b.ready(b.Cam);
    await b.Ana.post("/api/together/start");
    b.wait(COUNTDOWN + MIN);
    expect((await b.hears(b.Cam))!.place).toMatchObject({ startsAt: expect.any(Number) });
    expect((await b.hears(sam))!.place).toBeNull();
    await sam.post("/api/talk/place", { ...b.ep, same: true });
    expect((await b.hears(sam))!.place!.startsAt).toBe((await b.hears(b.Cam))!.place!.startsAt);
  });

  it("shares the TV of whoever they're in the room with, guests included", async () => {
    const a = await night();
    const riley = await a.joins("Riley", a.ids.Ben);
    const sam = await a.joins("Sam");
    const kit = await a.joins("Kit", sam.id);
    const home = async () => Object.fromEntries((await a.Ana.state()).night!.guests.map((g) => [g.name, g.household]));
    const { Riley, Sam, Kit } = await home();
    expect(Riley).toBe((await a.Ana.state()).people[0].household);
    expect([Sam < 0, Kit]).toEqual([true, Sam]);
    a.evening();
    await a.ready(a.Ana);
    await a.ready(a.Cam);
    // One phone in the room is enough.
    expect((await a.ready(kit)).together!.startsAt).not.toBeNull();
    a.wait(COUNTDOWN + MIN);
    await riley.post("/api/talk/place", { ...a.ep, going: false });
    const places = await Promise.all([a.Ana, a.Ben, riley, sam, kit, a.Dee].map(async (d) => (await a.hears(d))!.place!.startsAt === null));
    expect(places).toEqual([true, true, true, false, false, false]);
  });

  it("is another home to wait for, when the group is all in one room", async () => {
    const a = await night();
    await a.Cam.post("/api/me", { with: a.ids.Ana });
    await a.Dee.post("/api/me", { with: a.ids.Ana });
    const riley = await a.joins("Riley");
    a.evening();
    await a.ready(a.Ana);
    expect((await a.Ana.state()).together!.startsAt).toBeNull();
    await a.ready(riley);
    expect((await a.Ana.state()).together!.startsAt).not.toBeNull();
  });

  it("talks and throws popcorn like anyone, and hears only as far as their own TV", async () => {
    const a = await night();
    const riley = await a.joins("Riley");
    a.evening();
    await riley.post("/api/talk/say", { ...a.ep, words: "Thanks for having me" });
    for (const d of [a.Ana, a.Cam, riley]) await a.ready(d);
    a.wait(COUNTDOWN + 3 * MIN);
    await riley.post("/api/talk/place", { ...a.ep, going: false });
    a.wait(MIN);
    await a.Cam.post("/api/talk/say", { ...a.ep, words: "It was the clerk" });
    await a.Dee.post("/api/talk/throw", { ...a.ep, pieces: 3, to: riley.id });
    expect(await a.said(riley)).toEqual(["Thanks for having me"]);
    await riley.post("/api/talk/place", { ...a.ep, going: true });
    a.wait(MIN);
    expect(await a.said(riley)).toEqual(["Thanks for having me", "It was the clerk", "3 pieces"]);
    const { lines } = (await a.hears(riley))!;
    await riley.post("/api/talk/react", { ...a.ep, id: lines[1].id, what: "wow" });
    await riley.post("/api/talk/throw", { ...a.ep, pieces: 2, to: a.ids.Cam });
    expect((await a.hears(a.Cam))!.reactions).toMatchObject([{ by: riley.id, what: "wow" }]);
    // What they're holding works too.
    await riley.post("/api/me", { outfit: { ...plainOutfit(0), hand: "pizza" } });
    await riley.post("/api/talk/use", a.ep);
    expect((await a.hears(a.Cam))!.lines.at(-1)).toMatchObject({ by: riley.id, used: "pizza" });
    // Not another episode, whatever it says about it.
    expect(await a.hears(riley, { ...a.ep, episode: 4 })).toBeNull();
    expect(await riley.no("/api/talk/say", { ...a.ep, episode: 6, words: "Hi" })).toBe("That isn't here anymore.");
  });

  it("throws popcorn while everyone gets ready, and it hits them only while they're there", async () => {
    const a = await night();
    const riley = await a.joins("Riley");
    const at = (to: string, by: string) => ({ thrown: [tapped({ id: by, flavor: "butter" }, to, false, 1)] });
    const [there, now] = [await a.stream<Volley | null>(riley, "/api/popcorn/live"), await a.stream<Volley | null>(a.Cam, "/api/popcorn/live")];
    expect([await there.next(), await now.next()]).toEqual([null, null]);
    // Until their night, what the group throws is only the group's, and so is throwing.
    await a.Ana.post("/api/popcorn/throw", at(a.ids.Ben, a.ids.Ana));
    expect(await now.next()).toMatchObject({ by: a.ids.Ana, thrown: [{ to: a.ids.Ben }] });
    expect(await riley.no("/api/popcorn/throw", at(a.ids.Ben, riley.id))).toBe("You can throw popcorn on the day.");
    expect((await a.Ana.call("POST", "/api/popcorn/throw", at(riley.id, a.ids.Ana))).status).toBe(404);
    a.evening();
    await a.Ana.post("/api/popcorn/throw", at(riley.id, a.ids.Ana));
    // It's the first they've been sent.
    expect(await there.next()).toEqual({ by: a.ids.Ana, thrown: at(riley.id, a.ids.Ana).thrown, saved: null });
    expect(await now.next()).toMatchObject({ thrown: [{ to: riley.id }] });
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM hits WHERE to_id = ?").get(riley.id)).toMatchObject({ n: 0 });
    // Someone in the group is hit by it like by anyone's, away or not.
    await riley.post("/api/popcorn/throw", at(a.ids.Cam, riley.id));
    const [hit] = (await a.Cam.state()).hits;
    expect(hit).toMatchObject({ from: riley.id, pieces: 1 });
    expect(await now.next()).toMatchObject({ by: riley.id, thrown: [{ from: riley.id }], saved: hit.id });
    // They can use what they're holding too, and nobody else's.
    await riley.post("/api/me", { outfit: { ...plainOutfit(0), hand: "pizza" } });
    await now.next();
    await riley.post("/api/popcorn/use", { of: riley.id, row: "chat", on: true });
    expect(await now.next()).toMatchObject({ by: riley.id, thrown: [], used: { of: riley.id, hand: "pizza" } });
    await a.Cam.post("/api/me", { outfit: { ...plainOutfit(1), hand: "soda" } });
    expect(await riley.no("/api/popcorn/use", { of: a.ids.Cam, row: "chat", on: true })).toBe("You can use what you're holding on the day.");
    await Promise.all([there.close(), now.close()]);
  });

  it("is still in what was said, with their name, and they can read it back the day after", async () => {
    const a = await night();
    const riley = await a.joins("Riley");
    a.evening();
    for (const d of [a.Ana, a.Cam, riley]) await a.ready(d);
    a.wait(COUNTDOWN + 40 * MIN);
    await riley.post("/api/talk/say", { ...a.ep, words: "I love him" });
    // Finished from Now, which used to delete the night.
    await a.Ana.post("/api/finish");
    a.go("2026-12-04T20:00:00Z");
    const s = await riley.state();
    expect(s).toMatchObject({ together: null, talked: [{ title: a.ep.title, episode: 5, done: true }], visit: { title: { name: "Lantern Hill" }, night: { what: "" } } });
    expect(await a.said(riley)).toEqual(["I love him"]);
    a.go("2027-01-04T20:00:00Z");
    const later = await a.Dee.state();
    const { lines } = (await a.hears(a.Dee))!;
    expect(later.guests.find((g) => g.id === lines[0].by)).toMatchObject({ name: "Riley", box: GUEST_BOX });
  });
});

describe("a guest who isn't coming", () => {
  it("says so, and can change their mind", async () => {
    const a = await night();
    const riley = await a.joins("Riley");
    await riley.post("/api/cant-come");
    expect((await riley.call("GET", "/api/state")).status).toBe(410);
    expect((await a.Ana.state()).night!.guests).toEqual([]);
    expect(a.told("Cam").at(-1)).toBe("Riley can't make Thu, Dec 3");
    expect((await a.look(riley)).body).toMatchObject({ state: "open", back: { name: "Riley" } });
    await riley.post(await a.link(), { again: true, with: null });
    expect((await riley.state()).me.id).toBe(riley.id);
    // It's only for guests: everyone else says it on the ticket.
    expect(await a.Ben.no("/api/cant-come")).toContain("You're in the group.");
  });

  it("can be removed by anyone in the group, with what they said and the link they had", async () => {
    const a = await night();
    const at = await a.link();
    const riley = await a.joins("Riley");
    const sam = await a.joins("Sam");
    a.evening();
    for (const d of [riley, sam]) await d.post("/api/talk/say", { ...a.ep, words: "Hi there" });
    for (const d of [riley, sam]) await d.post("/api/popcorn/throw", { thrown: [tapped({ id: d.id, flavor: "butter" }, a.ids.Ben, true, 1)] });
    const id = (await a.Ana.state()).night!.id;
    const live = await a.stream<Live>(riley, "/api/together/live");
    await live.next();
    expect(await sam.no(`/api/nights/${id}/guests/remove`, { person: riley.id })).toBe("That's only for people in the group.");
    const s = await a.Dee.post(`/api/nights/${id}/guests/remove`, { person: riley.id });
    expect(s.together!.guests.map((g) => g.name)).toEqual(["Sam"]);
    expect((await live.next()).together).toBeNull();
    expect((await a.hears(a.Ana))!.lines.map((l) => l.by)).toEqual([sam.id]);
    expect((await a.Ben.state()).hits.map((h) => h.from)).toEqual([sam.id]);
    expect((await riley.call("GET", "/api/state")).status).toBe(410);
    expect((await a.look(riley, at)).status).toBe(404);
    expect(await a.link()).not.toBe(at);
    // Whoever's staying isn't affected by it.
    expect((await sam.state()).together!.night).toBe(id);
    expect(await a.Ana.no(`/api/nights/${id}/guests/remove`, { person: riley.id })).toContain("aren't coming that day anymore");
    expect(await a.Ana.no(`/api/nights/${id}/guests/remove`, { person: a.ids.Ben })).toContain("aren't coming that day anymore");
  });

  it("is told by someone in the group, because the app has no way to", async () => {
    const news = async (change: (a: Awaited<ReturnType<typeof night>>, s: State) => Promise<unknown>, guests = ["Riley"]) => {
      const a = await night();
      for (const g of guests) await a.joins(g);
      a.db.exec("DELETE FROM notices");
      await change(a, await a.Ana.state());
      // Whoever did it, too: one of them has to do the telling.
      expect(new Set(["Ana", "Ben", "Cam", "Dee"].map((n) => a.told(n).filter((x) => x.startsWith("Let ")).join())).size).toBe(1);
      return (a.db.prepare("SELECT subject, body FROM notices WHERE subject LIKE 'Let %' LIMIT 1").get() ?? null) as { subject: string; body: string } | null;
    };
    expect(await news((a, s) => a.Ana.post(`/api/nights/${s.night!.id}/cancel`))).toEqual({
      subject: "Let Riley know",
      body: "Riley was coming as a guest on Thu, Dec 3 at 8:30 PM. That date is off now. Guests don't get messages from this app, so one of you has to tell them.",
    });
    expect((await news((a) => a.agree("2026-12-05"), ["Riley", "Sam"]))!.body).toBe(
      "Riley and Sam were coming as guests on Thu, Dec 3 at 8:30 PM. The next date is Sat, Dec 5 at 8:30 PM instead. Guests don't get messages from this app, so one of you has to tell them. If they can make that one, send them its link.",
    );
    expect((await news((a) => a.Ana.post("/api/finish", { quit: true })))!.body).toContain("That date is off now.");
    const movie = async (a: Awaited<ReturnType<typeof night>>, s: State) => {
      const { shelf } = await a.Ana.post("/api/titles", { kind: "movie", name: "Goose Chase" });
      await a.Ana.post(`/api/nights/${s.night!.id}/instead`, { title: shelf[0].id });
    };
    expect((await news(movie))!.body).toBe("Riley is coming as a guest on Thu, Dec 3 at 8:30 PM. You're doing Goose Chase that day now. Guests don't get messages from this app, so one of you has to tell them.");
    expect(await news((a, s) => a.Ana.post(`/api/nights/${s.night!.id}/cancel`), [])).toBeNull();
  });
});
