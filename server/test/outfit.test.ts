import { describe, expect, it } from "vitest";
import { BOXES, GUEST_BOX, boxColor } from "../../shared/boxes.ts";
import { contrast, hexToLch, shadesIn } from "../../shared/color.ts";
import { HAIR, MOST_SAVED, type Outfit, PARTS, type Part, SHOWS, type ShowId, choicesOf, HAIRY, firstOutfit, hairOf, justPicking, offered, offeredBySet, plainOutfit, prizeOf, prizesOn, raisedBy, readAnswer, savedOutfit, setFor, setsOut, showFor, surpriseOutfit } from "../../shared/outfit.ts";
import { crabsOn } from "../../shared/crabs.ts";
import { fullHeap } from "../../shared/pile.ts";
import { front } from "../../web/src/bodies.ts";
import { BOX, underOf, CREAM, DARK, halfArt, inkOf, looseArt, mix, outlineOf, pen, scaleOf, solid, turn } from "../../web/src/draw.ts";
import * as loveisblind from "../../web/src/loveisblind.ts";
import * as magnolia from "../../web/src/magnolia.ts";
import * as outlast from "../../web/src/outlast.ts";
import * as paris from "../../web/src/paris.ts";
import { CLOTHES, EYES, GLASSES, HATS, INKED, MOUTHS, PRINTS, TITLES, dress, dyeOn, hatAlone, inkOn } from "../../web/src/parts.ts";
import type { JoinView } from "../../shared/types.ts";
import { setup } from "./helpers.ts";

const parts = Object.keys(PARTS) as Part[];
/** Every show's things, as if they'd all been on. */
const sets = SHOWS.map((show) => show.id);
const outfitOf = async (a: Awaited<ReturnType<typeof setup>>, name: string) => (await a.Ana.state()).people.find((p) => p.name === name)!;

describe("what a box wears", () => {
  it("is a surprise when you join, in a color nobody has, until you change it", async () => {
    const a = await setup();
    const eve = await a.joinAs(a.code, { name: "Eve" });
    const { box, outfit } = await outfitOf(a, "Eve");
    expect([4, 5, 6, 7]).toContain(box);
    expect(Object.keys(outfit).sort()).toEqual([...parts].sort());
    const worn: Outfit = { ...plainOutfit(0), hat: "tree-frog", hand: "flare-gun" };
    await eve.post("/api/me", { box: 7, outfit: worn });
    expect(await outfitOf(a, "Eve")).toMatchObject({ box: 7, outfit: worn });
    // Saving a new name leaves it on.
    await eve.post("/api/me", { name: "Evie" });
    expect((await outfitOf(a, "Evie")).outfit).toEqual(worn);
    // Two people can wear the same thing. Only the color is theirs alone.
    await a.Ben.post("/api/me", { outfit: worn });
    expect((await outfitOf(a, "Ben")).outfit).toEqual(worn);
  });
  it("is only ever something that can be drawn", async () => {
    const a = await setup();
    const good = plainOutfit(1);
    const before = (await outfitOf(a, "Ben")).outfit;
    for (const outfit of [null, "hat", [], {}, { ...good, hat: "<svg>" }, { ...good, hat: undefined }, { ...good, hat: "constructor" }, { ...good, eyes: 3 }])
      expect(await a.Ben.no("/api/me", { outfit })).toContain("isn't in this version of the app");
    expect((await outfitOf(a, "Ben")).outfit).toEqual(before);
    // Anything else sent along isn't kept.
    await a.Ben.post("/api/me", { outfit: { ...good, cape: "x" } });
    expect((await outfitOf(a, "Ben")).outfit).toEqual(good);
  });
  it("goes on for someone who joined before there was anything to wear, or whose hat is gone since", async () => {
    const a = await setup();
    a.db.prepare("UPDATE people SET outfit = '' WHERE id = ?").run(a.ids.Ben);
    expect((await outfitOf(a, "Ben")).outfit).toEqual(plainOutfit(1));
    expect(savedOutfit(JSON.stringify({ ...plainOutfit(1), hat: "long-gone", hand: "soda" }), 1)).toEqual({ ...plainOutfit(1), hand: "soda" });
  });
  it("keeps the clothes of someone who put them on when they were in the same list as patterns", async () => {
    const a = await setup();
    const { ink, clothes, ...before } = plainOutfit(1);
    const old = (print: string) => JSON.stringify({ ...before, print });
    a.db.prepare("UPDATE people SET outfit = ? WHERE id = ?").run(old("safari-vest"), a.ids.Ben);
    expect((await outfitOf(a, "Ben")).outfit).toEqual({ ...plainOutfit(1), print: "plain", clothes: "safari-vest" });
    // A pattern from then stays as it was, in white, with nothing over it.
    expect(savedOutfit(old("dots"), 1)).toEqual({ ...plainOutfit(1), print: "dots", ink, clothes });
  });
});

