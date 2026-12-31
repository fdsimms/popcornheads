import { describe, expect, it } from "vitest";
import { type Stuck, FULL, KINDS, MOST, STICKERS, hitBy, pictureOf, readStuck, settled, stickerFor, turned } from "../../shared/stickers.ts";
import { onNow, setup } from "./helpers.ts";
import { DYES, artOf } from "../../web/src/stickers.ts";

const PICTURE = "https://static.tvmaze.com/uploads/images/original_untouched/1/1.jpg";
const stuck = (n: number, more: Partial<Record<keyof Stuck, unknown>> = {}) => ({ id: `sticker-${n}`, sticker: "mustache", color: "black", x: 0.5, y: 0.25, wide: 0.08, turn: 0, flip: false, ...more });

describe("stickers on a show's picture", () => {
  const on = async (more = {}) => {
    const a = await setup();
    const s = await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 1, episodes: 8, to: "now", ...more });
    const title = s.now!.id;
    a.db.prepare("UPDATE titles SET wide = ? WHERE id = ?").run(PICTURE, title);
    return { ...a, title };
  };

  it("go on for everyone, say who put them there, and anyone can change or remove them", async () => {
    const a = await on(), { title } = a, ana = await onNow(a.Ana);
    await ana.sent();
    const told = a.told("Ana");
    const s = await a.Ben.post("/api/stickers", { title, add: stuck(1) });
    expect(s.stickers).toEqual({ [PICTURE]: [{ ...stuck(1), by: a.ids.Ben }] });
    // Everyone who has Now open looks again, and nobody gets a message.
    expect(await ana.sent()).toEqual([{ by: a.ids.Ben, thrown: [], dressed: true, saved: null }]);
    expect(a.told("Ana")).toEqual(told);
    await a.Cam.post("/api/stickers", { title, add: stuck(2, { sticker: "crab", color: "red" }) });
    await a.Ana.post("/api/stickers", { title, change: stuck(1, { x: 0.7, turn: 190, flip: true, color: "gray" }) });
    const both = [{ ...stuck(1, { x: 0.7, turn: -170, flip: true, color: "gray" }), by: a.ids.Ben }, { ...stuck(2, { sticker: "crab", color: "" }), by: a.ids.Cam }];
    expect((await a.Dee.state()).stickers[PICTURE]).toEqual(both);
    expect((await a.Dee.post("/api/stickers", { title, take: "sticker-1" })).stickers[PICTURE]).toEqual(both.slice(1));
    await ana.close();
  });
  it("are the same for every season, because the picture is", async () => {
    const a = await on();
    await a.Ben.post("/api/stickers", { title: a.title, add: stuck(1) });
    const next = (await a.Ana.post("/api/titles", { kind: "show", name: "Low Tide", season: 2, episodes: 8, to: "shelf" })).shelf[0].id;
    a.db.prepare("UPDATE titles SET wide = ? WHERE id = ?").run(PICTURE, next);
    await a.Cam.post("/api/stickers", { title: next, change: stuck(1, { x: 0.1 }) });
    expect((await a.Ana.state()).stickers).toEqual({ [PICTURE]: [{ ...stuck(1, { x: 0.1 }), by: a.ids.Ben }] });
  });
  it("can be put back once they're removed, where they were and from whoever put them there", async () => {
    const a = await on(), { title } = a;
    for (const n of [1, 2]) await a.Ben.post("/api/stickers", { title, add: stuck(n) });
    await a.Ana.post("/api/stickers", { title, take: "sticker-1" });
    // Taking away what's already gone is fine. Moving it isn't: it would come back.
    await a.Cam.post("/api/stickers", { title, take: "sticker-1" });
    expect(await a.Cam.no("/api/stickers", { title, change: stuck(1) })).toBe("Somebody has removed that sticker.");
    const s = await a.Ana.post("/api/stickers", { title, back: "sticker-1" });
    expect(s.stickers[PICTURE].map((x) => [x.id, x.by])).toEqual([["sticker-1", a.ids.Ben], ["sticker-2", a.ids.Ben]]);
    // After a day there's nothing left of one.
    await a.Ana.post("/api/stickers", { title, take: "sticker-1" });
    a.go(new Date(a.now().getTime() + 25 * 60 * 60_000).toISOString());
    expect(await a.Ana.no("/api/stickers", { title, back: "sticker-1" })).toBe("Somebody has removed that sticker.");
    expect(a.db.prepare("SELECT id FROM stickers").all()).toHaveLength(2);
    await a.Ana.post("/api/stickers", { title, take: "nothing" });
    expect(a.db.prepare("SELECT id FROM stickers").all()).toHaveLength(1);
  });
  it("fill a picture up", async () => {
    const a = await on(), { title } = a;
    for (let n = 0; n < MOST; n++) await a.Ben.post("/api/stickers", { title, add: stuck(n) });
    expect(await a.Ben.no("/api/stickers", { title, add: stuck(99) })).toBe(FULL);
    // One that was sent twice, because the first answer never came, is still one.
    expect((await a.Ben.post("/api/stickers", { title, add: stuck(3) })).stickers[PICTURE]).toHaveLength(MOST);
    await a.Ben.post("/api/stickers", { title, take: "sticker-3" });
    await a.Ben.post("/api/stickers", { title, add: stuck(99) });
    expect(await a.Ben.no("/api/stickers", { title, back: "sticker-3" })).toBe(FULL);
  });
  it("are only for a show's own picture", async () => {
    const a = await on();
    const add = (title: unknown) => a.Ben.no("/api/stickers", { title, add: stuck(1) });
    a.db.prepare("UPDATE titles SET wide = NULL WHERE id = ?").run(a.title);
    expect(await add(a.title)).toBe("There's no picture to put stickers on.");
    // Whether it's allowed on a movie's or a game's isn't clear.
    a.db.prepare("UPDATE titles SET wide = ?, kind = 'movie' WHERE id = ?").run(PICTURE, a.title);
    expect(await add(a.title)).toBe("There's no picture to put stickers on.");
    expect(await add("nothing")).toBe("That isn't here anymore.");
    expect(await add(undefined)).toBe("That isn't here anymore.");
    const of = (kind: "show" | "movie" | "game", wide: string | null, art: string | null = null) => pictureOf({ kind, wide, art });
    expect([of("show", PICTURE), of("movie", PICTURE), of("game", PICTURE), of("show", null), pictureOf(null)]).toEqual([PICTURE, null, null, null, null]);
    // With no wide one, it's the tall one, as sharp as it's shown, and only from TVmaze.
    const tall = "https://static.tvmaze.com/uploads/images/medium_portrait/1/2.jpg", sharper = tall.replace("medium_portrait", "original_untouched");
    expect([of("show", null, tall), of("show", PICTURE, tall), of("movie", null, tall), of("show", null, "https://image.tmdb.org/t/p/w342/a.jpg")]).toEqual([sharper, PICTURE, null, null]);
  });
  it("stay when whoever put them there leaves", async () => {
    const a = await on();
    await a.Dee.post("/api/stickers", { title: a.title, add: stuck(1) });
    await a.Ana.post(`/api/people/${a.ids.Dee}/remove`);
    expect((await a.Ana.state()).stickers[PICTURE]).toEqual([{ ...stuck(1), by: null }]);
  });
});

