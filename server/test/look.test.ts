import { describe, expect, it } from "vitest";
import { encode } from "jpeg-js";
import { contrast, hexToLch, lchToHex } from "../../shared/color.ts";
import { type Colors, look, standIn } from "../../shared/look.ts";
import { colorsFrom, readColors } from "../src/pictures.ts";
import { setup } from "./helpers.ts";

const MANY: Colors[] = [["#ffffff", null], ["#000000", null], ["#808080", "#c81010"], ["#f5f5f0", "#2040a0"]];
for (let h = 0; h < 360; h += 15) for (const l of [0.12, 0.3, 0.5, 0.65, 0.8, 0.93]) for (const c of [0.02, 0.07, 0.14, 0.22]) MANY.push([lchToHex({ l, c, h }), c > 0.1 ? null : lchToHex({ l: 0.6, c: 0.18, h: (h * 7) % 360 })]);

describe("a page in its picture's colors", () => {
  it("can always be read", () => {
    for (const colors of [...MANY, ...Array.from({ length: 60 }, (_, i) => standIn(`Show ${i}`))]) {
      const x = look(colors);
      const at = `${colors} ${JSON.stringify(x)}`;
      expect(contrast(x.ink, x.page), at).toBeGreaterThan(6);
      expect(contrast(x.ink, x.soft), at).toBeGreaterThan(4.5);
      expect(contrast(x.ink, x.well), at).toBeGreaterThan(4.5);
      expect(contrast(x.title, x.page), at).toBeGreaterThan(6.9);
      expect(contrast(x.title, x.soft), at).toBeGreaterThan(4.5);
      expect(contrast(x.title, x.shade), at).toBeGreaterThan(1.8);
      expect(contrast(x.onMain, x.main), at).toBeGreaterThan(4.5);
    }
  });
  it("is always the same for something with no picture", () => {
    expect(standIn("Foxglove")).toEqual(standIn("foxglove"));
    expect(new Set(["Moss", "Overcooked", "Portal 2", "Hades", "It Takes Two", "Valheim"].map((n) => standIn(n)[0])).size).toBeGreaterThan(2);
  });
  it("takes the big colorful part of a picture, not the black around it", () => {
    const [main, accent] = colorsFrom([{ hex: "#050505", share: 0.5 }, { hex: "#1d5fbf", share: 0.35 }, { hex: "#e8a020", share: 0.1 }, { hex: "#eeeeee", share: 0.05 }]);
    expect([main, accent]).toEqual(["#1d5fbf", "#e8a020"]);
    expect(colorsFrom([{ hex: "#111111", share: 0.7 }, { hex: "#dddddd", share: 0.3 }])).toEqual(["#111111", null]);
  });
});

describe("reading a picture", () => {
  const red = () => {
    const data = new Uint8Array(40 * 60 * 4);
    for (let i = 0; i < data.length; i += 4) data.set([180, 30, 40, 255], i);
    return new Uint8Array(encode({ width: 40, height: 60, data }, 90).data);
  };
  it("reads a JPEG, and gives up on anything else", () => {
    const [main, accent] = readColors(red())!;
    expect(hexToLch(main).h).toBeGreaterThan(10);
    expect(hexToLch(main).h).toBeLessThan(35);
    expect(accent).toBeNull();
    expect(readColors(new Uint8Array([1, 2, 3]))).toBeNull();
  });
  it("happens as something is added, and doesn't stop it from being added", async () => {
    const a = await setup();
    const art = "https://static.tvmaze.com/uploads/red.jpg";
    a.sources.pictures.set(art, red());
    const add = (name: string, sourceId: string, picture: string) => a.Ana.post("/api/titles", { kind: "show", name, season: 1, episodes: 8, source: "tvmaze", sourceId, art: picture });
    expect((await add("Moss", "1", art)).shelf[0].colors).toEqual([expect.stringMatching(/^#[0-9a-f]{6}$/), null]);
    // One that isn't there is only asked for once.
    expect((await add("Quarry", "2", "https://static.tvmaze.com/uploads/gone.jpg")).shelf[0].colors).toBeNull();
    a.sources.down = true;
    expect((await add("Low Tide", "3", "https://static.tvmaze.com/uploads/later.jpg")).shelf[0]).toMatchObject({ name: "Low Tide", colors: null });
    expect(a.db.prepare("SELECT url, colors <> '' AS ok FROM pictures ORDER BY ok DESC").all()).toEqual([{ url: art, ok: 1 }, { url: "https://static.tvmaze.com/uploads/gone.jpg", ok: 0 }]);
  });
});