describe("saved outfits", () => {
  const frog: Outfit = { ...plainOutfit(0), hat: "tree-frog" }, wizard: Outfit = { ...plainOutfit(0), hat: "wizard" };
  it("are kept newest first until they're removed, and don't change what's on", async () => {
    const a = await setup();
    const { outfit } = await outfitOf(a, "Ana");
    expect((await a.Ana.state()).me.outfits).toEqual([]);
    await a.Ana.post("/api/me/outfits", { outfit: frog });
    let { me } = await a.Ana.post("/api/me/outfits", { outfit: wizard });
    expect(me.outfits.map((o) => o.outfit)).toEqual([wizard, frog]);
    // Tapping twice, or on two devices, doesn't keep it twice.
    ({ me } = await a.Ana.post("/api/me/outfits", { outfit: frog }));
    expect(me.outfits.map((o) => o.outfit)).toEqual([wizard, frog]);
    expect((await outfitOf(a, "Ana")).outfit).toEqual(outfit);
    ({ me } = await a.Ana.post(`/api/me/outfits/${me.outfits[0].id}/remove`));
    expect(me.outfits.map((o) => o.outfit)).toEqual([frog]);
  });
  it("are only for whoever saved them", async () => {
    const a = await setup();
    const { me } = await a.Ana.post("/api/me/outfits", { outfit: frog });
    const { id } = me.outfits[0];
    const ben = await a.Ben.state();
    expect(ben.me.outfits).toEqual([]);
    expect(JSON.stringify(ben)).not.toContain(id);
    await a.Ben.post(`/api/me/outfits/${id}/remove`);
    expect((await a.Ana.state()).me.outfits).toEqual([{ id, outfit: frog }]);
    // And they go when that person does.
    await a.Ben.post(`/api/people/${a.ids.Ana}/remove`);
    expect(a.db.prepare("SELECT * FROM outfits").all()).toEqual([]);
  });
  it("are only ever something that can be drawn, and only so many", async () => {
    const a = await setup();
    expect(await a.Ana.no("/api/me/outfits", { outfit: { ...frog, hat: "<svg>" } })).toContain("isn't in this version of the app");
    expect(await a.Ana.no("/api/me/outfits")).toContain("isn't in this version of the app");
    const lots = choicesOf("hat").flatMap(({ id }) => ["soda", "pizza"].map((hand) => ({ ...frog, hat: id, hand }) as Outfit));
    for (const outfit of lots.slice(0, MOST_SAVED)) await a.Ana.post("/api/me/outfits", { outfit });
    expect(await a.Ana.no("/api/me/outfits", { outfit: lots[MOST_SAVED] })).toContain("Remove one");
    // One that's there already isn't one more.
    expect((await a.Ana.post("/api/me/outfits", { outfit: lots[0] })).me.outfits).toHaveLength(MOST_SAVED);
    // Something that's gone since is left off, like on the box itself.
    a.db.prepare("UPDATE outfits SET outfit = ?").run(JSON.stringify({ ...frog, hat: "long-gone" }));
    expect((await a.Ana.state()).me.outfits[0].outfit).toEqual({ ...frog, hat: "none" });
  });
});

