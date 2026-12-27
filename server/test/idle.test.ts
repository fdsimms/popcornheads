import { describe, expect, it } from "vitest";
import { seeded } from "./seeded.ts";
import { BLINK, type Moves, blinkAt, movesAt } from "../../web/src/moves.ts";
import { EYES, MOUTHS } from "../../web/src/parts.ts";
import type { Mood } from "../../shared/boxes.ts";
import { ACHOO, ACTS, ACT_IDS, type ActId, Idle, type Sitting, type Turn, beside, blinks, canDo } from "../../shared/idle.ts";
import { type Outfit, PARTS, plainOutfit } from "../../shared/outfit.ts";

const wears = (some: Partial<Outfit> = {}): Outfit => ({ ...plainOutfit(0), glasses: "none", face: "none", eyes: "dots", mouth: "smile", ...some });
const sits = (id: string, x: number, some: Partial<Outfit> = {}, mood: Mood = "in", y = 0): Sitting => ({ id, outfit: wears(some), mood, x, y, w: 60 });
/** Four in a row, who can do different things. */
const ROW = [sits("ana", 0, { eyes: "starry" }), sits("ben", 70, { mouth: "gum" }), sits("cam", 140), sits("dee", 210, { eyes: "sleepy", mouth: "kiss" })];
/** Everything that happens in `minutes`, at the pace it does on a page. */
function watch(here: Sitting[], minutes: number, seed = 1) {
  const idle = new Idle(seeded(seed)), turns: (Turn & { at: number })[] = [];
  for (let now = 4; now < minutes * 60; now += idle.rest(here.length)) {
    const turn = idle.next(here, now);
    if (turn) turns.push({ ...turn, at: now });
  }
  return turns;
}
const everybody = PARTS.eyes.flatMap(({ id: eyes }) => PARTS.mouth.flatMap(({ id: mouth }) => (["in", "wait", "out"] as Mood[]).map((mood) => ({ outfit: wears({ eyes, mouth }), mood }))));

describe("whose turn it is", () => {
  it("is one small thing somewhere every 5 to 10 seconds, and less for a box by itself", () => {
    const { length } = watch(ROW, 60);
    expect(length).toBeGreaterThan(60 * 6);
    expect(length).toBeLessThan(60 * 12);
    expect(watch([ROW[0]], 60).length).toBeLessThan(60 * 7);
  });
  it("goes round, and is never the same person twice in a row, or the same thing as just before", () => {
    const turns = watch(ROW, 120);
    for (const id of ["ana", "ben", "cam", "dee"]) expect(turns.filter((t) => t.who === id).length).toBeGreaterThan(turns.length / 7);
    turns.slice(1).forEach((t, i) => (expect(t.who).not.toBe(turns[i].who), expect(t.act).not.toBe(turns[i].act)));
  });
  it("is only ever something they can do", () => {
    const here = [...ROW, sits("eve", 280, {}, "wait"), sits("fay", 350, {}, "out"), sits("gus", 420, { glasses: "shades" })];
    const by = new Map(here.map((w) => [w.id, w]));
    for (const t of watch(here, 240)) {
      expect(canDo(t.act, by.get(t.who)!)).toBe(true);
      if (t.then) expect(canDo(t.then.act, by.get(t.then.who)!)).toBe(true);
    }
  });
  it("is a sneeze about every six minutes, and never as the page opens", () => {
    const at = watch(ROW, 600).filter((t) => t.act === "sneeze").map((t) => t.at);
    expect(at[0]).toBeGreaterThan(90);
    expect(at.length).toBeGreaterThan(600 / 7);
    expect(at.length).toBeLessThan(600 / 5);
    at.slice(1).forEach((s, i) => expect(s - at[i]).toBeGreaterThan(235));
  });
  it("is never a sneeze as somebody comes back to the page, however long they were away", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const idle = new Idle(seeded(seed));
      let sneezes = 0;
      // A minute at a time, an hour apart.
      for (let visit = 0; visit < 60; visit++) for (let t = 4; t < 60; t += idle.rest(ROW.length)) {
        if (idle.next(ROW, visit * 3600 + t)?.act !== "sneeze") continue;
        sneezes++;
        expect(t).toBeGreaterThan(30);
      }
      // They still come round, by how long the page has been looked at.
      expect(sneezes).toBeGreaterThan(4);
      expect(sneezes).toBeLessThan(14);
    }
  });
  it("is nobody's when there's nothing anybody could do", () => {
    expect(new Idle(seeded(1)).next([], 100)).toBeNull();
    expect(new Idle(seeded(1)).next([sits("ana", 0, { glasses: "shades" }, "out")], 100)).toBeNull();
  });
  it("is two people's when they catch each other's eye, or one's yawn catches on, and they're right beside each other", () => {
    const turns = watch([...ROW, sits("eve", 0, {}, "in", 90), sits("fay", 210, {}, "in", 90)], 600), both = turns.filter((t) => t.then);
    const next = [["ana", "ben"], ["ben", "cam"], ["cam", "dee"]].flatMap(([a, b]) => [a + b, b + a]);
    for (const { who, then } of both) expect(next).toContain(who + then!.who);
    const looks = both.filter((t) => t.act === "over");
    expect(looks.length).toBeGreaterThan(20);
    for (const { side, then } of looks) (expect(then!.act).toBe("back"), expect(then!.side).toBe(-side));
    // About half of them, when whoever is beside them can.
    const yawns = watch([sits("ana", 0), sits("ben", 70), sits("cam", 140)], 600).filter((t) => t.act === "yawn"), caught = yawns.filter((t) => t.then).length;
    expect(caught / yawns.length).toBeCloseTo(0.5, 1);
  });
  it("finds who's beside somebody, in their own row and not far off", () => {
    const [ana, ben, cam] = [sits("ana", 0), sits("ben", 70), sits("cam", 140)], far = sits("dee", 500), under = sits("eve", 70, {}, "in", 90);
    const all = [cam, under, ana, far, ben];
    expect(beside(all, ben).map((n) => [n.who.id, n.side])).toEqual([["ana", -1], ["cam", 1]]);
    expect(beside(all, ana).map((n) => n.who.id)).toEqual(["ben"]);
    expect(beside(all, under)).toEqual([]);
    expect(beside(all, far)).toEqual([]);
  });
});

