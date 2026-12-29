import { flushSync } from "react-dom";
import { BASE } from "./route.tsx";
import type { Stage } from "./toss.tsx";
import { ENOUGH, type Feet, type Leg, type Nap, type Size, type Step, TIPS, type Why, YAWNS, hutIn, runsIn, seenIn, stepIn } from "../../shared/hut.ts";
import { canDo } from "../../shared/idle.ts";
import { type Outfit, halfOf } from "../../shared/outfit.ts";
import { sceneIn } from "../../shared/scenery.ts";
import { SHEDS } from "../../shared/wet.ts";

// Whoever is in the lean-to on this phone, or on the way there or back: asleep, or out of the rain. Who that is and where they are when is shared/hut.ts, and
// what React draws of it is hut.tsx. There's one place in there, so it's never more than one person.

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** Whose place is empty, why, and how far they've got. `since` is by the clock of everything on the page, and `from` is how far along they were then (`stepIn`). `n` is which nap it is, or 0 in the rain. */
export interface Stay { who: string; why: Why; leg: Leg; since: number; from: number; n: number }
/** Somebody in the front row. Whoever is `away` is on the island. */
export interface Camper { id: string; body: Outfit["body"]; /** For what's on their feet (`raisedBy`). */ raised: number; away: boolean }
const keyOf = (id: string) => `front/${id}`;
/** What they say when they're woken. */
const SAYS = ["Huh?!", "What?!", "I'm up!"];

/** The last nap somebody was woken from on this phone. Kept, so they aren't asleep again after the page has loaded again. */
const WOKEN = `popcornheads-woken${BASE}`;
const woken = () => {
  try {
    return Number(localStorage.getItem(WOKEN));
  } catch {
    return 0;
  }
};

export class Hut {
  now: Stay | null = null;
  people: readonly Camper[] = [];
  private step: Step | null = null;
  private woken = woken();
  constructor(private stage: Stage, private show: (now: Stay | null) => void) {}

  // ===== What happens =====