/** Everything a box is drawn from, in each answer. */
const all = (box: number, outfit: Outfit) =>
  (["in", "wait", "out"] as const).map((mood) => {
    const { hat, ...rest } = dress({ box, outfit }, mood), heap = fullHeap(hairOf(outfit), mood, outfit.body);
    const on = (...now: Parameters<typeof hat>) => { const { svg, at = "" } = hat(...now); return `${at}\n${svg}`; };
    // The eyes, the glasses and the mouth change with what's going on, so the box draws them by themselves. Looking ahead, and off to a side.
    const looks = [[0, 0], [0.6, -0.9]].map(([x, y]) => { const face = { mood, x, y, skin: rest.skin }; return EYES[outfit.eyes](face, false) + EYES[outfit.eyes](face, true) + GLASSES[outfit.glasses](face); });
    // With all of its popcorn, some of it, and none.
    return [...Object.values(rest), ...looks, MOUTHS[outfit.mouth](mood), on(0, heap, 0), on(12, heap.slice(4), -9.5), on(12, [], 0)].join("\n");
  });

const okay = (svg: string, what: string) => {
  expect(svg, what).not.toMatch(/undefined|NaN|null|\[object/);
  // The server's rules for the page don't allow a style written into the drawing, so it would only be left out there.
  expect(svg, what).not.toMatch(/\sstyle=/);
  // Every group that's opened is closed, or the rest of the box goes with it.
  expect((svg.match(/<g[\s>]/g) ?? []).length, what).toBe((svg.match(/<\/g>/g) ?? []).length);
};

describe("drawing it", () => {
  const named = (svg: string) => svg.match(/<g class="[^"]*"/g) ?? [];
  const fine = (svg: string, what: string) => {
    okay(svg, what);
    // Its outline is all one color, and has everything in it that moves by its name, or part of it would stay behind when the rest goes.
    const outline = outlineOf(svg, 3);
    okay(outline, what);
    expect(new Set(outline.match(/="#[^"]*"/g) ?? [`="${CREAM}"`]), what).toEqual(new Set([`="${CREAM}"`]));
    expect(outline, what).not.toMatch(/clip-path/);
    expect(named(outline), what).toEqual(named(svg));
  };
  it("works for every part, on every answer and every body", () => {
    for (const { id: body } of PARTS.body)
      for (const part of parts)
        for (const { id } of choicesOf(part))
          for (const svg of all(1, { ...plainOutfit(1), body, [part]: id })) fine(svg, `${body}, ${part}: ${id}`);
  });
  it("shows a pattern in every color, on every box", () => {
    for (const box of [GUEST_BOX, ...BOXES.keys()])
      for (const { id } of PARTS.ink) {
        const color = inkOn(id, box);
        expect(color.toLowerCase(), `${id} on ${box}`).not.toBe(boxColor(box).toLowerCase());
        expect(dress({ box, outfit: { ...plainOutfit(0), print: "dots", ink: id } }, "in").front).toContain(`fill="${color}"`);
      }
    // Only the ones that change with it are offered a color.
    for (const { id } of PARTS.print) expect(PRINTS[id]("#123456", "box").includes("#123456"), id).toBe(INKED.has(id));
  });
  it("shows the pattern under what's worn over it", () => {
    const { front } = dress({ box: 1, outfit: { ...plainOutfit(1), print: "dots", ink: "red", clothes: "safari-vest" } }, "in");
    expect(front.indexOf(inkOn("red", 1))).toBeGreaterThan(-1);
    const { draw, own } = CLOTHES["safari-vest"];
    expect(front.indexOf(inkOn("red", 1))).toBeLessThan(front.indexOf(draw(...own).slice(0, 40)));
  });
  it("shows everything there is to wear in every color, on every box", () => {
    for (const box of [GUEST_BOX, ...BOXES.keys()])
      for (const { id: clothes } of PARTS.clothes.filter(({ id }) => id !== "none"))
        for (const { id: dye } of PARTS.dye) {
          const what = `${dye} ${clothes} on ${box}`, color = dyeOn(dye, clothes, box), { front, back } = dress({ box, outfit: { ...plainOutfit(0), print: "plain", clothes, dye } }, "in");
          okay(front + back, what);
          expect(front, what).toContain(color);
          expect(color.toLowerCase(), what).not.toBe(boxColor(box).toLowerCase());
        }
  });
  it("leaves clothes as they were until a color is picked", () => {
    const { front } = dress({ box: 1, outfit: { ...plainOutfit(1), clothes: "pajamas" } }, "in");
    for (const color of ["#8FB8E8", "#B9D4F2", "#3F5F93"]) expect(front).toContain(color);
    // What's saved from before there were colors has none in it.
    const { dye, ...before } = { ...plainOutfit(1), clothes: "pajamas" };
    expect(savedOutfit(JSON.stringify(before), 1)).toEqual({ ...before, dye: "own" });
  });
  it("keeps a collar lighter and a belt darker than the rest, in any color", () => {
    const { own } = CLOTHES.bathrobe, light = (hex: string) => hexToLch(hex).l;
    for (const { color } of BOXES) {
      const [cloth, collar, belt] = shadesIn(color, own);
      expect(cloth).toBe(color);
      expect(light(collar)).toBeGreaterThan(light(cloth));
      expect(light(belt)).toBeLessThan(light(cloth));
    }
  });
  it("keeps what's drawn on cloth in sight, whatever color it is", () => {
    for (const clothes of ["hoodie", "sweater", "pajamas", "striped-shirt"] as const)
      for (const box of [GUEST_BOX, 1]) {
        const cloth = dyeOn("white", clothes, box), { front } = dress({ box, outfit: { ...plainOutfit(1), print: "plain", clothes, dye: "white" } }, "in");
        expect(front, `${clothes} on ${box}`).toContain(mix(cloth, DARK, 0.3));
      }
  });
  it("goes as far past everything in its outline, whatever size it's drawn at", () => {
    const wide = (svg: string) => [...outlineOf(svg, 3).matchAll(/stroke-width="([^"]*)"/g)].map(([, w]) => Number(w));
    expect(wide(solid("M0 0H9", "#ff0000", 2) + pen("M0 0H9", 1))).toEqual([8, 7]);
    // At half the size it takes twice as much, and what comes after is as it was.
    expect(wide(turn("translate(4 4) scale(.5)", turn("scale(-1 1)", pen("M0 0H9", 1))) + pen("M0 0H9", 1))).toEqual([13, 7]);
    expect(["", "translate(3 4) rotate(9)", "scale(-2)", "translate(1 1) scale(.5 2)"].map((at) => scaleOf(at))).toEqual([1, 1, 2, 1]);
    // What's on the front of a box is cut to it, so only the front has one.
    expect(wide(front("#ff0000", turn("scale(2)", pen("M0 0H9", 1)), "box"))).toEqual([6, 9]);
  });
  it("leaves room for the outline of half a piece", () => {
    for (const popped of [true, false]) for (const half of [-1, 1] as const) fine(halfArt(popped, "butter", 0, half), `half ${half}`);
    expect(outlineOf(halfArt(true, "butter", 0, -1), 2)).toContain('<svg x="-15" y="-15" width="19.5" height="30" viewBox="-15 -15 19.5 30">');
    fine(looseArt("rainbow", 3), "loose");
  });
  it("draws every crab there can be", () => {
    for (const mood of ["in", "wait", "out"] as const)
      for (const c of crabsOn({ body: "box", print: "crabs", face: "crabs", hat: "crabs", shape: "mound" }, mood, fullHeap("mound", mood, "box"))) fine(outlast.crabArt(c), `${mood} ${c.id}`);
  });
  it("draws a hat by itself when it can be knocked off", () => {
    for (const { id, sits, tied } of choicesOf("hat")) {
      const alone = hatAlone({ ...plainOutfit(1), hat: id as Outfit["hat"] }, 0);
      if (!sits) expect(alone, id).toBe("");
      else if (!tied) {
        fine(alone, id);
        // One that's drawn in place, around the popcorn, would be in the wrong place on the floor.
        // So one that follows the popcorn has another way to draw itself once it's off, which goes by nothing about where it was.
        const hat = HATS[id as Outfit["hat"]];
        const off = (x: number, y: number) => hat.draw({ tint: "#000000", at: [x, y, 0], tip: 0, mood: "in", wide: [0, 0], on: underOf([{ x, y, r: 20 }], [], "in", BOX), alone: true });
        if (hat.whole) expect(off(20, 30), id).toBe(off(90, 60));
      }
    }
  });
  it("lets popcorn that sticks up down beside a hat, and leaves it up without one", () => {
    const hair = (shape: Outfit["shape"], hat: Outfit["hat"]) => hairOf({ shape, hat });
    expect([hair("pigtails", "none"), hair("pigtails", "bow"), hair("buns", "halo")]).toEqual(["pigtails", "pigtails", "buns"]);
    expect([hair("pigtails", "cap"), hair("buns", "bug-net")]).toEqual(["pigtails-down", "buns-down"]);
    expect(hair("mound", "cap")).toBe("mound");
  });
  it("has all of the popcorn inside the bug net, whatever shape it's in", () => {
    /** How far a point is inside the net's edge, which only ever bends one way. */
    const inside = (net: number[][], x: number, y: number) => Math.min(...net.map(([ax, ay], i) => { const [bx, by] = net[(i + 1) % net.length]; return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay); }));
    for (const { id: body } of PARTS.body)
      for (const { id: shape } of PARTS.shape)
        for (const mood of ["in", "wait"] as const) {
          const outfit: Outfit = { ...plainOutfit(1), body, shape, hat: "bug-net" }, heap = fullHeap(hairOf(outfit), mood, body);
          // All of it, some of it, and with somebody else's on top, out to each side. The hat comes down as the popcorn under it goes.
          const landed = [{ id: 101, x: 8, y: 34, r: 10 }, { id: 102, x: 112, y: 30, r: 10 }];
          for (const [down, now] of [[0, heap], [0, heap.slice(1)], [12, heap.slice(4)], [0, [...landed, ...heap]]] as const) {
            const { svg } = dress({ box: 1, outfit }, mood).hat(down, now, 0);
            const net = svg.match(/^<path d="M([^"]*)Z"/)![1].split("L").map((p) => p.split(" ").map(Number));
            for (const p of now) expect(inside(net, p.x, p.y), `${body}, ${shape}, ${mood}: ${p.id}`).toBeGreaterThan(p.r + 2);
          }
        }
  });
  it("works for whatever Surprise me comes up with", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) {
      const outfit = surpriseOutfit(sets, random);
      for (const svg of all(i % BOXES.length, outfit)) fine(svg, JSON.stringify(outfit));
    }
  });
});

