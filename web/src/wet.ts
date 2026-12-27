import { CREAM, EY, HAIR, MY, ROSE, THIN, bit, num, oval, pen, solid } from "./draw.ts";
import { type Moves, agape, at, blink, chewing, smile, wave } from "./moves.ts";
import { DOING, MOUTHS, tear } from "./parts.ts";
import type { Side } from "../../shared/idle.ts";
import type { Outfit } from "../../shared/outfit.ts";
import type { Takes } from "../../shared/wet.ts";

// How a face looks while it's raining on it (shared/wet.ts says who takes it how). As in moves.ts, everything starts and ends the way a face always is, and
// eyes are never shut for long. The whole rain is about 7 seconds, and then everybody shakes it off, which is in toss.ts.

/** Mouth open, tongue out, to catch some. */
const catching = () => {
  const y = MY - 5;
  return bit(oval(60, y + 6.4, 8.6, 8)) + solid(`M54.6 ${y + 8}Q60 ${y + 5.6} 65.4 ${y + 8}V${y + 14}Q65 ${y + 19} 60 ${y + 19}Q55 ${y + 19} 54.6 ${y + 14}Z`, ROSE, HAIR) + pen(`M60 ${y + 9.4}V${y + 15}`, 1.1, "#C96A7E");
};
/** Teeth that can't keep still. */
const chattering = (t: number) => {
  const gap = num((Math.sin(t * 58) + 1) * 1.5), y = MY - 3.4;
  return solid(`M50.6 ${y}Q60 ${y - 1.4} 69.4 ${y}V${num(y + 7 + gap)}Q60 ${num(y + 8.4 + gap)} 50.6 ${num(y + 7 + gap)}Z`, CREAM, THIN) + (gap > 0.9 ? bit(`M51.2 ${num(y + 3.6)}H68.8V${num(y + 3.6 + gap)}H51.2Z`) : pen(`M51 ${num(y + 3.8)}H69`, 1)) + pen(`M55.4 ${y - 0.4}V${num(y + 7 + gap)}M60 ${y - 0.6}V${num(y + 7.6 + gap)}M64.6 ${y - 0.4}V${num(y + 7 + gap)}`, 0.9);
};
/** One that's big enough to follow with your eyes, `u` of the way from over their head to `y`. */
const falling = (x: number, y: number, u: number) => (u <= 0 || u >= 1 ? "" : tear(num(x), num(-26 + (y + 26) * u * u), 5.2));
const splat = (x: number, y: number, s: number) => (s < 0 || s > 0.26 ? "" : pen([-68, -34, 34, 68].map((a) => { const r = (a * Math.PI) / 180, i = 4 + s * 34, o = i + 5.4 - s * 12; return `M${num(x + Math.sin(r) * i)} ${num(y - Math.cos(r) * i)}L${num(x + Math.sin(r) * o)} ${num(y - Math.cos(r) * o)}`; }).join(""), 2.5, "#BFE6F7"));

/** When each drop is caught, or isn't, and how far to the side it comes down. */
const DROPS = [[1.75, 7, true], [3.15, -8, false], [4.6, 4, true]] as const, FALLS = 0.62;
const catches = (t: number, side: Side): Moves => {
  const [when, x, got] = DROPS.find(([w]) => t < w + 0.75) ?? DROPS[2], s = t - when, over = side * x;
  const ready = at(t, 0.75, 0, 1.05, 1, 5.3, 1, 5.6, 0), to = got ? MY + 6 : EY - 5;
  if (t > 5.4) return { mouthSize: at(t, 5.4, 1, 5.6, 1.2, 6.3, 1.2, 6.5, 1), lid: blink(t, 5.5) };
  // Over to where it's coming down, and back between them.
  const lean = side * at(s, -FALLS - 0.35, 0, -FALLS + 0.1, x * 0.75, 0.3, x * 0.75, 0.7, 0);
  const off = falling(60 + over * (got ? 0.6 : 0.2), to, (s + FALLS) / FALLS) + splat(60 + over * 0.2, to, got ? -1 : s);
  if (s >= 0 && !got && s < 0.5) return { squeezed: true, mouth: DOING.ouch(), lean: lean + wave(s, 7) * 2, down: 1.2, off };
  if (s >= 0 && got && s < 0.62) return { mouth: s < 0.1 ? catching() : s < 0.4 ? chewing(s * 1.2) : smile(9), y: -0.3, lid: at(s, 0.08, 0, 0.16, 1, 0.3, 1, 0.4, 0), brow: -2, down: s < 0.4 ? -wave(s, 2.5) * 1.6 : 0, lean, off };
  return { y: -1.15 * ready, x: over * 0.04 * ready, mouth: ready > 0.5 ? catching() : undefined, mx: over * 0.25 * ready, brow: -2.4 * ready, lean, off };
};

