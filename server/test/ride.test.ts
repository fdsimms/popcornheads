import { describe, expect, it } from "vitest";
import { behindIn } from "../../web/src/camp.ts";
import { backgroundsOf } from "../../shared/scenery.ts";
import { type Flight, GAP, PARTS_OF_IT, Swing, WAYS_OUT, type WayOut, type Where, WIDE_THERE, dueNext, flight, standsAt, tide, unrolls } from "../../shared/exile.ts";

// The ride out to the island and back (shared/exile.ts), a frame at a time, as a phone and a laptop draw it.

/** The scenery on a screen: the picture's scale, and where in the row they are. */
const screen = (k: number, seat: number, K: number, way: WayOut = WAYS_OUT.jungle): Where => ({
  way, seat: { x: seat, y: 300, k: K }, far: (WIDE_THERE * k) / 124, left: 0, right: 768 * k, reach: 170,
  spot: (x, y) => [x * k, 304 + y * k],
});
const SCREENS = { phone: screen(0.51, 150, 0.6), "the last one on a phone": screen(0.51, 340, 0.6), laptop: screen(0.81, 200, 1), "full screen": screen(1.9, 1200, 1.6), "a phone at the beach": screen(0.51, 150, 0.6, WAYS_OUT.beach), "full screen at the beach": screen(1.9, 1200, 1.6, WAYS_OUT.beach) };
const LEGS = ["leaves", "returns"] as const;
const film = (leg: (typeof LEGS)[number], w: Where, fps = 60) => {
  const out: Flight[] = [];
  for (let s = 0; s < 40; s += 1 / fps) {
    out.push(flight(leg, s, w));
    if (out.at(-1)!.done) return out;
  }
  throw new Error("It never ends");
};
/** The stretches of it that are all in the camp, or all out on the water. It's out of sight in between. */
const stretches = (all: Flight[]) => [all.filter((f) => !f.far), all.filter((f) => f.far)];