describe("one sticker", () => {
  it("is read, kept on the picture and kept to a size, or refused", () => {
    expect(readStuck(stuck(1, { x: 4, y: -1, wide: 3, turn: 725.04, color: "purple" }))).toEqual(stuck(1, { x: 1, y: 0, wide: 0.56, turn: 5, color: "black" }));
    for (const wrong of [null, "crab", { ...stuck(1), id: "a b" }, stuck(1, { sticker: "photo" }), stuck(1, { x: "1" }), stuck(1, { y: NaN }), stuck(1, { wide: undefined }), stuck(1, { turn: Infinity }), stuck(1, { flip: 1 })]) expect(readStuck(wrong)).toBeNull();
    expect([0, 15, 180, 190, -190, 540].map(turned)).toEqual([0, 15, -180, -170, 170, -180]);
    expect(settled({ ...readStuck(stuck(1))!, wide: 0 }).wide).toBe(0.022);
  });
  it("has a name, a kind and a size of its own", () => {
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(STICKERS.length);
    expect(STICKERS.filter((s) => !s.name || !(s.wide > 0) || !KINDS.some((k) => k.id === s.kind))).toEqual([]);
    expect(KINDS.filter((k) => !STICKERS.some((s) => s.kind === k.id))).toEqual([]);
    expect(stickerFor("mustache")!.colors.map((c) => c.name)).toEqual(["Black", "Brown", "Ginger", "Blond", "Gray"]);
    expect([stickerFor("goatee")!.colors, stickerFor("crab")!.colors, stickerFor("party")!.colors.length]).toEqual([[], [], 7]);
  });
  it("is drawn in every color it comes in, with no style of its own", () => {
    for (const s of STICKERS) for (const c of s.colors.length ? s.colors : [{ id: "" }]) {
      expect([s.id, artOf(s.id, c.id)]).toEqual([s.id, expect.stringMatching(/^<(?!.*(style=|undefined|NaN)).+>$/s)]);
      if (c.id) expect(DYES[c.id]).toMatch(/^#/);
    }
    expect(artOf("not drawn yet", "")).toBe(null);
  });
  it("is hit where it is, as big as a finger at least, and the nearest one of several", () => {
    const s = (n: number, more = {}) => readStuck(stuck(n, more))!, tall = () => 0.25, shape = 16 / 9;
    const hit = (list: Stuck[], x: number, y: number, held: string | null = null) => hitBy(list, { x, y }, { least: 0.03, shape, tall, held })?.id ?? null;
    const at = 0.25 / shape;
    const one = s(1, { wide: 0.2 });
    // It's 0.2 by 0.05 of the picture's width, so a finger reaches a bit past it up and down, and not to the sides.
    expect([hit([one], 0.5, at), hit([one], 0.59, at), hit([one], 0.61, at), hit([one], 0.5, at + 0.029), hit([one], 0.5, at + 0.031)]).toEqual(["sticker-1", "sticker-1", null, "sticker-1", null]);
    // Turned on its side, it's the other way around.
    expect([hit([{ ...one, turn: 90 }], 0.59, at), hit([{ ...one, turn: 90 }], 0.5, at + 0.09)]).toEqual([null, "sticker-1"]);
    const two = [s(1, { x: 0.5 }), s(2, { x: 0.53 })];
    expect([hit(two, 0.505, at), hit(two, 0.525, at), hit(two, 0.525, at, "sticker-1"), hit([s(1), s(2)], 0.5, at)]).toEqual(["sticker-1", "sticker-2", "sticker-1", "sticker-2"]);
  });
});