/** What runs down onto somebody's forehead from the rim, and off their chin. */
const DRIPS = [[1.9, -5], [3.35, 7], [4.75, -1]] as const;
const dripping = (t: number, side: Side) => DRIPS.map(([when, x]) => {
  const s = t - when, u = Math.max(0, s - 0.55) / 0.4;
  return s < 0 || u >= 1 ? "" : tear(num(60 + side * x), num(74 + 78 * u * u), num(at(s, 0, 0.6, 0.5, 4.4)));
}).join("");
const glares = (t: number, side: Side, outfit: Outfit): Moves => {
  const [when] = DRIPS.findLast(([w]) => t > w) ?? [9], s = t - when, sour = at(t, 0.7, 0, 1, 1, 6.2, 1, 6.6, 0);
  const own = ["frown", "pout", "gritted", "wobbly", "serious"].includes(outfit.mouth);
  return {
    // Up at the sky, then at nobody, then at whoever is having fun beside them.
    y: at(t, 0.7, 0, 0.95, -1.2, 1.6, -1.2, 1.8, 0.3, 5.9, 0.3, 6.2, 0), x: side * at(t, 2.6, 0, 2.8, 1.2, 3.2, 1.2, 3.35, 0, 4, 0, 4.2, -1.2, 4.7, -1.2, 4.9, 0),
    brow: sour * 2.6, droop: sour * 2.6, down: sour * 2.2, lean: 0, mouth: own || sour < 0.5 ? undefined : MOUTHS.serious("in"), off: dripping(t, side),
    lid: when < 9 ? at(s, 0.72, 0, 0.88, 1, 1.02, 1, 1.2, 0) : 0,
  };
};
const shivers = (t: number, side: Side): Moves => {
  const cold = at(t, 0.8, 0, 1.2, 1, 6.1, 1, 6.5, 0);
  return { lean: wave(t, 11) * 1.5 * cold, mx: wave(t, 9) * 0.6 * cold, down: 2.4 * cold, brow: -1.6 * cold, mouth: cold > 0.4 ? chattering(t) : undefined, x: side * at(t, 1.6, 0, 1.8, -0.9, 2.9, -0.9, 3.1, 0.9, 4.2, 0.9, 4.4, 0), y: at(t, 0.8, 0, 1, -0.9, 1.5, -0.9, 1.7, 0.3, 6.1, 0.3, 6.4, 0), lid: Math.max(blink(t, 1.55), blink(t, 3), blink(t, 3.3), blink(t, 5)) };
};
/** Face up, swaying, with whatever mouth they have. */
const enjoys = (t: number, side: Side): Moves => {
  const on = at(t, 0.8, 0, 1.2, 1, 5.7, 1, 6.2, 0);
  return { y: -1.1 * on, brow: -2.4 * on, lean: side * wave(t - 0.8, 0.62) * 6 * on, down: -Math.abs(wave(t, 0.62)) * 1.6 * on, mouthSize: 1 + 0.16 * on, lid: Math.max(blink(t, 1.7), blink(t, 2.9), blink(t, 4.3), blink(t, 4.56)) };
};
/** Nice and dry, and looking at whoever isn't. */
const dry = (t: number, side: Side): Moves => {
  const on = at(t, 0.9, 0, 1.2, 1, 6, 1, 6.4, 0);
  return { x: side * at(t, 0.5, 0, 0.7, 0, 1.2, 0, 1.4, 1.1, 2.8, 1.1, 3, -1.1, 4.5, -1.1, 4.7, 0, 5.4, 0), y: at(t, 0.4, 0, 0.55, -1, 1, -1, 1.2, 0.1, 6, 0.1, 6.2, 0), brow: at(t, 1.4, 0, 1.6, -3, 1.8, 0, 3, 0, 3.2, -3, 3.4, 0), mouthSize: 1 + 0.26 * on, down: -Math.abs(wave(t, 0.8)) * 1.4 * on, lid: Math.max(blink(t, 2.86), blink(t, 5.2)) };
};
/** Still hasn't said, and now it's raining on their kernels, too. */
const waits = (t: number, side: Side): Moves => {
  const on = at(t, 0.7, 0, 1, 1, 6, 1, 6.4, 0);
  return { y: -0.9375 - 0.2 * on, x: at(t, 0.7, 0.625, 1, side * 0.9, 2.6, side * 0.9, 2.8, side * -0.9, 4.4, side * -0.9, 4.7, 0.625), brow: -2 * on, lean: wave(t, 7) * 0.8 * on, lid: Math.max(blink(t, 1.4), blink(t, 2.5), blink(t, 2.76), blink(t, 4.1), blink(t, 5.3)), mouth: on > 0.5 ? agape(3.4, 2.6) : undefined };
};
/** It only drums on their lid. They have a look, and leave it at that. */
const lid = (t: number, side: Side): Moves => ({ peek: at(t, 1.2, 0, 1.5, 1, 3.4, 1, 3.6, 0), y: at(t, 1.5, 0, 1.7, -1, 2.4, -1, 2.6, 0), x: side * at(t, 2.4, 0, 2.6, 1, 3.4, 1, 3.6, 0) });

const HOW: Record<Takes, (t: number, side: Side, outfit: Outfit) => Moves> = { catches, glares, shivers, enjoys, dry, waits, lid };

/** How a face is `s` seconds into the rain. `done` is how long ago they shook it off, or less than 0 until they have. `lag` is how much later than the first this one notices, in seconds. */
export function wetMoves(takes: Takes, s: number, done: number, side: Side, lag: number, outfit: Outfit): Moves {
  // Is it really over?
  if (done > 0 && takes !== "lid") {
    const up = at(done, 0.15, 0, 0.35, 1, 1, 1, 1.2, 0);
    return { ...(takes === "waits" ? {} : { y: -1.1 * up, x: side * 0.4 * up }), brow: -2 * up, lid: Math.max(blink(done, 0.02), blink(done, 1.05)), mouthSize: at(done, 1.1, 1, 1.25, 1.2, 1.5, 1.2, 1.7, 1) };
  }
  const t = s - lag, moves = HOW[takes](t, side, outfit);
  // The first one gets everybody by surprise.
  return takes === "lid" || takes === "dry" || t > 0.7 ? moves : { ...moves, lid: Math.max(blink(t, 0.3), moves.lid ?? 0), brow: at(t, 0.3, 0, 0.42, -3, 0.7, moves.brow ?? 0), down: at(t, 0.28, 0, 0.36, 1.8, 0.6, 0) };
}