describe("a page that has been open since before a part was added", () => {
  /** What the server sends once it's newer than the page: every part someone can wear has something the page has never heard of. */
  const newer = (answer: unknown, worn: Outfit) => JSON.stringify(answer).replaceAll(JSON.stringify(worn), JSON.stringify({ ...Object.fromEntries(parts.map((part) => [part, "made-later"])), cloak: "velvet" }));
  const worn: Outfit = { ...plainOutfit(2), eyes: "angry", hat: "wizard" };
  it("shows what's plain in its place, everywhere someone's box is", async () => {
    const a = await setup();
    await a.Cam.post("/api/me", { outfit: worn });
    const state = await a.Cam.post("/api/me/outfits", { outfit: worn });
    const join = (await a.device().call("GET", `/api/join/${a.code}`)).body;
    const read = readAnswer(newer(state, worn)) as typeof state, invite = readAnswer(newer(join, worn)) as JoinView;
    const boxes = [read.people.find((p) => p.name === "Cam")!, invite.people.find((p) => p.name === "Cam")!, { box: 2, outfit: read.me.outfits[0].outfit }];
    for (const { box, outfit } of boxes) {
      expect(Object.keys(outfit)).toEqual(parts);
      expect(() => all(box, outfit)).not.toThrow();
    }
    expect(boxes[0].outfit).toEqual(plainOutfit(2));
    expect(boxes[1].outfit).toEqual(plainOutfit(2));
  });
  it("keeps the parts it does have, and everything else it's sent", async () => {
    const a = await setup();
    await a.Cam.post("/api/me", { outfit: worn });
    const state = await a.Ana.state();
    expect(readAnswer(JSON.stringify(state))).toEqual(state);
    const read = readAnswer(JSON.stringify(state).replaceAll('"eyes":"angry"', '"eyes":"made-later"')) as typeof state;
    expect(read.people.find((p) => p.name === "Cam")!.outfit).toEqual({ ...worn, eyes: "dots" });
    expect(readAnswer('{"outfit":null,"x":[1,"outfit"]}')).toEqual({ outfit: null, x: [1, "outfit"] });
  });
});

