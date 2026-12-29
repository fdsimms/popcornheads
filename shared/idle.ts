import type { Mood } from "./boxes.ts";
import type { IdOf, Outfit } from "./outfit.ts";

// What a popcorn does with its face when nothing is going on: whose turn it is, what they can do, and how long until the next one. How each of them
// looks is web/src/moves.ts, and what runs them is web/src/idle.ts. It's one thing at a time for everyone who's on the page, so a row is never busy
// (the owner's choice, 27 December 2026: these, at this pace, over scrunching up, a wider grin and whistling as well).

/** Which way it goes: -1 is left. */
export type Side = -1 | 1;
/** Somebody whose face can do something, and where their box is on the page. */
export interface Sitting { id: string; outfit: Outfit; mood: Mood; x: number; y: number; w: number }
type Who = Pick<Sitting, "outfit" | "mood">;

const has = <P extends "eyes" | "mouth" | "face">(part: P, ...ids: IdOf<P>[]) => ({ outfit }: Who) => (ids as string[]).includes(outfit[part]);
const isIn = ({ mood }: Who) => mood === "in";
/** Glasses that nobody can see their eyes through. */
const DARK: IdOf<"glasses">[] = ["shades", "3d", "hearts", "stars", "visor", "cream-shades", "gold-shades", "oval-shades"];
const seen = ({ outfit }: Who) => !DARK.includes(outfit.glasses);
/** Eyes that can look somewhere else. The others are shut, or are a star, a heart or a spiral. */
const looks = has("eyes", "dots", "big", "wide", "lashes", "sleepy", "side-eye", "brows", "teary", "worried", "scared", "angry", "suspicious", "doubtful", "one");
const canLook = (w: Who) => isIn(w) && seen(w) && looks(w);
/** Mouths that are only a small smile, so a tongue can come out of one. */
const smiles = has("mouth", "happy", "smile", "smirk", "toothy", "buck-teeth", "braces", "lipstick", "cat", "tongue");
const gum = has("mouth", "gum");
/** What only goes with the eyes or the mouth they picked. */
const eyes = (...ids: IdOf<"eyes">[]) => (w: Who) => isIn(w) && seen(w) && has("eyes", ...ids)(w);
const mouth = (...ids: IdOf<"mouth">[]) => (w: Who) => isIn(w) && has("mouth", ...ids)(w);

interface Act {
  /** In seconds. */
  takes: number;
  can: (w: Who) => boolean;
  /** How likely it is beside the others, or 0 for one that isn't picked by itself. */
  often: number;
}
/** What somebody picked does its own thing more often than what everyone's does, because that's what makes it theirs. */
const OWN = 2.5;
const own = (takes: number, can: Act["can"]): Act => ({ takes, can, often: OWN });
export const ACTS = {
  glance: { takes: 1.7, can: canLook, often: 1 },
  munch: { takes: 2.2, can: (w) => isIn(w) && !gum(w), often: 1 },
  /** Looks up at their own popcorn and licks their lips. */
  lick: { takes: 1.9, can: (w) => canLook(w) && smiles(w), often: 1 },
  yawn: { takes: 3.1, can: (w) => isIn(w) && !gum(w), often: 0.8 },

  starry: own(1.5, eyes("starry")),
  hearts: own(1.7, eyes("love")),
  dizzy: own(1.9, eyes("dizzy")),
  roll: own(1.7, eyes("eye-roll")),
  waggle: own(1.2, eyes("brows")),
  wink: own(1.3, eyes("wink")),
  nod: own(2.5, eyes("sleepy")),
  suspect: own(2.6, eyes("suspicious")),
  check: own(1.8, eyes("side-eye")),
  sweat: own(1.9, eyes("scared")),
  doubt: own(1.6, eyes("doubtful", "angry", "worried")),
  flutter: own(1, eyes("lashes")),
  giggle: own(1.4, eyes("laughing")),
  around: own(1.7, eyes("one")),
  bubble: own(2.7, mouth("gum")),
  kiss: own(2.6, mouth("kiss", "lipstick")),
  twitch: own(1.1, (w) => mouth("cat")(w) || (isIn(w) && has("face", "mustache", "curled-mustache", "whiskers")(w))),
  nibble: own(1.1, mouth("buck-teeth")),
  wag: own(1.2, mouth("tongue")),

  /** Looks at whoever is beside them, who looks back. */
  over: { takes: 2.7, can: canLook, often: OWN },
  back: { takes: 2.1, can: canLook, often: 0 },
  /** Not picked like the others: it comes round by itself (`Idle`). */
  sneeze: { takes: 2.6, can: isIn, often: 0 },
  /** Still making up their mind. */
  think: { takes: 3, can: (w) => w.mood === "wait" && seen(w), often: 1 },
  /** Somebody who can't make it has a look at what they're missing. */
  peek: { takes: 2.3, can: (w) => w.mood === "out" && seen(w) && !["mask", "lace-mask"].includes(w.outfit.glasses), often: 1 },
} satisfies Record<string, Act>;
export type ActId = keyof typeof ACTS;
export const ACT_IDS = Object.keys(ACTS) as ActId[];
export const canDo = (act: ActId, w: Who) => ACTS[act].can(w);
/** When in a sneeze it comes out, in seconds. */
export const ACHOO = 1.05;
/**
 * How long until the first sneeze and between two of them, in seconds (the owner's choice, 27 December 2026: about every two minutes was too often), how
 * soon there can be one when somebody comes back, and how long nothing has to have been asked for before they were away.
 */
