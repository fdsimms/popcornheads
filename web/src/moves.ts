import { CREAM, HAIR, MY, RED, ROSE, type Stir, bit, heartD, num, oval, pen, solid, starD, turn } from "./draw.ts";
import { DOING, KISS, blown, gum, pucker } from "./parts.ts";
import { ACHOO, ACTS, type ActId, type Side } from "../../shared/idle.ts";
import type { Outfit } from "../../shared/outfit.ts";

// How a face looks at every moment of what it does by itself (shared/idle.ts says who does what, and when). Everything starts and ends the way a face
// always is, so nothing jumps. Eyes are never shut for long, because that's how somebody says they can't make it, and a mouth that's chewing never turns down.

/** A whole face at one moment. What isn't here is as it always is. `x` and `y` are where it looks, each way from -1 to 1. */
export interface Moves extends Stir {
  x?: number;
  y?: number;
  /** Another mouth, or how far the mouth has moved and how big it is. */
  mouth?: string;
  mx?: number;
  my?: number;
  mouthSize?: number;
  squeezed?: boolean;
  /** Something that comes off the face, in front of the box. */
  off?: string;
  /** How far down the face is, and how far the box leans, in degrees. */
  down?: number;
  lean?: number;
  /** For a sneeze where popcorn is only a picture (everywhere but on Now): what has jumped out and where it is, how far the hat tips, and the word. */
  popped?: { v: number; at: string }[];
  tip?: number;
  word?: { text: string; at: string };
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);
/** What something is `t` seconds in: a time, what it is then, the next time, what it is by then, and so on. */
export const at = (t: number, ...keys: number[]) => {
  if (t <= keys[0]) return keys[1];
  for (let i = 2; i < keys.length; i += 2) if (t <= keys[i]) return keys[i - 1] + (keys[i + 1] - keys[i - 1]) * ease((t - keys[i - 2]) / (keys[i] - keys[i - 2]));
  return keys[keys.length - 1];
};
/** Back and forth, that many times a second. */
export const wave = (t: number, times: number) => Math.sin(t * Math.PI * 2 * times);
/** Shut for a moment. */
export const blink = (t: number, from: number) => at(t, from, 0, from + 0.07, 1, from + 0.12, 1, from + 0.2, 0);

export const smile = (w = 8) => pen(`M${60 - w} ${MY - 2.4}Q60 ${MY + 4} ${60 + w} ${MY - 2.4}`, 2.5);
export const chewing = (t: number) => {
  const w = 5.2 + wave(t, 3.2) * 1.3, h = 1.6 + wave(t, 3.2) * 1.5;
  return pen(`M${num(60 - w)} ${num(MY - h / 2)}Q60 ${num(MY + h * 1.4)} ${num(60 + w)} ${num(MY - h / 2)}`, 2.6);
};
const licking = (x: number) => solid(oval(x, MY + 1.6 + (1 - Math.abs(x - 60) / 7) * 1.6, 3.3, 2.8), ROSE, HAIR);
/** An open mouth that's `w` and `h` across from its middle, with a tongue once there's room for one. */
export const agape = (w: number, h: number) => {
  const y = MY - 3 + h, up = h * 0.42;
  return bit(oval(60, num(y), num(w), num(h))) + (h > 5 ? bit(`M${num(60 - w * 0.68)} ${num(y + h * 0.66)}Q60 ${num(y + up * 0.2)} ${num(60 + w * 0.68)} ${num(y + h * 0.66)}Q60 ${num(y + h * 1.2)} ${num(60 - w * 0.68)} ${num(y + h * 0.66)}Z`, "#D9756F") : "");
};

/** The two who look at each other: they see each other at `meet`, and look ahead again from `done`. */
const catching = (t: number, side: Side, meet: number, done: number): Moves => {
  const glad = at(t, meet, 0, meet + 0.2, 1, done - 0.1, 1, done + 0.2, 0);
  return { x: side * at(t, 0, 0, 0.13, 1.1, done, 1.1, done + 0.18, 0), y: 0.05, mouthSize: 1 + glad * 0.26, brow: glad * -2.6, down: -glad };
};