describe("the ride", () => {
  it("has an island in every background of The Jungle, and trees for them to come out from behind", () => {
    for (const { id } of backgroundsOf("jungle")) {
      const way = WAYS_OUT[id], { sea, over } = behindIn(id, "day");
      expect(way, id).not.toBeNull();
      expect(sea, id).toContain('class="isle"');
      // Either they're cut off at the edge of a clearing, or the trees are drawn once more in front of them.
      expect(!!over, id).toBe(!way!.clearing);
    }
  });
  it("is played for whatever this phone hasn't shown yet", () => {
    const [ben, cam] = [{ who: "ben", by: "ana", vote: "1" }, { who: "cam", by: "dee", vote: "2" }];
    expect(dueNext(null, null)).toBeNull();
    expect(dueNext(ben, { ...ben })).toBeNull();
    expect(dueNext(null, ben)).toEqual({ leg: "leaves", of: ben });
    expect(dueNext(ben, null)).toEqual({ leg: "returns", of: ben });
    // Somebody else was voted off since. The first one is back before the second one goes.
    expect(dueNext(ben, cam)).toEqual({ leg: "returns", of: ben });
    expect(dueNext(null, cam)).toEqual({ leg: "leaves", of: cam });
    // The same person, by somebody else's scroll.
    expect(dueNext(ben, { ...ben, vote: "3" })).toEqual({ leg: "returns", of: ben });
  });
  it("never jumps, except where nobody can see it", () => {
    for (const [name, w] of Object.entries(SCREENS)) for (const leg of LEGS) for (const part of stretches(film(leg, w))) for (let i = 1; i < part.length; i++) {
      const [a, b] = [part[i - 1], part[i]], about = `${name}, ${leg}, frame ${i}`;
      expect(Math.hypot(b.x - a.x, b.y - a.y), about).toBeLessThan(60 * w.seat.k);
      expect(Math.abs(b.k / a.k - 1), about).toBeLessThan(0.09);
      // It turns around in half a second.
      expect(Math.abs(b.face - a.face), about).toBeLessThan(0.18);
      for (const [part, most] of [["near", 0.05], ["wide", 0.05], ["out", 0.2], ["hangs", 0.26]] as const) expect(Math.abs(b[part] - a[part]), `${about}: ${part}`).toBeLessThan(most);
    }
  });
  it("goes from the camp to the water once, and the other way around", () => {
    for (const w of Object.values(SCREENS)) {
      const far = (leg: (typeof LEGS)[number]) => film(leg, w).map((f) => f.far).filter((x, i, all) => x !== all[i - 1]);
      expect([far("leaves"), far("returns")]).toEqual([[false, true], [true, false]]);
    }
  });
  it("is out of sight when it changes places", () => {
    for (const w of Object.values(SCREENS)) for (const leg of LEGS) {
      const all = film(leg, w), i = all.findIndex((f, n) => n && f.far !== all[n - 1].far), behind = w.spot(w.way.hides - 50, 0)[0];
      for (const f of [all[i - 1], all[i]]) {
        // Off the side of the picture or over the top of it in the camp, and behind the trees on the right out there.
        if (f.far) expect(f.x).toBeGreaterThan(behind);
        else expect(f.x > w.right || f.y + (11 * GAP + 170) * f.k < w.spot(0, -470)[1], `${f.x}, ${f.y}`).toBe(true);
      }
    }
  });
  it("picks them up where they are, and drops them where somebody stands on the island", () => {
    for (const w of Object.values(SCREENS)) {
      const all = film("leaves", w), last = all.findLast((f) => f.held)!, on = w.spot(...standsAt(w.way));
      // It drifts a little while it hangs there.
      expect(Math.abs(all.find((f) => f.held)!.x - w.seat.x)).toBeLessThan(5 * w.seat.k);
      expect(Math.abs(last.x - on[0])).toBeLessThan(5 * w.far);
      const back = film("returns", w), down = back.findLast((f) => f.held)!;
      expect(Math.abs(down.x - w.seat.x)).toBeLessThan(5 * w.seat.k);
    }
  });
  it("has them sad until they're there, with the flare gun put away before they need both hands", () => {
    const all = film("leaves", SCREENS.phone), from = (what: (f: Flight) => boolean) => all.findIndex(what) / 60;
    expect(from((f) => f.gun)).toBeLessThan(1.7);
    expect(all.some((f) => f.gun && f.held)).toBe(false);
    // The owner thought it came too fast at first.
    expect(from((f) => f.held)).toBeGreaterThan(7);
    expect(all.length / 60).toBeLessThan(16);
    const end = all.at(-1)!;
    expect(PARTS_OF_IT.filter((x) => end[x])).toEqual(["far"]);
    expect(PARTS_OF_IT.filter((x) => film("returns", SCREENS.phone).at(-1)![x])).toEqual([]);
    expect(film("returns", SCREENS.phone).some((f) => f.sad || f.gun)).toBe(false);
  });
  it("leaves no wind behind", () => {
    for (const leg of LEGS) {
      const all = film(leg, SCREENS.laptop);
      for (const f of [all[0], all.at(-1)!]) expect([f.near, f.wide]).toEqual([0, 0]);
      expect(Math.max(...all.map((f) => f.near))).toBeGreaterThan(0.95);
      for (const f of all) for (const n of [f.near, f.wide]) expect(n >= 0 && n <= 1).toBe(true);
    }
  });
  it("has the water come first and go last, and there's an island only while somebody is on it", () => {
    for (let s = 0; s < 16; s += 1 / 30) for (const leg of LEGS) {
      const { sea, isle } = tide(leg, s);
      expect(sea >= Math.min(1, isle) - 0.001, `${leg} at ${s}`).toBe(true);
    }
    expect([tide("leaves", 0), tide("leaves", 15), tide("away", 0), tide("returns", 0), tide("returns", 9)]).toEqual([{ sea: 0, isle: 0 }, { sea: 1, isle: 1 }, { sea: 1, isle: 1 }, { sea: 1, isle: 1 }, { sea: 0, isle: 0 }]);
    // It's up before they're over it, and still there when they leave.
    const first = film("leaves", SCREENS.phone).findIndex((f) => f.far) / 60, last = film("returns", SCREENS.phone).findLastIndex((f) => f.far) / 60;
    expect(tide("leaves", first).sea).toBeGreaterThan(0.9);
    expect(tide("returns", last).sea).toBeGreaterThan(0.9);
  });
  it("lifts them off the ground by the rung in their hands, however tall they are with a hat on", () => {
    for (const w of Object.values(SCREENS)) for (const reach of [130, 170, 215]) {
      const f = film("leaves", { ...w, reach }).findLast((f) => f.held && !f.far && f.y < w.seat.y)!, feet = f.y + (11 * GAP + reach) * f.k;
      expect(feet).toBeLessThan(w.seat.y);
    }
  });
});

describe("the ladder", () => {
  it("rolls all the way out, a little too far, and stays", () => {
    const all = Array.from({ length: 200 }, (_, i) => unrolls(i / 60));
    expect(all[0]).toBe(0);
    expect(Math.max(...all)).toBeLessThan(1.06);
    expect(all.at(-1)).toBeCloseTo(1, 2);
    for (let i = 1; i < 36; i++) expect(all[i]).toBeGreaterThanOrEqual(all[i - 1]);
  });
  it("swings behind the helicopter, and hangs still again after it has stopped", () => {
    for (const fps of [30, 60, 120]) {
      const s = new Swing();
      s.start(0);
      let x = 0, most = 0, turn = 0;
      for (let t = 0; t < 1; t += 1 / fps) (most = Math.min(most, s.move((x += 300 / fps), 200, 1 / fps, 40)));
      expect(most, `${fps}`).toBeLessThan(-0.05);
      for (let t = 0; t < 6; t += 1 / fps) turn = s.move(x, 200, 1 / fps, 40);
      expect(Math.abs(turn), `${fps}`).toBeLessThan(0.01);
      // Stopped by a remote, it's left as it is.
      expect(s.move(x + 50, 200, 0, 40)).toBeLessThan(0);
    }
  });
});