  /** Who's having a nap now (`napAt`), asked every second. When it's the `first` time, they've been asleep for a while already. */
  nap(nap: Nap | null, first = false) {
    const { stage, now } = this, { toss } = stage;
    if (now) {
      if (now.why === "nap" && now.leg === "in" && nap?.n !== now.n) this.leaves("back");
      return;
    }
    if (!nap || nap.n === this.woken || toss.paused || stage.ride || toss.rainedFor() !== null || this.isAway(nap.who) || !this.fits(nap.who, "nap")) return;
    const at = { who: nap.who, why: "nap", n: nap.n, from: 0 } as const;
    if (first || less.matches) return this.is({ ...at, leg: "in", since: toss.clock - TIPS });
    // Only while they can see them go, and long enough before the end of it.
    const row = stage.camp?.el.querySelector(".seats")?.getBoundingClientRect();
    if (nap.to - Date.now() / 1000 < 30 || document.visibilityState !== "visible" || !row || row.top < 0 || row.bottom > stage.floor() || !stage.calm || document.querySelector('[aria-modal="true"], .holding')) return;
    this.is({ ...at, leg: "goes", since: toss.clock });
    const face = stage.faces.get(keyOf(nap.who))?.actor;
    if (face && canDo("yawn", face)) face.play({ who: face.id, act: "yawn", side: 1 });
    stage.wake();
  }
  /** It has just started to rain. `who` is whoever went in on the phone where it was tapped. Answers with who goes, for the others, because it isn't up to each of them. */
  rain(who?: string): string | undefined {
    const { now, stage } = this, { toss } = stage;
    // Whoever is on the way out turns around, and somebody who's asleep sleeps through it.
    if (now && now.leg !== "in" && now.leg !== "goes") return this.is({ ...now, why: "rain", leg: "goes", since: toss.clock, from: this.step?.way ?? 0, n: 0 }), now.who;
    if (now) return;
    const dry = (id: string) => { const t = toss.tubs.get(keyOf(id)); return !t || toss.sheltered(t); };
    const goes = who ?? runsIn(this.people.map((p) => ({ id: p.id, dry: dry(p.id), away: this.isAway(p.id) })), Math.random);
    if (goes && !toss.stirredFor("lean-to") && !stage.ride && !this.isAway(goes) && this.fits(goes, "rain")) this.is({ who: goes, why: "rain", leg: "goes", since: toss.clock, from: 0, n: 0 });
    return goes;
  }
  /**
   * The lean-to was tapped, or whoever is in it. They come out, and that's told to the others: which nap it was, or 0. On another phone that's `n`, and
   * they may not be asleep there, or not yet, or it's somebody else by now. Null is when it was only the lean-to.
   */
  out(n?: number): number | null {
    const { now } = this;
    if (n) this.wasWoken(n);
    if (!now || now.leg === "woken" || now.leg === "back") return n ?? (this.step?.inside ? 0 : null);
    // Whoever is in there on this phone is there for something else.
    if (n !== undefined && n !== now.n) return n;
    this.stage.toss.play();
    this.leaves("woken");
    return now.n;
  }
  /** Whether everyone is in their place. If not, they come back. */
  clear(): boolean {
    if (this.now) this.out();
    return !this.now;
  }
  private leaves(leg: "woken" | "back") {
    const now = this.now!, { stage } = this;
    if (now.n) this.wasWoken(now.n);
    // Nothing moves, so they're only back.
    if (less.matches) return this.end();
    const asleep = now.why === "nap" && now.leg === "in", el = this.elOf(now.who);
    if (asleep && leg === "woken" && el) stage.shout(el, SAYS[Math.floor(Math.random() * SAYS.length)], 1.3);
    this.is({ ...now, leg, since: stage.toss.clock, from: this.step?.way ?? 1 });
    stage.wake();
  }
  private wasWoken(n: number) {
    this.woken = n;
    try {
      localStorage.setItem(WOKEN, `${n}`);
    } catch {}
  }
  /** At once, wherever they are. */
  end() {
    if (!this.now) return;
    const el = this.elOf(this.now.who);
    if (el) {
      Object.assign(el.style, { transform: "", zIndex: "" });
      el.style.removeProperty("--lift");
    }
    this.step = null;
    this.is(null);
    this.stage.wake();
  }
  private is(now: Stay | null) {
    this.now = now;
    this.stage.toss.indoors = now?.leg === "in" ? keyOf(now.who) : null;
    this.show(now);
    this.place();
  }

  // ===== Where they are =====

