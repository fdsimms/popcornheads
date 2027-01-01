import { afterEach, describe, expect, it, vi } from "vitest";
import { BadAddress, type Email, NoneLeft, ResendMailer } from "../src/mail.ts";
import type { Push } from "../src/push.ts";
import { setup } from "./helpers.ts";

const MINUTE = 60_000;

/** Ben gets emails, and there's a date that he's told of. `fails` is why an email can't be sent now. */
async function waiting() {
  const a = await setup();
  await a.Ana.post("/api/titles", { kind: "show", name: "Magnolia Motel", season: 2, to: "now" });
  a.db.exec("DELETE FROM notices");
  a.db.prepare("UPDATE people SET emails = 1 WHERE id = ?").run(a.ids.Ben);
  await a.agree();
  const post = { fails: null as Error | null, tried: [] as Email[] };
  const send = a.mailer.send.bind(a.mailer);
  a.mailer.send = async (email) => {
    post.tried.push(email);
    if (post.fails) throw post.fails;
    await send(email);
  };
  vi.spyOn(console, "error").mockImplementation(() => {});
  const wait = async (minutes: number) => {
    a.go(new Date(a.now().getTime() + minutes * MINUTE).toISOString());
    await a.deliver();
  };
  return { ...a, post, wait };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a message that can't be sent", () => {
  it("is tried again a while later, and further apart each time", async () => {
    const a = await waiting();
    a.post.fails = new Error("down");
    await a.deliver();
    await a.deliver();
    expect(a.post.tried).toHaveLength(1);
    await a.wait(1);
    expect(a.post.tried).toHaveLength(2);
    await a.wait(4);
    expect(a.post.tried).toHaveLength(2);
    // An hour of it being down used to be enough to lose it.
    for (let i = 0; i < 6; i++) await a.wait(60);
    a.post.fails = null;
    await a.wait(60);
    expect(a.mailer.sent).toHaveLength(1);
    // Resend is told that it's the same one each time.
    expect(new Set(a.post.tried.map((e) => e.key)).size).toBe(1);
    await a.wait(60);
    expect(a.mailer.sent).toHaveLength(1);
  });

  it("is given up on once what it's about has begun, or after a day", async () => {
    const a = await waiting();
    a.post.fails = new Error("down");
    await a.deliver();
    a.post.fails = null;
    a.go("2026-12-04T02:31:00Z");
    await a.deliver();
    expect(a.mailer.sent).toHaveLength(0);

    const b = await waiting();
    b.post.fails = new Error("down");
    await b.deliver();
    b.post.fails = null;
    await b.wait(24 * 60 + 1);
    expect(b.mailer.sent).toHaveLength(0);
  });

  it("waits for the day's emails to start over when they're used up", async () => {
    const a = await waiting();
    a.post.fails = new NoneLeft("none", new Date("2026-12-02T00:00:00Z"));
    await a.deliver();
    await a.wait(6 * 60);
    expect(a.post.tried).toHaveLength(1);
    a.post.fails = null;
    await a.wait(60);
    expect(a.mailer.sent).toHaveLength(1);
  });

  it("is tried again on a phone that was out of reach, for somebody who gets no emails", async () => {
    const a = await waiting();
    a.db.prepare("UPDATE people SET emails = 0 WHERE id = ?").run(a.ids.Ben);
    await a.Ben.post("/api/push/on", { endpoint: "https://push.example/ben", keys: { p256dh: "k", auth: "a" } });
    const got: Push[] = [];
    let down = true;
    a.push.send = async (_d: unknown, p: Push) => {
      if (down) throw new Error("down");
      got.push(p);
      return true;
    };
    await a.deliver();
    expect(got).toHaveLength(0);
    down = false;
    await a.wait(1);
    expect(got).toHaveLength(1);
  });

  it("doesn't leave out what's lined up while others are being sent", async () => {
    const a = await waiting();
    const send = a.mailer.send;
    let asked = false;
    a.mailer.send = async (email) => {
      // Somebody sets another date while this one is on its way.
      if (!asked) {
        asked = true;
        await a.Ana.post("/api/nights", { nights: [{ on: "2026-12-05", at: "20:30" }], agreed: true });
        await a.deliver();
      }
      await send(email);
    };
    await a.deliver();
    expect(a.mailer.sent.map((e) => e.subject)).toEqual([expect.stringContaining("Dec 3"), expect.stringContaining("Dec 5")]);
  });
});

it("says that somebody joined in a notification, and never by email", async () => {
  const a = await waiting();
  await a.deliver();
  await a.Cam.post("/api/push/on", { endpoint: "https://push.example/cam", keys: { p256dh: "k", auth: "a" } });
  await a.joinAs(a.code, { name: "Eve", box: 4 });
  a.post.tried.length = 0;
  await a.deliver();
  expect(a.told("Ben")).toContain("Eve joined");
  expect(a.post.tried).toEqual([]);
  expect(a.push.sent.map((x) => x.push.title)).toEqual(["Eve joined"]);
});

describe("Resend's free plan", () => {
  /** Answers like Resend, with how many have gone out today. */
  const resend = (answers: (() => Response)[]) => {
    const asked: { headers: Record<string, string> }[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { headers: Record<string, string> }) => {
      asked.push(init);
      return answers.shift()!();
    });
    const m = new ResendMailer("key", "Popcornheads <hi@popcornheads.example>");
    return { m, asked };
  };
  const ok = (used?: number) => () => new Response("{}", { status: 200, headers: used === undefined ? {} : { "x-resend-daily-quota": String(used) } });
  const no = (status: number, name: string) => () => new Response(JSON.stringify({ statusCode: status, name, message: "No" }), { status });
  const email = (more: Partial<Email> = {}): Email => ({ to: "ben@example.com", subject: "Hi", text: "Hi", html: "Hi", ...more });
  const error = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

  it("keeps the last 30 of the day for codes", async () => {
    const { m, asked } = resend([ok(69), ok(70), ok(71), ok()]);
    await m.send(email());
    await m.send(email());
    const e = (await error(m.send(email()))) as NoneLeft;
    expect(e).toBeInstanceOf(NoneLeft);
    // The count starts over at midnight UTC.
    expect(e.until!.toISOString()).toMatch(/T00:00:00.000Z$/);
    expect(e.until!.getTime() - Date.now()).toBeLessThanOrEqual(24 * 60 * MINUTE);
    expect(asked).toHaveLength(2);
    await m.send(email({ code: true }));
    expect(asked).toHaveLength(3);
  });
  it("holds nothing back on a plan that doesn't count the day", async () => {
    const { m, asked } = resend([ok(), ok(), ok()]);
    for (let i = 0; i < 3; i++) await m.send(email());
    expect(asked).toHaveLength(3);
  });
  it("says right away that none are left, and doesn't keep asking", async () => {
    const { m, asked } = resend([no(429, "daily_quota_exceeded"), no(429, "monthly_quota_exceeded")]);
    expect(((await error(m.send(email({ code: true })))) as NoneLeft).until).toBeInstanceOf(Date);
    expect(((await error(m.send(email({ code: true })))) as NoneLeft).until).toBeNull();
    expect(asked).toHaveLength(2);
  });
  it("takes one that an earlier try got through as sent, and knows a bad address", async () => {
    const { m, asked } = resend([no(409, "invalid_idempotent_request"), no(422, "validation_error")]);
    await m.send(email({ key: "notice-1" }));
    expect(asked[0].headers["Idempotency-Key"]).toBe("notice-1");
    expect(await error(m.send(email()))).toBeInstanceOf(BadAddress);
  });
});