describe("what's put away until a show suits it", () => {
  const away = parts.flatMap((part) => choicesOf(part).filter((c) => c.away).map((c) => ({ part, ...c })));
  const wizard: Outfit = { ...plainOutfit(1), hat: "wizard" };
  it("can't be picked, unless it's what they have on", () => {
    expect(away.length).toBeGreaterThan(0);
    for (const { part, id } of away) {
      expect(offered(part, ["none", "dots"], sets).map((c) => c.id), id).not.toContain(id);
      // It's where it always was, with everything else.
      expect(offered(part, [id], sets), id).toEqual(choicesOf(part).filter((c) => (!c.away && !c.prize) || c.id === id));
    }
  });
  it("is never something a show has, or what a box starts with", () => {
    for (const { part, id, from } of away) expect([from, id === PARTS[part][0].id], id).toEqual([undefined, false]);
    for (const show of SHOWS) for (const { part, id } of setFor(show.id)) expect(offered(part, [], [show.id]).map((c) => c.id)).toContain(id);
  });
  it("isn't in anything made up for someone", () => {
    let seed = 3;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      for (const outfit of [firstOutfit(random), surpriseOutfit(sets, random)]) expect(away.filter(({ part, id }) => outfit[part] === id)).toEqual([]);
    }
  });
  it("stays on whoever has it on, and in their saved outfits", async () => {
    const a = await setup();
    await a.Ben.post("/api/me", { outfit: wizard });
    await a.Ben.post("/api/me/outfits", { outfit: wizard });
    await a.Ben.post("/api/me", { name: "Benny" });
    expect((await outfitOf(a, "Benny")).outfit).toEqual(wizard);
    expect((await a.Ben.state()).me.outfits.map((o) => o.outfit)).toEqual([wizard]);
  });
});

