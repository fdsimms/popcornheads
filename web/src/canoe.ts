import { DARK, THIN, mix, num, pen, solid } from "./draw.ts";
import { part } from "./outlast.ts";
import { keelAt } from "../../shared/scenery.ts";

// The canoe in the camp (camp.ts), from any side. It turns all the way around, and a picture of its side that's only made narrower looks like a cup
// when it's end on. So it's a shape: how wide it is, how high its edge is and how deep it goes, all the way along. What's here is how that looks once
// it has been turned, from a little above. `turn` is in degrees, and at 0 its side is toward whoever is looking.

export const HULL = "#A46A3C", INSIDE = "#5F3B27";
/** Half as long as it is, half as wide, and how high its edge is in the middle and at its ends. */
const LONG = 172, WIDE = 75, SIDE = 52, ENDS = 66;
/** How much further down something is drawn for being closer: from its side, and end on, where it's seen from higher up, or whoever is behind would be out of sight. */
const ABOVE = 10 / WIDE, HIGHER = 0.25;
/** End on, how much more its ends stand up, how much further up all of it is, so its near end stays on the water, and how much higher whoever is at that end sits, so it's under their mouth. */
const PROUD = 8, RISES = 12, SITS = 12;

type Point = [x: number, y: number];
const smooth = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${num(x)} ${num(y)}`).join("");
const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** Places all the way along it, closer together near the ends, where it curves the most. */
const EVERY = steps(-90, 90, 28).map((a) => Math.sin((a * Math.PI) / 180));
const downAt = (sin: number) => ABOVE + (HIGHER - ABOVE) * sin * sin;
/** Where somebody goes who's in it when it turns like that, from where they were: that far from its middle, when it's drawn at that size. `near` is when they're at the end that's closer. */
export function riderAt(from: number, turn: number, size: number): { x: number; y: number; near: boolean } {
  const a = (turn * Math.PI) / 180, sin = Math.sin(a), near = from * sin > 0.01;
  return { x: from * Math.cos(a) - from, y: from * sin * downAt(sin) - (RISES + (near ? SITS : 0)) * size * sin * sin, near };
}

/** Each piece of it when it's turned like that, in the order it's drawn in: what goes behind whoever is in it, and what goes in front of them. */
export function canoeAt(turn: number): { back: string[]; front: string[] } {
  const a = (turn * Math.PI) / 180, [cos, sin] = [Math.cos(a), Math.sin(a)], down = downAt(sin), ends = ENDS + PROUD * sin * sin;
  /** A place on the outside of it: from one end (-1) to the other (1), from its edge (0) to its keel (1), and on which side of that. */
  const at = (along: number, deep: number, side: number): Point => {
    const t = Math.abs(along), edge = SIDE + (ends - SIDE) * t ** 2, keel = keelAt(t, ends);
    const x = along * LONG, z = side * WIDE * (1 - t ** 2.6) ** 0.8 * (1 - deep ** 3) ** 0.45, up = edge + (keel - edge) * deep;
    return [x * cos - z * sin, (x * sin + z * cos) * down - up - RISES * sin * sin];
  };
  // Its edge, all the way around, and from there the part that's closest.
  const loop = [...EVERY.map((t) => at(t, 0, 1)), ...EVERY.slice(1, -1).reverse().map((t) => at(t, 0, -1))];
  const most = (sign: number) => loop.reduce((best, p, i) => (p[0] * sign > loop[best][0] * sign ? i : best), 0), [left, right] = [most(-1), most(1)];
  const go = (from: number, to: number, by: number) => { const all = [loop[from]]; for (let i = from; i !== to; ) all.push(loop[(i = (i + by + loop.length) % loop.length)]); return all; };
  const mid = (ps: Point[]) => ps.reduce((s, p) => s + p[1], 0) / ps.length, ways = [go(left, right, 1), go(left, right, -1)], near = mid(ways[0]) > mid(ways[1]) ? ways[0] : ways[1];
  // Under that, it goes down as far as any of it does.
  const all = [-1, 1].flatMap((side) => EVERY.flatMap((t) => steps(0, 1, 5).map((d) => at(t, d, side)))).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const under: Point[] = [];
  for (const p of all) {
    while (under.length > 1) {
      const [o, q] = under.slice(-2);
      if ((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) < 0) break;
      under.pop();
    }
    under.push(p);
  }
  /** Whether that place on its outside is turned toward whoever is looking. */
  const seen = (t: number, d: number, side: number) => {
    const [x, y] = at(t, d, side), [ax, ay] = at(t + 0.01, d, side), [bx, by] = at(t, d + 0.01, side);
    return side * ((ax - x) * (by - y) - (ay - y) * (bx - x)) > 0.0001;
  };
  /** A line along it at one depth, on both sides, wherever it can be seen. */
  const line = (deep: number, from: number, to: number) =>
    [-1, 1].map((side) => {
      let d = "", on = false;
      for (const t of steps(from, to, 16)) {
        const is = seen(t, deep, side), [x, y] = at(t, deep, side);
        if (is) d += `${on ? "L" : "M"}${num(x)} ${num(y)}`;
        on = is;
      }
      return d;
    }).join("");
  // The crab is carved in both sides.
  const CARVED: Point[][] = [steps(0, Math.PI * 2, 14).map((q) => [Math.cos(q) * 6, Math.sin(q) * 4 - 1]), [[-6, -3], [-11, -8]], [[6, -3], [11, -8]], [[-5, 3], [-9, 6]], [[5, 3], [9, 6]]];
  const carving = [-1, 1].filter((side) => seen(-0.6, 0.4, side)).flatMap((side) => CARVED.map((l) => smooth(l.map(([x, y]) => at(-0.6 + x / LONG, 0.4 + y / 58, side))))).join("");
  const bow = Math.abs(sin) > 0.12 ? smooth(steps(1, 0.72, 14).map((t) => at(t * Math.sign(sin), 1, 1))) : "";
  return { back: [`${smooth(loop)}Z`], front: [`${smooth(near)}${smooth(under.reverse()).replace("M", "L")}Z`, line(0.42, -0.82, 0.82) + line(0.75, -0.6, -0.12) + line(0.75, 0.18, 0.6), bow, line(0.09, -0.96, 0.96), carving] };
}

const { back, front } = canoeAt(0), GRAIN = mix(HULL, DARK, 0.35);
/** It, from the side. What turns it writes each piece again (`turnCanoe`), so there's always the same number of them. */
export const CANOE = {
  back: part("far", solid(back[0], INSIDE, THIN)),
  front: part("near", solid(front[0], HULL) + pen(front[1], 2.2, GRAIN) + pen(front[2], 2.6, GRAIN) + pen(front[3], 3.4, mix(HULL, "#ffffff", 0.32)) + pen(front[4], 1.7, mix(HULL, DARK, 0.5))),
};
/** Turns the ones in `el`. Each is there twice, because everything has an outline. */
export function turnCanoe(el: Element, turn: number) {
  const now = `${num(turn)}`, sides = [...el.querySelectorAll<SVGElement>(".spins > *")].filter((it) => it.dataset.turn !== now);
  if (!sides.length) return;
  const { back, front } = canoeAt(turn);
  for (const side of sides) {
    side.dataset.turn = now;
    side.querySelectorAll("path").forEach((it, i) => it.setAttribute("d", (side.classList.contains("far") ? back : front)[i]));
  }
}