const FIRST_SNEEZE = [90, 300] as const, SNEEZES = [240, 480] as const, SETTLE = 30, AWAY = 20;

/** Shut already, or with tears that would be squashed along with them. */
const SHUT = has("eyes", "smiling", "laughing", "crying");
/** Whether they blink. Eyes that stay shut are how somebody says they can't. */
export const blinks = (w: Who) => w.mood !== "out" && seen(w) && !(isIn(w) && SHUT(w));

/** One thing to do. Sometimes whoever is beside them does something too, `after` that many seconds. */
export interface Doing { who: string; act: ActId; side: Side }
export interface Turn extends Doing { then?: Doing & { after: number } }

/** Whoever sits right beside somebody, on each side they have anyone. */
export function beside(all: readonly Sitting[], one: Sitting): { who: Sitting; side: Side }[] {
  const row = all.filter((o) => o !== one && Math.abs(o.y - one.y) < one.w / 2);
  return ([-1, 1] as const).flatMap((side) => {
    const next = row.filter((o) => (o.x - one.x) * side > 0).sort((a, b) => Math.abs(a.x - one.x) - Math.abs(b.x - one.x))[0];
    return next && Math.abs(next.x - one.x) < one.w * 2.5 ? [{ who: next, side }] : [];
  });
}

/** Whose turn it is, and to do what. All times are in seconds. */
export class Idle {
  private last = "";
  private lately: ActId[] = [];
  private sneezeIn: number | null = null;
  private asked = -Infinity;
  constructor(private random: () => number = Math.random) {}

  private between = (a: number, b: number) => a + this.random() * (b - a);
  private one = <T>(of: readonly T[]): T => of[Math.floor(this.random() * of.length)];
  private side = (): Side => (this.random() < 0.5 ? -1 : 1);

  /** How long until the next one, with that many boxes on the page. One by itself takes its time, or it would never sit still. */
  rest = (howMany: number) => (howMany > 1 ? this.between(5, 10) : this.between(9, 16));
  /** How long until somebody blinks again, and whether it's twice. */
  blink = () => ({ after: this.between(3, 7), twice: this.random() < 0.14 });

  /** What happens now, or null when nobody here can do anything. */
  next(here: readonly Sitting[], now: number): Turn | null {
    // Only the time the page is being looked at counts, or somebody would sneeze each time it's opened again.
    this.sneezeIn ??= this.between(...FIRST_SNEEZE);
    const since = now - this.asked;
    this.sneezeIn = since > AWAY ? Math.max(this.sneezeIn, SETTLE) : this.sneezeIn - since;
    this.asked = now;
    const others = here.length > 1 ? here.filter((w) => w.id !== this.last) : here;
    const sneezes = this.sneezeIn <= 0 ? others.filter((w) => canDo("sneeze", w)) : [];
    if (sneezes.length) {
      this.sneezeIn = this.between(...SNEEZES);
      return this.does({ who: this.one(sneezes).id, act: "sneeze", side: this.side() });
    }
    // Everybody is as likely, however much there is that they could do.
    const able = others.map((w) => ({ w, acts: this.actsOf(here, w) })).filter(({ acts }) => acts.length);
    if (!able.length) return null;
    const { w, acts } = this.one(able);
    let at = this.random() * acts.reduce((sum, a) => sum + ACTS[a].often, 0);
    const act = acts.find((a) => (at -= ACTS[a].often) < 0) ?? acts[0];
    if (act === "over") {
      const { who, side } = this.one(beside(here, w).filter((n) => canDo("back", n.who)));
      return this.does({ who: w.id, act, side, then: { who: who.id, act: "back", side: -side as Side, after: 0.55 } });
    }
    const turn: Turn = { who: w.id, act, side: this.side() };
    if (act === "yawn") {
      // They're catching.
      const near = beside(here, w).filter((n) => canDo("yawn", n.who));
      if (near.length && this.random() < 0.5) turn.then = { who: this.one(near).who.id, act, side: this.side(), after: 1.5 };
    }
    return this.does(turn);
  }
  /** What somebody could do now: not what has just been done, unless that's all there is. */
  private actsOf(here: readonly Sitting[], w: Sitting): ActId[] {
    const can = ACT_IDS.filter((a) => ACTS[a].often > 0 && canDo(a, w) && (a !== "over" || beside(here, w).some((n) => canDo("back", n.who))));
    const fresh = can.filter((a) => !this.lately.includes(a));
    return fresh.length ? fresh : can;
  }
  private does(turn: Turn): Turn {
    this.last = turn.who;
    this.lately = [turn.act, ...this.lately].slice(0, 2);
    return turn;
  }
}
