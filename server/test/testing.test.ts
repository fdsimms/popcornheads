import { afterEach, describe, expect, it } from "vitest";
import { DEMO_COOKIE } from "../src/app.ts";
import { createDemo } from "../src/demo.ts";
import { getPeople } from "../src/rows.ts";
import type { State } from "../../shared/types.ts";
import { WEB, setup } from "./helpers.ts";

const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach((close) => close()));

async function demo(testing: boolean) {
  const a = await setup();
  const d = createDemo({ sources: a.sources, webUrl: WEB, now: a.now }, getPeople(a.db, a.group)[0], { tz: "America/New_York", own_countdown: 0 }, testing);
  open.push(() => d.stop());
  const headers = { Cookie: `${DEMO_COOKIE}=${d.key}`, "Content-Type": "application/json" };
  const state = async () => (await (await d.app.request("/api/state", { headers })).json()) as State;
  const post = (body: unknown) => d.app.request("/api/test", { method: "POST", headers, body: JSON.stringify(body) });
  return { ...a, state, post };
}

describe("the developer's Test panel", () => {
  it("puts on any show, as far in as is wanted", async () => {
    const a = await demo(true);
    const emily = { name: "Emily in Paris", season: 5 };
    expect((await a.post({ ...emily, watched: 11 })).status).toBe(200);
    expect((await a.state()).scenery!.backgrounds).toEqual(["apartment", "venice"]);
    // Going back hides what's from an episode that hasn't been seen.
    await a.post({ ...emily, watched: 0 });
    expect((await a.state()).scenery!.backgrounds).toEqual(["apartment"]);
    await a.post({ name: "Outlast: The Jungle", season: 1, watched: 3 });
    expect((await a.state()).scenery!.background).not.toBe("apartment");
  });
  it("sets the light until it's given back to the clock", async () => {
    const a = await demo(true);
    await a.post({ name: "Emily in Paris", season: 5, watched: 0 });
    await a.post({ light: "night" });
    expect((await a.state()).light).toBe("night");
    await a.post({ light: null });
    expect((await a.state()).testing!.light).toBeNull();
  });
  it("refuses what makes no sense", async () => {
    const a = await demo(true);
    for (const b of [{ name: "Heat", season: 1, watched: 0 }, { name: "Emily in Paris", season: 0, watched: 0 }, { name: "Emily in Paris", season: 1, watched: 12 }, { light: "noon" }]) expect((await a.post(b)).status).toBe(400);
  });
  it("isn't there for anyone else, or in the real group", async () => {
    const a = await demo(false);
    expect((await a.state()).testing).toBeUndefined();
    expect((await a.post({ light: "night" })).status).toBe(404);
    expect((await a.Ana.state()).testing).toBeUndefined();
  });
});
