import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LASTS, type ThingId } from "../../shared/scenery.ts";
import { posesOf } from "../../shared/stir.ts";

// What moves in the scenery when it's tapped (shared/stir.ts).

const css = readFileSync(new URL("../../web/src/styles.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\([^()]*\)/g, "");
/** Every selector that's a class by itself, so it's for anything on the page that has it. */
const alone = new Set(css.split(/[{};]/).flatMap((s) => s.split(",")).map((s) => s.trim()).filter((s) => /^\.[\w-]+$/.test(s)).map((s) => s.slice(1)));

describe("what moves in the scenery", () => {
  it("has no part whose name the page uses for something else", () => {
    // A part's name is its class. The sofa's shoe was `lost`, which is the chat's "Connecting" bubble, so it had that one's place on the page and its border.
    expect([...alone]).toEqual(expect.arrayContaining(["lost", "wobbles", "rows"]));
    const parts = Object.keys(LASTS).filter((id) => id !== "rain").flatMap((id) => posesOf(id as ThingId, null).map(([part]) => `${id}: ${part}`));
    expect(parts.length).toBeGreaterThan(40);
    expect(parts.filter((p) => alone.has(p.split(": ")[1]))).toEqual([]);
  });
});