/** What jumps out of a box where popcorn is only a picture: where from, how fast across and up, how fast it turns, and when it's gone. */
const OUT = [
  { v: 1, x: 66, y: 10, across: 34, up: 176, turn: 260, till: 1.16 },
  { v: 4, x: 42, y: 16, across: -58, up: 160, turn: -190, till: 1.08 },
  { v: 7, x: 82, y: 18, across: 86, up: 150, turn: 330, till: 1.22 },
  { v: 10, x: 54, y: 6, across: -20, up: 186, turn: -120, till: 1.32 },
  { v: 13, x: 80, y: 28, across: 132, up: 112, turn: 230, till: 1.26 },
];
const sneeze = (t: number, side: Side, _: Outfit, pictured: boolean): Moves => {
  const s = t - ACHOO;
  if (s < 0) {
    // In, and in again.
    const lid = at(t, 0, 0, 0.45, 0.55, 0.62, 0.35, 0.95, 0.7), w = at(t, 0.05, 1.6, 0.45, 3.6, 0.6, 2.8, 0.98, 5);
    return { lid, brow: at(t, 0, 0, 0.9, -3.4), mouth: agape(num(w), num(w * 1.2)), lean: -side * at(t, 0, 0, 0.45, 2.5, 0.6, 1.6, 0.98, 7), down: at(t, 0, 0, 0.95, -1.6) };
  }
  // Each grows back in the box as it goes, so they aren't all there again at once.
  const left = pictured ? OUT.filter((o) => s < o.till) : [], popped = left.length ? left.map((o) => flown(s, o, side)) : undefined;
  const word = pictured && s < 1.15 ? { text: "Achoo!", at: `translate(${60 + side * 10} ${num(at(s, 0, 30, 0.16, 12, 1, 12, 1.15, 6))}) rotate(${side * 7}) scale(${num(at(s, 0, 0.3, 0.16, 1.14, 0.26, 1, 0.95, 1, 1.15, 0.2))})` } : undefined;
  const lean = side * at(s, 0, -7, 0.08, 10, 0.24, 6, 0.5, 3, 0.7, -1.4, 0.9, 0), tip = pictured ? side * at(s, 0, 0, 0.1, 13, 0.3, -7, 0.5, 4, 0.7, 0) : undefined;
  if (s < 0.45) return { squeezed: true, mouth: DOING.open(), lean, down: 1.4, tip, popped, word };
  return { lid: Math.max(blink(s, 0.5), blink(s, 0.76)), mouth: s < 0.95 ? DOING.bare() : undefined, lean, down: at(s, 0.45, 1.4, 0.7, 0), tip, popped, word };
};
/** Up, over and down, until it's gone. The far ones go the way the sneeze does. */
const flown = (s: number, { v, x, y, across, up, turn: spin, till }: (typeof OUT)[number], side: Side) => ({
  v,
  at: `translate(${num(60 + side * (x - 60 + across * s))} ${num(y - up * s + 200 * s * s)}) rotate(${num(side * spin * s)}) scale(${num(at(s, 0, 0.7, 0.1, 1, till - 0.18, 1, till, 0.3))})`,
});

