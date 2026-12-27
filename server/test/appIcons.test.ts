import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ICONS, iconName, iconOf } from "../../web/src/appIcons.ts";
import { BOXES } from "../../shared/boxes.ts";
import { type Outfit, PARTS, SHOWS, choicesOf, offered, plainOutfit, surpriseOutfit } from "../../shared/outfit.ts";

const names = ICONS.map(iconName);
const shows = SHOWS.map((s) => s.id);

describe("the iPhone app's icons", () => {
  it("are all drawn, at both sizes, and nothing else is", () => {
    // If this fails, run `npm run draw` in phone/. The new ones are on phones once there's a new build.
    expect(readdirSync(new URL("../../phone/icons", import.meta.url)).sort()).toEqual(names.flatMap((name) => [`${name}@2x.png`, `${name}@3x.png`]).sort());
  });
  it("are drawn from how everything looks now", async () => {
    // If this fails, a box or a hat looks different than when they were drawn. Run `npm run draw` in phone/.
    globalThis.matchMedia ??= (() => ({ matches: false, addEventListener() {} })) as unknown as typeof matchMedia;
    // React warns about every box that its effects don't run here.
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { HomeIcon } = await import("../../web/src/icon.tsx");
    const now = createHash("sha256");
    for (const of of ICONS) now.update(renderToStaticMarkup(createElement(HomeIcon, { of })));
    vi.restoreAllMocks();
    expect(now.digest("hex")).toBe(readFileSync(new URL("../../phone/icons.sha256", import.meta.url), "utf8").trim());
  });
  it("have a name each, which Xcode and iOS take", () => {
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[a-z0-9-]+$/);
  });
  it("show the color and hat of anybody's box", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1000; i++) {
      const box = i % BOXES.length, outfit = surpriseOutfit(shows, random), icon = iconOf({ box, outfit });
      expect(names).toContain(iconName(icon));
      expect(icon.box).toBe(box);
      expect(icon.outfit.hat).toBe(outfit.hat);
    }
  });
  it("are there for every hat that can be picked, in every color it comes in", () => {
    for (const { id: hat } of offered("hat", [], shows)) for (const { id: tint } of PARTS.tint) expect(names).toContain(iconName({ box: 0, outfit: { ...plainOutfit(0), hat, tint } as Outfit }));
  });
  it("leave a hat off that's put away", () => {
    const away = choicesOf("hat").filter((c) => c.away);
    expect(away.length).toBeGreaterThan(0);
    for (const { id } of away) expect(iconName(iconOf({ box: 3, outfit: { ...plainOutfit(3), hat: id } as Outfit }))).toBe("box3");
  });
});
