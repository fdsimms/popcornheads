import { expect, it, vi } from "vitest";
import { setup } from "./helpers.ts";

it("writes down why a page couldn't be drawn, from anyone, and only so often", async () => {
  const a = await setup();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const x = a.device();
  await x.post("/api/broken", { words: `TypeError: no\nAna said hello ${"x".repeat(5000)}`, where: 7, page: "/vote" });
  const [what, said] = log.mock.calls[0] as [string, string];
  expect(what).toBe("A page couldn't be drawn:");
  // All on one line, so it can't look like anything else in the log.
  expect(said).not.toContain("\n");
  expect(JSON.parse(said)).toMatchObject({ page: "/vote", where: "" });
  expect(said.length).toBeLessThan(2200);
  for (let i = 0; i < 30; i++) await x.post("/api/broken", {});
  expect(log).toHaveBeenCalledTimes(20);
  log.mockRestore();
});