describe("what faces do", () => {
  const still = (m: Moves) => {
    const { mouth, off, squeezed, popped, word, x = 0, y = 0, mouthSize = 1, size = 1, roll = 0, spin = 0, ...rest } = m;
    expect([mouth, off, popped, word, squeezed].filter(Boolean)).toEqual([]);
    return { ...rest, mouthSize: mouthSize - 1, size: size - 1, x, y, roll: Math.sin(roll), spin };
  };
  /** One of everybody who can do it, or nobody. */
  const doers = (act: ActId) => everybody.filter((w) => canDo(act, w));

  it("each of them can be done by somebody", () => {
    for (const act of ACT_IDS) expect(doers(act).length, act).toBeGreaterThan(0);
  });
  it("ends the way a face always is, so nothing jumps", () => {
    for (const act of ACT_IDS) for (const { outfit, mood } of [doers(act)[0], doers(act).at(-1)!]) {
      if (act === "bubble" || (act === "kiss" && outfit.mouth === "kiss")) continue;
      const { x, y, spin, ...rest } = still(movesAt(act, ACTS[act].takes - 0.01, 1, outfit, true)!);
      for (const [what, by] of Object.entries(rest)) expect(Math.abs(by as number), `${act} ${what}`).toBeLessThan(0.05);
      // A star has five points and a spiral goes around twice, so what has turned that far looks the same.
      expect(spin % 72, act).toBeCloseTo(0);
      // Side-eyed ones start on one side, and those who haven't said are looking up and away.
      const [atX, atY] = mood === "wait" ? [0.625, -0.9375] : act === "check" ? [1, 0] : act === "peek" ? [x, 0] : [0, 0];
      expect(Math.abs(x - atX) + Math.abs(y - atY), act).toBeLessThan(0.1);
    }
  });
  it("never keeps anyone's eyes shut for long, because that's how somebody says they can't", () => {
    for (const act of ACT_IDS) {
      let shut = 0;
      for (let t = 0; t < ACTS[act].takes; t += 0.01) {
        const m = movesAt(act, t, 1, doers(act)[0].outfit, false)!;
        shut = (m.lid ?? 0) > 0.8 || m.squeezed ? shut + 0.01 : 0;
        expect(shut, act).toBeLessThan(1.1);
      }
    }
    expect([-1, 0, BLINK + 0.01].map(blinkAt)).toEqual([0, 0, 0]);
    expect(blinkAt(BLINK / 2)).toBeGreaterThan(0.9);
  });
  it("draws every moment of it on every kind of eyes and mouth", () => {
    for (const act of ACT_IDS) for (const { outfit, mood } of doers(act)) for (let t = 0; t < ACTS[act].takes; t += 0.21) {
      const m = movesAt(act, t, -1, outfit, true)!, face = { ...m, mood, x: m.x ?? 0, y: m.y ?? 0, skin: "#E04A45" };
      const drawn = [EYES[outfit.eyes](face, false), m.mouth, m.off, ...(m.popped ?? []).map((p) => p.at), m.word?.at].join("");
      expect(drawn, act).not.toMatch(/NaN|undefined|Infinity|e-\d/);
    }
  });
  it("lets go of the heart a kiss already has, so there are never two of them", () => {
    const outfit = wears({ mouth: "kiss" }), red = /fill="(#[0-9A-Fa-f]{6})"/.exec(movesAt("kiss", 0, 1, outfit, true)!.off!)![1];
    const count = (s = "") => s.split(`fill="${red}"`).length - 1;
    expect(count(MOUTHS.kiss("in"))).toBe(1);
    const all = [];
    for (let t = 0; t < ACTS.kiss.takes; t += 0.02) {
      const m = movesAt("kiss", t, 1, outfit, true)!;
      expect(count(m.mouth)).toBe(0);
      all.push(count(m.off));
    }
    expect(all[0]).toBe(1);
    expect(all.at(-1)).toBe(1);
    expect(Math.max(...all)).toBe(1);
    expect(all).toContain(0);
  });
  it("says a sneeze and shows its popcorn only where popcorn is a picture, once it comes out", () => {
    const outfit = wears(), then = (t: number, pictured: boolean) => movesAt("sneeze", ACHOO + t, 1, outfit, pictured)!;
    expect(then(-0.1, true)).not.toHaveProperty("word.text");
    expect(then(0.3, true).word!.text).toBe("Achoo!");
    expect(then(0.3, true).popped!.length).toBeGreaterThan(3);
    expect([then(0.3, false).word, then(0.3, false).popped]).toEqual([undefined, undefined]);
  });
  it("only has somebody blink whose eyes are open and can be seen", () => {
    expect(blinks({ outfit: wears(), mood: "in" })).toBe(true);
    expect(blinks({ outfit: wears(), mood: "wait" })).toBe(true);
    expect(blinks({ outfit: wears(), mood: "out" })).toBe(false);
    expect(blinks({ outfit: wears({ eyes: "smiling" }), mood: "in" })).toBe(false);
    expect(blinks({ outfit: wears({ glasses: "shades" }), mood: "in" })).toBe(false);
  });
});
