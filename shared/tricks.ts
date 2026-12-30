import type { Outfit } from "./outfit.ts";

// What happens on Now when someone taps what a box is holding: which trick goes with what, how the arm moves, and how a flare burns. All of it
// is worked out from how long ago it began, so when the remote stops the popcorn, it stops these too. What each does to everyone else is in
// toss.ts. Something new to hold only gets held up until it has a trick here.

/** `raise` is only holding it up. */
export type Trick = "flare" | "fireworks" | "remote" | "clap" | "torch" | "wave" | "sword" | "umbrella" | "toucan" | "balloon" | "raise" | "cash" | "crab" | "soda" | "handful" | "pizza" | "fling" | "jump" | "clink" | "gull" | "spray" | "scent" | "selfie" | "croissant" | "flip" | "sing" | "macaron" | "bop" | "spell" | "toast" | "unlock" | "tear";
const TRICKS: Partial<Record<Outfit["hand"], Trick>> = { "flare-gun": "flare", "gold-flare-gun": "fireworks", remote: "remote", clapperboard: "clap", torch: "torch", "foam-finger": "wave", sword: "sword", machete: "sword", coconut: "umbrella", toucan: "toucan", balloon: "balloon", money: "cash", "hermit-crab": "crab", soda: "soda", popcorn: "handful", pizza: "pizza", controller: "jump", "just-married": "clink", "bow-and-arrow": "gull" , champagne: "spray", perfume: "scent", "camera-phone": "selfie", croissant: "croissant", "omelette-pan": "flip", microphone: "sing", macarons: "macaron", baguette: "bop", wand: "spell", goblet: "toast", "gold-key": "unlock", ticket: "tear" };
export const trickOf = (hand: Outfit["hand"]): Trick => TRICKS[hand] ?? "raise";
/** Whether it keeps popcorn off whoever is holding it, for as long as it's up. */
export const blocks = (hand: Outfit["hand"]) => ["sword", "umbrella"].includes(trickOf(hand));
/** How long the arm takes, in seconds. */
export const TAKES: Record<Trick, number> = { flare: 1.05, fireworks: 2, remote: 0.6, clap: 1.1, torch: 1.7, wave: 1.15, sword: 2.3, umbrella: 4.6, toucan: 0.45, balloon: 0.4, raise: 0.5, cash: 0.95, crab: 0.45, soda: 2.05, handful: 0.65, pizza: 0.66, fling: 0.55, jump: 0.3, clink: 1.5, gull: 2.5, spray: 3, scent: 1.05, selfie: 2.55, croissant: 0.66, flip: 1.3, sing: 3.3, macaron: 0.5, bop: 0.95, spell: 1, toast: 1.2, unlock: 0.9, tear: 0.7 };
/** When in that it happens: the shot, everything stopping, the clap, the flame at its biggest, the first hop. */
export const WHEN: Record<Trick, number> = { flare: 0.17, fireworks: 0.17, remote: 0.16, clap: 0.27, torch: 0.3, wave: 0.14, sword: 0, umbrella: 0.1, toucan: 0.16, balloon: 0, raise: 0, cash: 0.12, crab: 0.16, soda: 0.5, handful: 0.17, pizza: 0.24, fling: 0.17, jump: 0.05, clink: 0.32, gull: 1.5, spray: 0.5, scent: 0.24, selfie: 0.5, croissant: 0.24, flip: 0.2, sing: 0.24, macaron: 0.12, bop: 0.3, spell: 0.3, toast: 0.3, unlock: 0.34, tear: 0.2 };