describe("a show's things", () => {
  const fromShows = (outfit: Outfit) => parts.filter((part) => choicesOf(part).find((c) => c.id === outfit[part])!.from);
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  it("are never part of what someone starts with", async () => {
    for (let i = 0; i < 1000; i++) expect(fromShows(firstOutfit(random))).toEqual([]);
    const a = await setup();
    const outfits = a.db.prepare("SELECT outfit, box FROM people").all() as { outfit: string; box: number }[];
    expect(outfits.length).toBeGreaterThan(3);
    for (const { outfit, box } of outfits) expect(fromShows(savedOutfit(outfit, box))).toEqual([]);
  });
  it("are in about one in four of what Surprise me comes up with, and never more than three at once", () => {
    const some = Array.from({ length: 4000 }, () => fromShows(surpriseOutfit(sets, random)).length), share = some.filter((n) => n > 0).length / some.length;
    expect(share).toBeGreaterThan(0.21);
    expect(share).toBeLessThan(0.29);
    expect([...new Set(some)].sort()).toEqual([0, 1, 2, 3]);
  });
  it("can all come up in a surprise", () => {
    const left = new Set(SHOWS.flatMap((show) => setFor(show.id)).map(({ part, id }) => `${part} ${id}`));
    for (let i = 0; i < 4000; i++) for (const [part, id] of Object.entries(surpriseOutfit(sets, random))) left.delete(`${part} ${id}`);
    expect([...left]).toEqual([]);
  });
  it("are all marked as that show's, and drawn in its own file", () => {
    const drawn: Record<ShowId, Record<string, object>> = {
      outlast: { print: outlast.PRINTS, clothes: outlast.CLOTHES, face: outlast.FACES, hat: outlast.HATS, hand: outlast.HANDS, shoes: outlast.SHOES },
      "love-is-blind": { hand: loveisblind.HANDS },
      "magnolia-motel": { hand: magnolia.HANDS },
      "emily-in-paris": { body: { "designer-bag": paris.BAG }, print: paris.PRINTS, clothes: paris.CLOTHES, glasses: paris.GLASSES, face: paris.FACES, hat: paris.HATS, hand: paris.HANDS, shoes: paris.SHOES },
    };
    for (const show of sets) {
      const ids = Object.entries(drawn[show]).flatMap(([part, art]) => Object.keys(art).map((id) => `${part}: ${id}`));
      // One can have no prize, which is nobody's to win until it does.
      const prize = prizeOf(show);
      expect([...setFor(show), ...(prize ? [prize] : [])].map((t) => `${t.part}: ${t.id}`).sort(), show).toEqual(ids.sort());
    }
  });
  it("come after the everyday ones, a show at a time, and all of them are there", () => {
    for (const part of parts) {
      const all = SHOWS.map(({ id }) => id), sets = offeredBySet(part, ["wizard"], all);
      expect(sets.flatMap(({ things }) => things.map((c) => c.id)).sort(), part).toEqual(offered(part, ["wizard"], all).map((c) => c.id).sort());
      expect(sets.map(({ show }) => show), part).toEqual([undefined, ...all.filter((id) => setFor(id).some((t) => t.part === part))]);
      for (const { show, things } of sets) for (const { id, from } of things) expect(from, `${part} ${id}`).toBe(show);
      // Nothing says there's a show that waits.
      for (const { show } of offeredBySet(part, [], setsOut([]))) expect([undefined, "outlast"]).toContain(show);
    }
  });
  it("are under a title that's the show's name, in letters that can be read", () => {
    for (const { id, name } of SHOWS) {
      const { lines, ink, ground, left, right } = TITLES[id];
      expect(lines.join(" ")).toBe(name.replace(":", ""));
      expect(contrast(ink, inkOf(ink)), name).toBeGreaterThan(3.5);
      expect(contrast(ink, ground), name).toBeGreaterThan(3);
      for (const svg of [left, right]) okay(svg, name);
    }
  });
  it("have plenty for every show that doesn't wait", () => {
    for (const show of setsOut([])) expect(setFor(show).length, show).toBeGreaterThan(5);
  });
  it("have one prize at the most, which nobody is offered until they've won it", () => {
    const prizes = parts.flatMap((part) => choicesOf(part).filter((c) => c.prize).map((c) => ({ part, ...c })));
    expect(new Set(prizes.map((c) => c.from)).size).toBe(prizes.length);
    for (const { part, id, from } of prizes) {
      expect(prizeOf(from!)).toMatchObject({ part, id });
      expect(offered(part, [], sets).map((c) => c.id)).not.toContain(id);
      expect(offered(part, [id], []).map((c) => c.id)).toContain(id);
      expect(prizesOn({ ...plainOutfit(0), [part]: id })).toEqual([{ part, id, from }]);
    }
    for (let i = 0; i < 3000; i++) for (const outfit of [firstOutfit(random), surpriseOutfit(sets, random)]) expect(prizesOn(outfit)).toEqual([]);
    expect(prizeOf(null)).toBeNull();
    // Only what's held can be drawn by itself, or in gray.
    for (const { id } of SHOWS) expect(prizeOf(id)?.part ?? "hand", id).toBe("hand");
  });
});

