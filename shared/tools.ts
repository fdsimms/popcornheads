import { GRAVITY, type HatSize } from "./hat.ts";
import { SHOWS } from "./outfit.ts";
import { PLACES, type PlaceId } from "./scenery.ts";

// The tools in the tray on Now (web/src/tools.tsx): how big each is, and what popcorn does in the scoop. What they do to popcorn and to people is in
// toss.ts, with everything else that moves.

export const TOOLS = ["vacuum", "scoop", "duster", "paddle", "ferro", "champagne"] as const;
export type ToolId = (typeof TOOLS)[number];
/** The ones that are only in the tray where they'd be used: a ferro rod for lighting fires in the jungle (fire.ts; the owner's idea, 27 December 2026).
 *  And champagne to spray everywhere in Paris (bubbly.ts; also theirs, 29 December 2026). */
const ONLY_IN: Partial<Record<ToolId, PlaceId>> = { ferro: "jungle", champagne: "paris" };
/** What's in the tray with this around everyone, or nothing. */
export const toolsIn = (place: PlaceId | null): readonly ToolId[] => TOOLS.filter((id) => !ONLY_IN[id] || ONLY_IN[id] === place);
/** Which show a tool is from, going by the place it's for. The ones that are always there are from none. */
const showOf = (id: ToolId) => PLACES.find((p) => p.id === ONLY_IN[id])?.show;
/** What's in the tray, sorted as things to wear are (`offeredBySet`, outfit.ts): the everyday ones, with no `show`, then each show's. */
export const toolsBySet = (ids: readonly ToolId[]) =>
  [undefined, ...SHOWS.map(({ id }) => id)].map((show) => ({ show, ids: ids.filter((id) => showOf(id) === show) })).filter((set) => set.ids.length);

/**
 * Let go of, a tool flies and falls as a hat does (hat.ts), in the units of its drawing, which lies flat with the handle to the right. `mid` is the
 * middle of it, and `rest` how far it's turned when it lies on the floor, in degrees.
 */
export const SHAPES: Record<ToolId, { mid: readonly [x: number, y: number]; size: HatSize; rest: number }> = {
  vacuum: { mid: [42.5, -7.6], size: [45, 46.2], rest: 0 },
  scoop: { mid: [17, -0.5], size: [59, 45.2], rest: 0 },
  duster: { mid: [15.6, 0], size: [50.7, 45.2], rest: 27 },
  paddle: { mid: [16.5, 0], size: [48, 40.6], rest: 21 },
  ferro: { mid: [12, -4], size: [58, 32], rest: 6 },
  champagne: { mid: [-3, 0], size: [53, 35], rest: 0 },
};

/** Where each piece in the scoop is, from the first one in. That's also how many it holds. */
export const HEAPED = [[-14, 3], [8, 0], [-25, 4], [20, -4], [-3, -5], [-15, -9], [13, -12], [1, -17], [23, -16], [-9, -20], [11, -25], [-1, -30]] as const;

/** What holds a piece down in the scoop, and what keeps it from sliding, in pixels a second a second. More than real weight, or it would spill whenever it's carried about. */
const HELD = 12000, GRIPS = 11500;
/** How fast a piece has to be going to get out, in pixels a second, how far up it has to be, at the bottom of the heap and at the top, and how far to a side. */
const LEAVES = 620, OVER = [26, 14] as const, PAST = 32;
/** How far a piece can move about without getting out: to a side, and up. */
const ABOUT = 9, JUMPS = 10;

/** One that has got out: which, where it is from the scoop, and how fast it's going. */
export interface Out { i: number; x: number; y: number; vx: number; vy: number }

/**
 * What's in the scoop isn't fixed to it: it's pushed along, and goes on when the scoop stops. So a flick throws it, and carrying it about only makes it
 * jump. On a phone that's the only way to throw it and keep hold of the scoop. It can't go through the bottom or the back.
 */
export class Scoopful {
  /** How far each piece is from its place, and how fast that's changing, as seen from the scoop. */
  pieces: { x: number; y: number; u: number; v: number }[] = [];
  /** How fast the scoop is going. */
  private at: [number, number] = [0, 0];

  empty() {
    this.pieces = [];
    this.at = [0, 0];
  }
  /** The scoop goes at `to` for `dt` seconds with this `many` pieces in it, turned by `turn` radians. Answers with those that got out, the last one in first. */
  move(dt: number, many: number, to: readonly [vx: number, vy: number], turn: number): Out[] {
    const ease = 1 - Math.exp(-dt * 90), [wasX, wasY] = this.at;
    const [vx, vy] = (this.at = [wasX + (to[0] - wasX) * ease, wasY + (to[1] - wasY) * ease]);
    const [ax, ay] = [(vx - wasX) / dt, (vy - wasY) / dt], slides = Math.sign(ax) * Math.max(0, Math.abs(ax) - GRIPS);
    const n = 3, s = dt / n, [c, d] = [Math.cos(turn), Math.sin(turn)], out: Out[] = [];
    // One that has just gone in drops into its place.
    while (this.pieces.length < many) this.pieces.push({ x: 0, y: -7, u: 0, v: 0 });
    this.pieces.length = many;
    for (let i = many - 1; i >= 0; i--) {
      const p = this.pieces[i], over = OVER[0] + (OVER[1] - OVER[0]) * (i / (HEAPED.length - 1));
      let gone = false;
      for (let j = 0; j < n && !gone; j++) {
        const lies = p.y > -1, goes = Math.hypot(vx + p.u, vy + p.v) > LEAVES;
        // Once it's going, nothing slows it down but its real weight.
        p.u += (-(lies ? slides : ax) - (goes ? 0 : p.x * 160 + (lies ? p.u * 12 : 0))) * s;
        p.v += ((goes && p.y < -4 ? GRAVITY : HELD) - ay) * s;
        p.x += p.u * s;
        p.y += p.v * s;
        if (p.y > 0) [p.y, p.v] = [0, p.v > 160 ? -p.v * 0.25 : 0];
        // How fast it's really going. One that's only being left behind is taken along, whichever way that is.
        const [gx, gy] = [vx + p.u, vy + p.v], fast = Math.hypot(gx, gy) > LEAVES, behind = p.u * vx < 0 && Math.abs(gx) < Math.abs(vx);
        if (behind || !fast) {
          if (Math.abs(p.x) > ABOUT) [p.x, p.u] = [ABOUT * Math.sign(p.x), p.u * p.x > 0 ? 0 : p.u];
        } else if (p.x > ABOUT && gx > LEAVES * 0.6 && lies) p.v -= p.u * 0.45; // Against the back, so it goes up and over it.
        if (p.y < -JUMPS && ((p.v * vy < 0 && Math.abs(gy) < Math.abs(vy)) || !fast)) [p.y, p.v] = [-JUMPS, Math.max(0, p.v)];
        gone = fast && (p.y < -over || Math.abs(p.x) > PAST);
      }
      if (!gone) continue;
      const [hx, hy] = HEAPED[i];
      out.push({ i, x: hx * c - hy * d + p.x, y: hx * d + hy * c + p.y, vx: (vx + p.u) * 1.15, vy: (vy + p.v) * 1.15 });
      this.pieces.splice(i, 1);
      // Those above it drop into the places below.
      for (let j = i; j < this.pieces.length; j++) (this.pieces[j].x += HEAPED[j + 1][0] - HEAPED[j][0], (this.pieces[j].y += Math.min(0, HEAPED[j + 1][1] - HEAPED[j][1])));
    }
    return out;
  }
}