/** `turn` is in degrees, and `up` in the units of the drawing. `part` is for the one piece of it that moves: how far the stick is turned, how big the flame is, whether the remote's light is on, how far the two goblets lean in, in degrees, how far a bow's string is pulled, how much champagne froths, whether a perfume's bulb is squeezed, or how bright a flash is, from 0 to 1. `near` is how close a slice of pizza or a croissant is to their mouth, how far a bow has been turned to what it's aimed at, how far over to one side perfume is held, how close a microphone is to their mouth, or how far a baguette has gone to whoever it's for, from 0 to 1. */
export interface Arm { turn: number; up: number; part: number; near?: number }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const ramp = (s: number, a: number, b: number) => { const t = clamp((s - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Up between the first two and down again between the last two. */
const hold = (s: number, a: number, b: number, c: number, d: number) => ramp(s, a, b) * (1 - ramp(s, c, d));
/** Which way an arrow points when nobody is using the bow it's on, in degrees from straight up. */
export const BOW = 76;
/** How far the stick of a clapperboard is turned when nobody is using it, in degrees. */
export const AJAR = -14;

/** Where the arm is `s` seconds in. With less motion (`still`) it stays put, and only the piece moves. */
export function armOf(trick: Trick, s: number, still: boolean, sides?: readonly [number, number]): Arm {
  const arm = moved(trick, s, sides);
  return still ? { ...arm, turn: 0, up: 0, near: 0 } : arm;
}
function moved(trick: Trick, s: number, sides?: readonly [number, number]): Arm {
  if (trick === "flare") {
    const kick = s > WHEN.flare ? Math.exp(-(s - WHEN.flare) * 11) : 0, aim = hold(s, 0, 0.13, 0.72, 1.05);
    return { turn: -34 * aim - 12 * kick, up: 9 * aim - 11 * kick, part: 0 };
  }
  if (trick === "fireworks") {
    const aim = hold(s, 0, 0.13, 1.6, 2);
    let kick = 0;
    for (let i = 0; i < SHELLS; i++) { const since = s - WHEN.fireworks - i * APART; if (since > 0) kick = Math.min(1, since / 0.05) * Math.exp(-Math.max(0, since - 0.05) * 10); }
    return { turn: -34 * aim - 12 * kick, up: 9 * aim - 9 * kick, part: 0 };
  }
  if (trick === "remote") { const out = hold(s, 0, 0.13, 0.3, 0.6); return { turn: -18 * out, up: 9 * out, part: s > 0.13 && s < 0.36 ? 1 : 0 }; }
  if (trick === "clap") {
    const stick = s < 0.21 ? AJAR - 34 * ramp(s, 0, 0.19) : s < WHEN.clap ? (AJAR - 34) * (1 - (s - 0.21) / (WHEN.clap - 0.21)) : AJAR * ramp(s, 0.85, 1.1);
    return { turn: -5 * hold(s, 0, 0.18, 0.21, 0.29), up: 12 * hold(s, 0, 0.18, 0.8, 1.1) - (s > WHEN.clap ? 5 * Math.exp(-(s - WHEN.clap) * 16) : 0), part: stick };
  }
  if (trick === "torch") return { turn: 0, up: 11 * hold(s, 0, 0.22, 1.35, 1.7), part: 1 + (1.15 + Math.sin(s * 43) * 0.09 + Math.sin(s * 27) * 0.07) * hold(s, 0.12, WHEN.torch, 1.15, 1.6) };
  if (trick === "sword") {
    const on = hold(s, 0, 0.12, 2, 2.3);
    return { turn: (-14 + Math.sin(s * 9) * 3) * on, up: (9 + Math.sin(s * 18) * 1.5) * on, part: 0 };
  }
  if (trick === "umbrella") return { turn: 0, up: 9 * hold(s, 0, 0.14, 4.2, 4.6), part: 0 };
  if (trick === "toucan") return { turn: 0, up: 10 * Math.sin(Math.PI * 2 * clamp(s / 0.45, 0, 1) + Math.PI) * (s < 0.22 ? 0.6 : 1), part: 0 };
  if (trick === "balloon") return { turn: 0, up: 7 * Math.sin(Math.PI * clamp(s / 0.4, 0, 1)), part: 0 };
  if (trick === "cash") return { turn: (8 - Math.cos(Math.max(0, s - 0.04) * 37) * 20) * hold(s, 0, 0.08, 0.58, 0.8), up: 15 * hold(s, 0, 0.12, 0.62, 0.95), part: 0 };
  if (trick === "crab") return { turn: 0, up: 9 * Math.sin(Math.PI * 2 * clamp(s / 0.45, 0, 1) + Math.PI) * (s < 0.22 ? 0.6 : 1), part: 0 };
  if (trick === "soda") {
    // It's shaken, and then it goes off and pushes the hand down.
    const shaking = hold(s, 0, 0.08, 0.42, 0.5), going = hold(s, 0.5, 0.56, 1.35, 1.6);
    return { turn: Math.sin(s * 62) * 13 * shaking + Math.sin(s * 47) * 2.5 * going, up: 9 * shaking + (2 + Math.sin(s * 71) * 1.4) * going, part: 0.35 * ramp(s, 0.12, 0.48) + 0.65 * ramp(s, 0.48, 0.58) - ramp(s, 1.7, 2.05) };
  }
  if (trick === "handful") return { turn: -7 * hold(s, 0.08, 0.17, 0.3, 0.6), up: -5 * hold(s, 0, 0.08, 0.09, 0.2) + 18 * hold(s, 0.1, 0.22, 0.28, 0.65), part: 0 };
  if (trick === "pizza" || trick === "croissant") { const at = hold(s, 0, 0.19, 0.34, 0.64); return { turn: -87 * at, up: 0, near: at, part: 0 }; }
  if (trick === "fling") return { turn: 42 * hold(s, 0, 0.12, 0.13, 0.18) - 40 * hold(s, 0.13, 0.2, 0.26, 0.55), up: 12 * hold(s, 0.02, 0.17, 0.26, 0.55), part: 0 };
  if (trick === "jump") return { turn: 0, up: -4 * hold(s, 0, 0.05, 0.08, 0.3), part: hold(s, 0, 0.04, 0.14, 0.3) };
  // Back, and then flicked at them.
  if (trick === "spell") return { turn: 26 * hold(s, 0, 0.14, 0.16, 0.3) - 24 * hold(s, 0.2, WHEN.spell, 0.62, 1), up: 14 * hold(s, 0, 0.18, 0.62, 1), part: 0 };
  if (trick === "toast") return { turn: -9 * hold(s, 0.05, WHEN.toast, 0.75, 1.2), up: 19 * hold(s, 0, WHEN.toast, 0.8, 1.2), part: 0 };
  // Put out, and turned one way like a key in a lock.
  if (trick === "unlock") return { turn: 52 * hold(s, 0.2, WHEN.unlock, 0.6, 0.85), up: 10 * hold(s, 0, 0.18, 0.6, 0.9), part: 0 };
  if (trick === "tear") return { turn: -30 * hold(s, 0.1, WHEN.tear, 0.3, 0.6), up: 12 * hold(s, 0, 0.12, 0.35, 0.7), part: 0 };
  if (trick === "clink") {
    // They lean apart, meet, and rock where they stand.
    const m = WHEN.clink, since = s - m;
    const lean = s < 0.2 ? -15 * ramp(s, 0, 0.19) : since < 0 ? -15 + (MEET + 15) * ((s - 0.2) / (m - 0.2)) : MEET * Math.exp(-since * 14) - 8 * Math.sin(since * 21) * Math.exp(-since * 4.6);
    return { turn: 0, up: 17 * hold(s, 0, 0.2, 1, 1.45), part: lean };
  }
  if (trick === "gull") {
    // It's up before the seagull is down, and the string is let go all at once.
    const since = s - WHEN.gull, pull = since < 0 ? ramp(s, 0.82, 1.28) : -0.3 * Math.exp(-since * 11) * Math.sin(since * 60);
    return { turn: 0, up: AIMS * hold(s, 0.05, 0.42, 1.9, 2.3) - (since > 0 ? 44 * since * Math.exp(1 - since * 11) : 0), part: pull, near: hold(s, 0.05, 0.42, 1.9, 2.3) };
  }
  if (trick === "spray") {
    // It's shaken, and then the cork goes and it's held up. Then it's waved from one side to the other.
    const shaking = hold(s, 0, 0.08, 0.42, 0.5), going = hold(s, 0.5, 0.72, SPRAYS, 2.95);
    return { turn: Math.sin(s * 58) * 12 * shaking + (aimOf(s, sides) - LEANS + Math.sin(s * 53) * 1.2) * going, up: 8 * shaking + 32 * going, part: s < WHEN.spray ? 0 : 1 - ramp(s, SPRAYS, TAKES.spray) };
  }
  // `near` is how far it's over on the side of whoever gets it.
  if (trick === "scent") { const out = hold(s, 0, 0.18, 0.62, 1.05); return { turn: 0, up: 8 * out, part: s > WHEN.scent - 0.04 && s < 0.6 ? 1 : 0, near: out }; }
  if (trick === "selfie") {
    // Held up for all of them, with a flash each time.
    const up = hold(s, 0, 0.32, 2.15, 2.5), since = CLICKS.map((c) => s - c).filter((x) => x >= 0).at(-1);
    return { turn: 7 * up, up: 24 * up, part: since === undefined ? 0 : 1 - ramp(since, 0.1, 0.3) };
  }
  if (trick === "flip") {
    // Down, up again with a flick, and it gives a little when the omelette is back in it.
    const back = WHEN.flip + TURNS;
    return { turn: 12 * hold(s, 0, 0.1, 0.11, 0.2) - 15 * hold(s, 0.13, 0.24, 0.32, 0.6), up: -7 * hold(s, 0, 0.1, 0.11, 0.21) + 12 * hold(s, 0.13, 0.25, 0.32, 0.62) - 6 * hold(s, back - 0.02, back + 0.05, back + 0.07, TAKES.flip), part: 0 };
  }
  if (trick === "sing") {
    // Held just under their mouth, and it goes along with the song.
    const at = hold(s, 0, 0.22, 2.95, TAKES.sing);
    return { turn: (-40 + Math.sin((s * Math.PI * 2) / TEMPO) * 3) * at, up: (-25 + Math.sin((s * Math.PI * 2) / TEMPO) * 1.6) * at, part: 0, near: at };
  }
  if (trick === "macaron") return { turn: 0, up: -4 * hold(s, 0, 0.09, 0.11, 0.2) + 6 * hold(s, 0.1, 0.18, 0.22, 0.45), part: 0 };
  if (trick === "bop") {
    // Back over their shoulder, down on whoever it's for, and it bounces.
    const m = WHEN.bop, since = s - m, down = clamp((s - 0.17) / (m - 0.17), 0, 1) ** 2;
    return { turn: since < 0 ? -34 * ramp(s, 0, 0.16) * (1 - down) + SWUNG * down : (SWUNG - 24 * Math.sin(Math.min(1, since / 0.18) * Math.PI)) * (1 - ramp(s, 0.52, TAKES.bop)), up: 0, part: 0, near: hold(s, 0, 0.2, 0.52, TAKES.bop) };
  }
  if (trick === "wave") return { turn: Math.sin(s * 14) * 17 * hold(s, 0, 0.15, 0.85, 1.15), up: 18 * hold(s, 0, 0.14, 0.85, 1.15), part: 0 };
  return { turn: 0, up: 13 * Math.sin(Math.PI * clamp(s / TAKES.raise, 0, 1)), part: 0 };
}

/** How long a seagull takes to come down on somebody's head, how long after that it starts to eat, and how long two bites take it, in seconds. */
export const LANDS = 0.8, PECKS = 0.2, BITES = 0.42;
/** How far down its head is, from 0 to 1, this long after it landed. */
export const peckOf = (s: number) => Math.sin(clamp((s - PECKS) / BITES, 0, 1) * Math.PI * 2) ** 2;
/** How far a bow is held up to shoot, how far its string is pulled, and how far from the hand the end of its arrow is, in the units of the drawing. */
export const AIMS = 42, PULLS = 17, TIP_AT = 33;
/** One that's new pops up past its own size and back down to it, `s` seconds in. */
export const popIn = (s: number) => { const g = s / 0.26; return g >= 1 ? 1 : g < 0.6 ? 0.1 + (Math.max(0, g) / 0.6) * 1.15 : 1.25 - ((g - 0.6) / 0.4) * 0.25; };
/** A jump, for the controller: how fast it starts and how fast it comes down, in the units of the drawing. */
export const LEAPS = 385, FALLS = 1480, FLIPS = 0.44;
/** How far each of the two goblets leans in when they touch, in degrees. */
export const MEET = 8.5;
/** The hearts out of the goblets: how many make the big one, how much later each pair goes than the one before, and how long one is on its way. */
export const HEARTS = 20, PAIRS = 0.05, FLIES = 0.55;
/** When the big one is all there, and when it comes apart, in seconds since the clink. */
export const WHOLE = (HEARTS / 2) * PAIRS + FLIES, SPLITS = WHOLE + 1.2;
/** When it beats, and how long somebody has hearts for eyes. */
export const BEATS = [WHOLE + 0.08, WHOLE + 0.62], SMITTEN = 2.6;
/** How big it is then. */
export const beating = (s: number) => 1 + 0.15 * BEATS.reduce((sum, b) => sum + Math.sin(Math.PI * clamp((s - b) / 0.32, 0, 1)), 0);
/** Where each of them goes, for a big heart that reaches 1 to either side of the middle. They're the same distance apart all the way around, from the dip at the top. */
export const BIG_HEART: readonly (readonly [x: number, y: number])[] = (() => {
  const fine = Array.from({ length: 721 }, (_, i) => {
    const a = (i * Math.PI) / 360;
    return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16] as const;
  });
  const along = [0];
  for (let i = 1; i < fine.length; i++) along.push(along[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  return Array.from({ length: HEARTS }, (_, i) => fine[along.findIndex((d) => d >= (along[720] * i) / HEARTS)]);
})();
/** When champagne stops coming out of its bottle, in seconds since the tap, and how the bottle leans when nobody is using it, in degrees. */
export const SPRAYS = 2.5, LEANS = 12;
/** Which way it's sprayed then, in degrees from straight up: to the right, over to the left, and back. `sides` is how far over it goes to each, from 0 to 1. */
export function aimOf(s: number, [left, right]: readonly [number, number] = [1, 1]) {
  const over = Math.cos((Math.PI * 2 * Math.max(0, s - WHEN.spray)) / 2.5);
  return 50 * ((over * (left + right) + right - left) / 2);
}
/** How long an omelette is in the air before it's back in the pan, how long one beat of a song is, in seconds, and how far a baguette has turned when it hits somebody, in degrees. */
export const TURNS = 0.78, TEMPO = 0.56, SWUNG = 66;
/** When a camera phone goes off: never more often than this, because each is a flash. */
export const CLICKS: readonly number[] = [0.5, 1.15, 1.8];
/** A box's hop: how long it's off the ground, and how high, in the units of the drawing. */
export const HOPS = 0.42, HIGH = 30;
export const liftOf = (s: number) => (s < 0 || s > HOPS ? 0 : (HIGH * 4 * s * (HOPS - s)) / HOPS ** 2);
/** How long a wave takes to go the width of a box, in seconds. */
export const NEXT = 0.115;

/** A flare going up, and how long it burns once it's there, in seconds. */
export const CLIMB = 0.95, BURNS = 2.7;
/** How big a flare is, how much of it is left, and how far down it has floated, this long after it went off. */
export function burning(s: number): { scale: number; left: number; down: number; sway: number } {
  const open = s < 0.12 ? 0.3 + (s / 0.12) * 1.05 : 1.35 - 0.35 * ramp(s, 0.12, 0.34), out = 1 - ramp(s, BURNS - 0.7, BURNS);
  return { scale: open * (0.35 + 0.65 * out) * (1 + Math.sin(s * 31) * 0.035), left: out, down: 30 * s, sway: Math.sin(s * 2.1) * 11 };
}

/** How many fireworks one tap sends up, how long after each other, and how long each can be seen once it has burst, in seconds. */
export const SHELLS = 3, APART = 0.46, SHOWS = 1.7;
/** How far one reaches from its middle at its biggest, in pixels, when its size is 1. */
export const REACH = 104;
/** How big a firework is, how much of it is left, and how far down it has fallen, this long after it burst. */
export function bursting(s: number): { scale: number; left: number; down: number } {
  return { scale: 0.12 + 0.88 * (1 - Math.exp(-Math.max(0, s) * 7)) + 0.07 * s, left: 1 - ramp(s, SHOWS - 0.8, SHOWS), down: 26 * s * s };
}

/**
 * One swing of a sword or a machete. `aim` is which way the blade points when it meets what it's for, in degrees from straight up, and `side` is which side of
 * that it comes from. The hand goes `x` and `y` from where it rests.
 */
export interface Cut { at: number; aim: number; side: 1 | -1; x: number; y: number }
/** How long a swing takes, and when in it the blade is where it's aimed, in seconds. */
export const SLASH = 0.36, MEETS = 0.066;
/** How the drawing of a sword or a machete is turned by itself. */
const TILT = 10;
/** Where the sword is, so many seconds into a swing, and how much there is to see of the swish behind it. */
export function slashOf(c: Cut, s: number): { turn: number; x: number; y: number; swish: number } {
  const p = clamp(s / 0.12, 0, 1), end = c.aim - c.side * 66;
  const at = p < 1 ? c.aim + c.side * (80 - 146 * p) : end + (TILT - end) * ramp(s, 0.17, SLASH);
  const out = ramp(s, 0, MEETS) * (1 - ramp(s, 0.17, SLASH));
  return { turn: at - TILT, x: c.x * out, y: c.y * out, swish: s < 0.015 ? 0 : 1 - ramp(s, 0.12, 0.23) };
}
/** How far open an umbrella is. It goes a bit too far as it opens, and shuts again at the end. */
export function openOf(s: number): number {
  if (s < WHEN.umbrella || s > TAKES.umbrella) return 0;
  const t = s - WHEN.umbrella, up = t < 0.2 ? (t / 0.2) * 1.16 : 1 + 0.16 * (1 - ramp(t, 0.2, 0.34));
  return up * (1 - ramp(s, 4.22, 4.5));
}
/** How big a balloon is after each tap, how long it stays that way, and how big it is when it goes. */
export const PUFFS = [1, 1.45, 2], STAYS = 6, BANG = 2.5;