describe("which shows there are things from", () => {
  const on = (name: string, day: string, kind: "show" | "game" = "show") => setsOut([{ kind, name, on: day }]);
  it("leaves out one that waits until it's on, that day or later", () => {
    expect(setsOut([])).toEqual(["outlast"]);
    expect(on("Love Is Blind", "2026-12-26")).toEqual(["outlast"]);
    expect(on("Love Is Blind", "2026-12-27")).toEqual(["love-is-blind", "outlast"]);
    expect(on("Love Is Blind", "2027-03-01", "game")).toEqual(["outlast"]);
    // Nobody is given any of it, or can find it, before then.
    const waiting = setFor("love-is-blind").map((t) => t.id);
    for (const part of parts) for (const c of offered(part, [], setsOut([]))) expect(waiting).not.toContain(c.id);
  });
  it("goes by the name, however it's written", () => {
    for (const name of ["Love Is Blind", "love is blind", "Love Is Blind: UK", "LOVE IS BLIND, Habibi"]) expect(showFor({ kind: "show", name }), name).toBe("love-is-blind");
    // What the set is called says where they were, and it goes with the show wherever it is.
    for (const name of ["Outlast", "Outlast: The Jungle"]) expect(showFor({ kind: "show", name }), name).toBe("outlast");
    for (const name of ["Love Is Blinding", "Is Love Is Blind", "Love", ""]) expect(showFor({ kind: "show", name }), name).toBeNull();
  });
});

