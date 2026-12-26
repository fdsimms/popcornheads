import { describe, expect, it } from "vitest";
import { MOST_WAITING } from "../../shared/toss.ts";
import { setup } from "./helpers.ts";

const from = (hits: { from: string; pieces: number }[]) => hits.map((h) => [h.from, h.pieces]);

describe("popcorn thrown at someone", () => {
  it("waits for them, shows them who threw it, and is gone once they've seen it", async () => {
    const a = await setup();
    await a.Ana.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 3 });
    await a.Cam.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 1 });
    const { hits } = await a.Ben.state();
    expect(from(hits)).toEqual([[a.ids.Ana, 3], [a.ids.Cam, 1]]);
    // Something thrown while the first was landing still comes.
    await a.Dee.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 2 });
    const s = await a.Ben.post("/api/hits/seen", { ids: hits.map((h) => h.id) });
    expect(from(s.hits)).toEqual([[a.ids.Dee, 2]]);
    // Saying so again, as another device of theirs would, changes nothing.
    expect(from((await a.Ben.post("/api/hits/seen", { ids: hits.map((h) => h.id) })).hits)).toEqual([[a.ids.Dee, 2]]);
  });
  it("tells nobody else, and sends no message", async () => {
    const a = await setup();
    const s = await a.Ana.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 3 });
    for (const x of [s, await a.Cam.state(), await a.Dee.state()]) expect(x.hits).toEqual([]);
    expect(a.db.prepare("SELECT COUNT(*) AS n FROM notices").get()).toEqual({ n: 0 });
    const { hits } = await a.Ben.state();
    await a.Cam.post("/api/hits/seen", { ids: hits.map((h) => h.id) });
    expect((await a.Ben.state()).hits).toEqual(hits);
  });
  it("stops at a handful, however many people throw", async () => {
    const a = await setup();
    await a.Ana.post(`/api/people/${a.ids.Ben}/hit`, { pieces: MOST_WAITING - 2 });
    await a.Cam.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 5 });
    await a.Dee.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 5 });
    expect(from((await a.Ben.state()).hits)).toEqual([[a.ids.Ana, MOST_WAITING - 2], [a.ids.Cam, 2]]);
  });
  it("is refused at yourself, at someone in another group, and in amounts that make no sense", async () => {
    const a = await setup();
    expect(await a.Ana.no(`/api/people/${a.ids.Ana}/hit`, { pieces: 1 })).toContain("someone else");
    for (const pieces of [0, -1, 1.5, MOST_WAITING + 1, "3", null]) expect(await a.Ana.no(`/api/people/${a.ids.Ben}/hit`, { pieces })).toContain("between 1 and");
    await a.Ana.post("/api/hits/seen", { ids: "all" });
    const x = a.device();
    await x.post("/api/groups", { setup: "letmein", email: "xan@example.com", emailCode: await a.codeFor(x, "xan@example.com", { setup: "letmein" }), name: "Xan", box: 0, tz: "Europe/London" });
    expect((await x.call("POST", `/api/people/${a.ids.Ben}/hit`, { pieces: 1 })).status).toBe(404);
    expect((await a.device().call("POST", `/api/people/${a.ids.Ben}/hit`, { pieces: 1 })).status).toBe(401);
    expect((await a.Ben.state()).hits).toEqual([]);
  });
  it("goes when whoever threw it leaves the group", async () => {
    const a = await setup();
    await a.Dee.post(`/api/people/${a.ids.Ben}/hit`, { pieces: 3 });
    await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect((await a.Ben.state()).hits).toEqual([]);
  });
});