  private isAway = (id: string) => this.stage.toss.farOff === keyOf(id) || !this.people.some((p) => p.id === id && !p.away);
  private elOf = (id: string) => this.stage.camp?.el.querySelector<HTMLElement>(`.rides[data-person="${id}"]`) ?? null;
  private size = (id: string): Size => { const p = this.people.find((x) => x.id === id); return { half: halfOf(p?.body ?? "box"), raised: p?.raised ?? 0 }; };
  /** Where the lean-to is on this screen, and everybody's place. */
  private look() {
    const { camp } = this.stage;
    if (!camp) return null;
    const r = camp.el.getBoundingClientRect(), hut = r.width ? hutIn(sceneIn(r, camp.things, camp.whole)) : null, seats = new Map<string, Feet>(), over = new Map<string, number>();
    // The top of the canoe's far side, when it's in front (scenery.tsx).
    const rim = camp.el.querySelector('.layer-of.back [data-thing="canoe"]')?.getBoundingClientRect().top;
    for (const el of camp.el.querySelectorAll<HTMLElement>(".rides[data-person]")) {
      const b = el.parentElement!.getBoundingClientRect();
      seats.set(el.dataset.person!, { x: b.x + b.width / 2, y: b.bottom, k: b.width / 124 });
      if (rim === undefined || !el.parentElement!.matches(".aboard")) continue;
      // Whoever is in it sits that much higher than their place (styles.css). The leap takes their feet over its side, with a little to spare.
      const lift = parseFloat(getComputedStyle(el.parentElement!).getPropertyValue("--lift")) || 0;
      over.set(el.dataset.person!, Math.max(0, b.bottom - lift - rim) + lift / 2 + (8 * b.width) / 124);
    }
    return hut && { hut, seats, over, sides: [Math.max(0, r.left), Math.min(innerWidth, r.right)] as const };
  }
  /** Enough of them can be seen in there, past everyone else. */
  private fits(who: string, why: Why) {
    const at = this.look();
    return !!at?.seats.has(who) && seenIn(at.hut, why, this.size(who), [...at.seats].filter(([id]) => id !== who && !this.isAway(id)).map(([, feet]) => feet), at.sides) >= ENOUGH;
  }
  /** Puts them where they are now. They're gone from there when there's no lean-to anymore, or they aren't in the group. */
  place(): Step | null {
    const { now } = this, at = now && this.look(), seat = now && at?.seats.get(now.who), el = now && this.elOf(now.who);
    if (!now || !at || !seat || !el) return null;
    const it = (this.step = stepIn(now.why, now.leg, this.stage.toss.clock - now.since, { seat, hut: at.hut, size: this.size(now.who), from: now.from, over: at.over.get(now.who) ?? 0 })), k = it.k / seat.k;
    el.style.transform = `translate(${it.x - seat.x}px, ${it.y - it.up - seat.y}px) rotate(${it.turn}rad) scale(${k}, ${k * it.tall})`;
    // Out of the canoe, they aren't held up by it.
    const lift = at.over.has(now.who) && it.out ? parseFloat(getComputedStyle(el.parentElement!).getPropertyValue("--lift")) || 0 : null;
    if (lift === null) el.style.removeProperty("--lift");
    else el.style.setProperty("--lift", `${lift * (1 - it.out)}px`);
    // Behind everyone, and behind what's in front of the lean-to once they're in it (scenery.tsx).
    el.style.zIndex = it.inside ? "-2" : it.behind ? "-1" : "";
    return it;
  }
  /** One frame, before anything else in it is drawn. Whether there's another. */
  draw(): boolean {
    const { now, stage } = this, { toss } = stage;
    if (!now) return false;
    const it = this.place();
    if (!it) return flushSync(() => this.end()), false;
    if (now.leg === "in") {
      const t = toss.tubs.get(keyOf(now.who)), rained = toss.rainedFor();
      // Popcorn that hits them, a wave, fireworks, or anything else that gives them a push.
      const pushed = now.why === "nap" && it.done && !!t && (!!t.act || t.ouchTill > toss.clock || t.lift > 3 || Math.abs(t.rock) > 0.08 || Math.abs(t.squash) > 0.08);
      if (pushed) flushSync(() => this.leaves("woken"));
      else if (now.why === "rain" && (rained === null || rained > SHEDS - 0.1)) flushSync(() => this.leaves("back"));
      else return now.why === "nap" && !it.done;
      return true;
    }
    if (it.done) flushSync(() => (now.leg === "goes" ? this.is({ ...now, leg: "in", since: toss.clock, from: 1 }) : this.end()));
    return true;
  }
  /** They're on their feet, so nobody else does anything by themselves. A yawn before that is something they do. */
  get moving() {
    const { now } = this;
    return !!now && now.leg !== "in" && !(now.leg === "goes" && now.why === "nap" && this.stage.toss.clock - now.since < YAWNS);
  }
  /** Which of the boxes is in there, so its face knows that it's out of the rain. */
  has = (key: string) => !!this.now && key === keyOf(this.now.who);
  /** Where popcorn finds somebody who's lying down: as if they sat there, because it knows nothing of anybody on their side. */
  spotOf(key: string): { x: number; y: number; k: number } | undefined {
    if (!this.step || !this.has(key) || Math.abs(this.step.turn) < 0.4) return;
    const { x, y, k, turn } = this.step, far = 74 + (this.stage.toss.tubs.get(key)?.raised ?? 0), middle = [x + Math.sin(turn) * far * k, y - Math.cos(turn) * far * k];
    return { x: middle[0] - 60 * k, y: middle[1] - 74 * k, k };
  }
}