describe("seeing only what's being picked", () => {
  const all = { ...plainOutfit(0), print: "crabs", face: "crabs", hat: "crabs", hand: "money", shape: "tower" } as Outfit;
  it("puts away what would cover it, and leaves the popcorn and who it is", () => {
    expect(justPicking(all, ["shape", "flavor"])).toEqual({ ...all, print: "stripes", face: "none", hat: "none", hand: "none" });
  });
  it("leaves on what's being picked", () => {
    expect(justPicking(all, ["tint", "hat"])).toMatchObject({ hat: "crabs", print: "stripes", hand: "none" });
    expect(justPicking(all, ["body", "color", "ink", "print", "clothes"])).toMatchObject({ print: "crabs", hat: "none" });
  });
});

describe("the shapes popcorn comes in", () => {
  it("come all the way down to the rim, with nothing showing through above it", () => {
    // Where the line around the rim starts (`rim` and LINE, web/src/draw.ts), and how far to each side a heap has to reach.
    const RIM = 58.5, [LEFT, RIGHT] = [36, 84];
    for (const { id } of HAIR) {
      const heap = fullHeap(id, "in", "box");
      for (let x = LEFT; x <= RIGHT; x += 0.5) expect(heap.some((p) => Math.hypot(p.x - x, p.y - RIM) < p.r), `${id}, ${x} across`).toBe(true);
    }
  });
});

describe("shoes", () => {
  const { shoes: all } = PARTS, worn: Outfit = { ...plainOutfit(0), shoes: "sneakers" };
  it("are kept when a page from before there were any saves an outfit", async () => {
    const a = await setup();
    await a.Ben.post("/api/me", { outfit: worn });
    const { shoes: _, ...old } = { ...worn, hat: "cap" as const };
    await a.Ben.post("/api/me", { outfit: old });
    expect((await outfitOf(a, "Ben")).outfit).toEqual({ ...worn, hat: "cap" });
    await a.Ben.post("/api/me", { outfit: { ...worn, shoes: "none" } });
    expect((await outfitOf(a, "Ben")).outfit.shoes).toBe("none");
  });
  it("come with legs, which nobody has without them", () => {
    for (const { id } of all) {
      const { feet } = dress({ box: 1, outfit: { ...plainOutfit(1), shoes: id } }, "in");
      expect(!!feet, id).toBe(id !== "none");
      expect(raisedBy({ shoes: id }) > 0, id).toBe(id !== "none");
    }
  });
  it("keep their feet on the ground, as far down as somebody's higher", () => {
    // The bottom of a box is at 141.8, with half its line under that, and nothing may be under the ground.
    const ground = 143.2 + raisedBy(worn);
    for (const { id } of all.slice(1)) {
      const { feet } = dress({ box: 1, outfit: { ...plainOutfit(1), shoes: id } }, "in"), soles = [...feet.matchAll(/translate\(\S+ ([\d.]+)\) scale\((-?1) 1\)/g)];
      expect(soles.map(([, , side]) => side).sort(), id).toEqual(["-1", "1"]);
      for (const [, y] of soles) expect(Math.abs(+y + 15 - ground), id).toBeLessThan(2.5);
    }
  });
  it("are on somebody who starts out now and then, and never a show's", () => {
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const some = Array.from({ length: 4000 }, () => firstOutfit(random).shoes), share = some.filter((id) => id !== "none").length / some.length;
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.4);
  });
});

describe("the color of the hair on a face", () => {
  it("is kept when a page from before there was one saves an outfit", async () => {
    const a = await setup();
    const worn: Outfit = { ...plainOutfit(0), face: "full-beard", hairColor: "ginger" };
    await a.Ben.post("/api/me", { outfit: worn });
    const { hairColor: _, ...old } = { ...worn, hat: "cap" as const };
    await a.Ben.post("/api/me", { outfit: old });
    expect((await outfitOf(a, "Ben")).outfit).toEqual({ ...worn, hat: "cap" });
  });
  it("is only made up for somebody with hair to color", () => {
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2000; i++) for (const o of [firstOutfit(random), surpriseOutfit(sets, random)]) expect(HAIRY.has(o.face) || o.hairColor === "black").toBe(true);
  });
});