export const MOVES: Record<ActId, (t: number, side: Side, outfit: Outfit, pictured: boolean) => Moves> = {
  glance: (t, side) => {
    const far = at(t, 0, 0, 0.12, 1, 1.35, 1, 1.5, 0);
    return { x: side * far, y: far * -0.15, lid: blink(t, 1.32) };
  },
  // Then it goes down in one swallow.
  munch: (t, side) => (t < 1.5 ? { mouth: chewing(t), mx: side * wave(t, 1.6) * 2, my: wave(t, 3.2) * 0.9 } : { mouth: t < 2.1 ? smile(5) : undefined, my: at(t, 1.5, 0, 1.66, -1.6, 1.85, 0.6, 2, 0), lid: at(t, 1.5, 0, 1.6, 1, 1.85, 1, 2, 0) }),
  lick: (t, side) => ({ x: 0.01, y: at(t, 0, 0, 0.15, -1.15, 1.5, -1.15, 1.7, 0), mouth: t > 0.35 && t < 1.55 ? licking(num(60 + side * at(t, 0.4, 7, 1.4, -7))) + smile() : undefined }),
  yawn: (t, side) => {
    const wide = at(t, 0.1, 0, 0.8, 0.82, 1.6, 1, 2, 0), shiver = t > 1 && t < 1.7 ? wave(t, 6) * 0.25 : 0;
    return {
      lid: Math.max(at(t, 0.1, 0, 0.5, 0.5, 0.9, 1, 1.65, 1, 2.05, 0), blink(t, 2.5)),
      brow: at(t, 0.1, 0, 0.8, -4, 1.6, -4.6, 2.05, 0),
      mouth: t < 0.1 ? undefined : t < 2 ? agape(num(2 + wide * 6 + shiver), num(1.4 + wide * 10)) : t < 2.9 ? chewing(t * 0.7) : undefined,
      lean: -side * wide * 4,
      down: wide * -1.6,
    };
  },

  starry: (t) => ({ spin: at(t, 0, 0, 1.2, 72), size: at(t, 0, 1, 0.3, 1.25, 0.65, 0.86, 1.05, 1.14, 1.35, 1) }),
  hearts: (t) => ({ size: at(t, 0, 1, 0.12, 1.42, 0.3, 1, 0.42, 1.3, 0.65, 1, 0.95, 1, 1.07, 1.42, 1.25, 1, 1.37, 1.3, 1.6, 1) }),
  dizzy: (t) => ({ spin: at(t, 0, 0, 1.8, 720), mx: at(t, 0, 0, 0.3, 1, 1.5, 1, 1.8, 0) * wave(t, 0.8) * 1.4 }),
  roll: (t, side) => ({ roll: side * at(t, 0.05, 0, 1.25, Math.PI * 2), droop: at(t, 0, 0, 0.2, -2.4, 1.25, -2.4, 1.5, 0) }),
  waggle: (t) => ({ brow: at(t, 0, 0, 0.12, -4.5, 0.28, 0, 0.42, -4.5, 0.6, 0, 0.74, -4.5, 1.05, 0), mouthSize: at(t, 0, 1, 0.2, 1.16, 0.9, 1.16, 1.1, 1) }),
  wink: (t) => ({ open: at(t, 0, 0, 0.12, 1, 0.55, 1, 0.65, 0), mouthSize: at(t, 0.55, 1, 0.7, 1.25, 1.05, 1.25, 1.2, 1), my: at(t, 0.55, 0, 0.7, -0.6, 1.2, 0) }),
  // Almost off, and then awake with a start.
  nod: (t) => ({ droop: at(t, 0, 0, 1.15, 6, 1.4, 6, 1.5, -5, 1.95, -5, 2.35, 0), down: at(t, 0, 0, 1.3, 1.8, 1.48, -1.2, 1.7, 0) }),
  suspect: (t, side) => ({ x: side * at(t, 0, 0, 0.3, -1, 0.7, -1, 1.7, 1, 2.1, 1, 2.4, 0) }),
  check: (t) => ({ x: at(t, 0, 1, 0.18, -1, 1.35, -1, 1.55, 1), y: 0.01 }),
  sweat: (t) => ({ drop: t < 1.2 ? at(t, 0, 0, 1.2, 1) : at(t, 1.25, 1, 1.26, 0), x: t < 1.4 ? wave(t, 5) * 0.12 : 0, mx: t < 1.4 ? wave(t, 9) * 0.5 : 0 }),
  doubt: (t, side) => ({ brow: at(t, 0, 0, 0.18, -3.4, 1.1, -3.4, 1.35, 0), x: side * at(t, 0, 0, 0.2, 0.7, 1.1, 0.7, 1.3, 0) }),
  flutter: (t) => ({ lid: t < 0.88 ? Math.max(0, Math.sin((t * Math.PI) / 0.22)) : 0 }),
  giggle: (t) => ({ down: t < 1.2 ? -Math.abs(wave(t, 2.5)) * 2.6 : 0, mouthSize: 1 + (t < 1.2 ? Math.abs(wave(t, 2.5)) * 0.12 : 0) }),
  around: (t, side) => {
    const turned = at(t, 0.15, 0, 1.4, Math.PI * 2), far = at(t, 0, 0, 0.18, 1, 1.4, 1, 1.6, 0);
    return { x: side * Math.sin(turned) * far, y: -Math.cos(turned) * far };
  },
  bubble: (t) => {
    if (t < 1.6) return { mouth: gum(num(at(t, 0, 7.4, 1.5, 14.6) + (t > 1.2 ? wave(t, 9) * 0.35 : 0))), y: at(t, 0, 0, 0.3, 0.7), brow: at(t, 0, 0, 1.5, -2) };
    if (t < 1.95) return { mouth: turn(`translate(60 ${MY + 1})`, bit(starD(0, 0, num(at(t, 1.6, 9, 1.72, 13)), 0.7), "#F2A0C4") + bit(oval(0, 0, 3))), lid: 1 };
    return { mouth: gum(num(at(t, 1.95, 1.6, 2.6, 7.4))), lid: at(t, 1.95, 1, 2.1, 0) };
  },
  // The heart that's always there is the one that goes, and then there's a new one, so there are never two (the owner's choice, 27 December 2026).
  // Lipstick has none of its own, so there's one only while it's blown.
  kiss: (t, _, { mouth }) => {
    const [x, y, r] = KISS, mine = mouth === "kiss", go = 0.42, gone = t - go;
    const heart = gone < 1.7 ? (mine || gone > 0 ? [at(gone, 0, mine ? x : 66, 0.6, 96, 1.7, 122) + at(gone, 0.3, 0, 0.7, 1) * wave(gone, 1.1) * 3, y - at(gone, 0, 0, 0.6, 12, 1.7, 74), at(gone, 0, mine ? r : 0.4, 0.4, 6.4, 1.4, 6, 1.7, 1.6)] : null) : mine && t > 2.2 ? [x, y, at(t, 2.2, 0.2, 2.36, r * 1.3, 2.5, r)] : null;
    return {
      mouth: mine ? pucker() : undefined,
      mouthSize: at(t, 0, 1, 0.2, 0.76, 0.46, 1.2, 0.8, 1),
      lid: at(t, 0.05, 0, 0.2, 1, 0.55, 1, 0.7, 0),
      off: heart ? (gone > 0 && gone < 1.7 ? floating(heart) : blown(num(heart[0]), num(heart[1]), num(heart[2]))) : undefined,
    };
  },
  twitch: (t, side) => ({ my: t < 0.9 ? -Math.abs(wave(t, 3.4)) * 1.5 : 0, mx: t < 0.9 ? side * wave(t, 1.7) * 1.2 : 0 }),
  nibble: (t) => ({ my: t < 0.95 ? Math.abs(wave(t, 4.2)) * 1.7 : 0, lid: at(t, 0, 0, 0.1, 0.25, 0.85, 0.25, 1, 0) }),
  wag: (t) => ({ mx: t < 1 ? wave(t, 2.5) * 2.2 : 0, mouthSize: at(t, 0, 1, 0.12, 1.12, 0.95, 1.12, 1.1, 1) }),

  over: (t, side) => catching(t, side, 1.05, 2.2),
  back: (t, side) => catching(t, side, 0.5, 1.6),
  sneeze,
  think: (t) => ({ x: at(t, 0, 0.625, 0.2, -0.62, 1.7, -0.62, 1.9, 0.625), y: -0.9375, mx: at(t, 0.2, 0, 0.45, -4, 1.6, -4, 1.9, 4, 2.6, 4, 2.9, 0), brow: at(t, 0.2, 0, 0.45, -1.8, 1.6, -1.8, 1.8, 0) }),
  peek: (t, side) => ({ peek: at(t, 0, 0, 0.3, 1, 1.75, 1, 1.9, 0), x: side * at(t, 0.4, 0, 0.55, 1, 1, 1, 1.15, -1, 1.65, -1) }),
};
/** A heart on its way, with a little shine once it's big enough. */
const floating = ([x, y, r]: number[]) => solid(heartD(num(x), num(y), num(r)), RED, 1.4) + (r > 4 ? bit(oval(num(x - r * 0.42), num(y - r * 0.4), num(r * 0.18)), CREAM) : "");

/** A blink, `t` seconds in, or 0 when it's over. */
export const BLINK = 0.2;
export const blinkAt = (t: number) => (t < 0 || t > BLINK ? 0 : blink(t, 0));
/** How somebody's face is `t` seconds into something, or null when they're done. */
export const movesAt = (act: ActId, t: number, side: Side, outfit: Outfit, pictured: boolean) => (t < ACTS[act].takes ? MOVES[act](Math.max(0, t), side, outfit, pictured) : null);
