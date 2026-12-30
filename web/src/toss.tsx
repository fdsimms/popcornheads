import { type CSSProperties, type PointerEvent as Press, type ReactNode, createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useApp } from "./app.tsx";
import { buzz, play } from "./buzz.ts";
import { moveCamp } from "./camp.ts";
import { outlineOf } from "./draw.ts";
import { type GullEls, Gulls, bowAt, drawGulls } from "./gull.tsx";
import { Holding, useHolding, useTried } from "./holding.tsx";
import type { Hut } from "./lodger.ts";
import { type Real, RealPopcorn } from "./idle.ts";
import { LightArt, PauseSign } from "./lights.tsx";
import { Box, Corn, CrabAlone, HatAlone, NOBODY, raisedIn, useRaised } from "./popcorn.tsx";
import { STRIP } from "./outlast.ts";
import { playItem, useLabel } from "./passing.ts";
import type { ItemId } from "../../shared/weekly.ts";
import { FireDrawn, ashIn, sparksIn } from "./fire.ts";
import { Cast, lightCamp } from "./firelight.tsx";
import { ByFire } from "./shading.tsx";
import { ParisDrawn, type ParisEls, ParisLoose, drawParis } from "./parisAir.tsx";
import { CrabWalking, PropArt, isDrop, wornArt } from "./props.tsx";
import { useShaking } from "./shaking.ts";
import { landed, saw, send, sendTooled, sendTouched, sendUsed, useVolleys } from "./thrown.ts";
import { Tools, Tray } from "./tools.tsx";
import { ToucanArt, drawToucan } from "./toucan.tsx";
import { People } from "./ui.tsx";
import type { Mood } from "../../shared/boxes.ts";
import { ITEM_FEELS, type Tap, hitTap } from "../../shared/buzz.ts";
import { lightOf } from "../../shared/firelight.ts";
import { poseOf } from "../../shared/hat.ts";
import type { Side } from "../../shared/idle.ts";
import { hairOf, nameOf } from "../../shared/outfit.ts";
import type { Flavor } from "../../shared/pile.ts";
import { type PlaceId, type Placed, type Touched, sceneIn } from "../../shared/scenery.ts";
import { type Thrown, type Tooled, type Used, toolOf } from "../../shared/thrown.ts";
import { type Bit, type Came, type Room, type Seated, Toss, WIDE, hitText } from "../../shared/toss.ts";
import { toolsIn } from "../../shared/tools.ts";
import { AJAR, SLASH, TAKES, type Arm, type Trick, WHEN, blocks, popIn, slashOf, trickOf } from "../../shared/tricks.ts";
import type { Person, State } from "../../shared/types.ts";

// The boxes on Now, whose popcorn can be pulled off and thrown, and who do something with what they're holding when it's tapped. What happens is
// worked out in shared/toss.ts. This finds where things are on the page, passes on fingers and the mouse, and draws it all once a frame until
// everything is still.
//
// Everyone can be there twice, in the front row and on the ticket. Popcorn goes from either to either, and a hit on one is a hit on them.
//
// A hit goes to everyone else who has the app open (thrown.ts), and is played again there. So does one that was kept off somebody by their blade or
// their umbrella, and so does a tap on what you're holding, which does the same on every phone.

const less = matchMedia("(prefers-reduced-motion: reduce)");
const keyOf = (row: string, person: string) => `${row}/${person}`;
export const personOf = (key: string) => key.slice(key.indexOf("/") + 1);
const rowOf = (key: string) => key.slice(0, key.indexOf("/"));
/** How long after each other pieces that were sent together are thrown, in milliseconds. */
const EACH = 90;

/** What tapping what's in your own hand does, for a screen reader. `{it}` is what they're holding, where that can be more than one thing. */
const DOES: Record<Trick, string> = {
  flare: "Fire your flare gun",
  fireworks: "Set off fireworks with your {it}",
  remote: "Pause everything with your remote",
  clap: "Clap your clapperboard, which puts everything back",
  torch: "Make your torch flare up",
  wave: "Start a wave with your foam hand",
  sword: "Swing your {it}, which cuts popcorn in half",
  umbrella: "Open your umbrella, which keeps popcorn off",
  toucan: "Send your toucan for popcorn",
  balloon: "Blow up your balloon",
  raise: "Hold up what's in your hand",
  cash: "Throw your prize money in the air",
  crab: "Send your hermit crab for a new shell",
  soda: "Shake your soda",
  handful: "Throw your popcorn in the air",
  pizza: "Take a bite of your pizza",
  fling: "Take a bite of your pizza",
  jump: "Make everything jump",
  clink: "Clink your {it}",
  gull: "Shoot a rubber plunger at a seagull with your bow",
  spray: "Spray your champagne over everyone",
  scent: "Spray your perfume at whoever is beside you",
  selfie: "Take photos with whoever is beside you",
  croissant: "Take a bite of your croissant",
  flip: "Flip your omelette",
  sing: "Sing into your microphone",
  macaron: "Eat one of your macarons",
  bop: "Bop whoever is beside you with your baguette",
};
/** How long a remote stops everything for, in milliseconds. */
const STOPPED = 10_000;

export function crumbsIn(dust: HTMLElement | null, x: number, y: number, howMany: number) {
  for (let i = 0; i < howMany; i++) {
    const c = document.createElement("i"), size = 4 + Math.random() * 3, dx = Math.random() * 68 - 34, dy = Math.random() * -34;
    c.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    dust?.append(c);
    c.animate(
      [{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px)`, offset: 0.4 }, { transform: `translate(${dx * 1.4}px, ${dy + 60}px)`, opacity: 0 }],
      { duration: 520, easing: "ease-out" },
    ).onfinish = () => c.remove();
  }
}

/** Boxes that do things, and everything that comes off them. The window where everyone talks has one of its own (`ChatEngine`, fun.tsx). */
export class Stage {
  toss = new Toss({
    hit: (key, b, came) => this.tell(key, b, came, false),
    blocked: (key, b, came) => this.tell(key, b, came, true),
    caught: (key, b, came) => this.tell(key, b, came, true, true),
    crumbs: (x, y, n) => this.crumbs(x, y, n),
    smoke: (...a) => this.smoke(...a),
    word: (...a) => this.word(...a),
    scraps: (...a) => this.scraps(...a),
    feathers: (...a) => this.feathers(...a),
    feel: (tap) => this.feel(tap),
    achoo: (key, side) => this.faces.get(key)?.actor?.tickled(side),
    tickled: (key) => this.did({ to: personOf(key), row: rowOf(key), tool: "duster", hit: null }),
    soaked: (key) => this.did({ to: personOf(key), row: rowOf(key), tool: "champagne", hit: null }),
    bonked: (key, tool, hit) => this.did({ to: personOf(key), row: rowOf(key), tool, hit }),
    sparks: (...a) => sparksIn(this.dust, ...a),
    ash: (x, y) => ashIn(this.dust, x, y),
    wakes: () => (this.hut?.out() ?? null) !== null,
  });
  /** Whose boxes are on the page, from the top down. */
  private sitting = new Map<string, Omit<Seated, "id">>();
  /** The elements everything is drawn in. */
  boxes = new Map<string, HTMLElement>();
  rocks = new Map<string, HTMLElement>();
  bits = new Map<number, HTMLElement>();
  fallen = new Map<string, HTMLElement>();
  air: HTMLElement | null = null;
  tools = new Tools(this, toolsIn(null));
  /** Everyone's face, for the duster. */
  faces = new Map<string, Real>();
  dust: HTMLElement | null = null;
  /** The boxes with the item that gets passed around. */
  lefts = new Map<string, ItemId>();
  lights = new Map<number, HTMLElement>();
  birds = new Map<string, HTMLElement>();
  props = new Map<number, HTMLElement>();
  walkers = new Map<string, HTMLElement>();
  gulls: GullEls = new Map();
  paris: ParisEls = new Map();
  /** The whole page, in the light of a flare. */
  tint: HTMLElement | null = null;
  /** The scenery around the front row (scenery.tsx): the element it's all in, and what's there. */
  camp: { el: HTMLElement; things: readonly Placed[]; whole: boolean } | null = null;
  /** Whoever is on their way to the island or back, which moves them before anything else in a frame (ride.ts). */
  ride: { draw: () => void } | null = null;
  /** Whoever is asleep in the lean-to or out of the rain under it, while there's scenery (hut.tsx). */
  hut: Hut | null = null;
  /** Opens your own scroll, while there's one that hasn't been used (scroll.tsx). */
  scroll: (() => void) | null = null;
  private fire = new FireDrawn();
  private sprays = new ParisDrawn();
  /** Something in it isn't as it rests. */
  private stirred = false;
  /** Whose arm isn't where it rests. */
  private busy = new Set<string>();
  /** A remote has stopped everything, and what starts it again. */
  private stopped = false;
  private playing = 0;
  me = "";
  /** Nothing done here is told to other phones: it's a scene from History (screens/Scene.tsx). */
  local = false;
  /** Tells everyone else where something thrown here got to. */
  protected tell(key: string, b: Bit, { popped, ...hit }: Came, blocked: boolean, caught = false) {
    const to = personOf(key);
    if (to !== this.me && !this.local) send([{ to, from: b.from && personOf(b.from), popped, half: b.half !== 0, flavor: b.flavor, piece: b.id, hit: { row: rowOf(key), ...hit }, blocked, caught, ...(this.toss.flames.has(b) && { lit: true }) }]);
  }
  protected feel(tap: Tap) {
    buzz(tap);
  }
  /** Tells everyone else what a tool did to somebody. */
  private did(what: Parameters<typeof sendTooled>[0]) {
    if (!this.local) sendTooled(what);
  }
  /** Tells everyone else you've used what you're holding. */
  protected tapped(used: Omit<Used, "hand">) {
    if (!this.local) sendUsed(used);
  }
  draw = () => {};
  /** How tall the window is. */
  tall = 0;
  private frame = 0;
  private covered = false;
  private last = 0;
  private timers: number[] = [];

  /** Listens to the page. Answers how to stop. */
  open() {
    const move = (e: PointerEvent) => {
      this.tools.move(e);
      this.toss.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    };
    const up = (e: PointerEvent) => {
      this.tools.release(e);
      this.toss.release(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.type === "pointercancel");
    };
    // What's lying about is on the floor, and the tools wait at it, wherever that is now.
    const moved = () => this.wake();
    let scrolledTo = scrollY;
    const scrolled = () => {
      const by = scrollY - scrolledTo;
      scrolledTo = scrollY;
      this.toss.still = less.matches;
      this.toss.jolt(by);
      moved();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("scroll", scrolled, { passive: true });
    addEventListener("resize", moved);
    // Something above the boxes opening or loading moves them too, and the tools are on top of the tabs.
    const size = new ResizeObserver(moved), nav = document.querySelector(".nav");
    size.observe(document.body);
    if (nav) size.observe(nav);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("scroll", scrolled);
      removeEventListener("resize", moved);
      size.disconnect();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.timers.forEach(clearTimeout);
      clearTimeout(this.playing);
    };
  }

  room(): Room {
    const nav = document.querySelector<HTMLElement>(".nav");
    const tall = (this.tall = this.air?.clientHeight ?? innerHeight);
    const boxes: Room["boxes"] = new Map();
    let ticket: DOMRect | undefined;
    for (const [id, el] of this.boxes) {
      const { x, y, width } = el.getBoundingClientRect(), k = width / WIDE;
      // The drawing starts a little above and to the left of its 0, and further down for whoever has shoes on.
      boxes.set(id, this.hut?.spotOf(id) ?? { x: x + 2 * k, y: y + (8 - (this.sitting.get(id)?.raised ?? 0)) * k, k });
      ticket ??= el.closest(".ticket")?.getBoundingClientRect();
    }
    const w = this.air?.clientWidth ?? innerWidth;
    return {
      w,
      // The tabs are fixed along the bottom of a phone, and along the top of a wide window. Only their height is asked, never where they are,
      // which a phone can answer wrongly while the page is pulled past one of its ends.
      floor: nav && getComputedStyle(nav).position === "fixed" ? tall - nav.offsetHeight : tall,
      shelf: ticket ? { y: ticket.top, left: ticket.left + 6, right: ticket.right - 6 } : null,
      tray: this.tools.corner(w),
      boxes,
      scenery: this.camp && sceneIn(this.camp.el.getBoundingClientRect(), this.camp.things, this.camp.whole),
    };
  }
  /** Somebody's box, when all of one is in view: the one in `row` if there's a choice. */
  find(person: string, row?: string) {
    const { floor } = this.room();
    const inView = [...this.boxes].filter(([key, el]) => {
      const { top, bottom } = el.getBoundingClientRect();
      return personOf(key) === person && top >= 0 && bottom <= floor;
    });
    return (inView.find(([key]) => rowOf(key) === row) ?? inView[0])?.[0] ?? null;
  }
  sit(key: string, who: Omit<Seated, "id"> | null) {
    if (who) this.sitting.set(key, who);
    else this.sitting.delete(key);
    this.toss.seat([...this.sitting].map(([id, w]) => ({ id, ...w })));
    if (this.toss.stale) this.wake();
  }

  // ===== Drawing =====

  /** While something plays over the whole page (unveiling.tsx), nothing under it moves, as when the page can't be seen. What's in the air goes on from there after. */
  cover(on: boolean) {
    this.covered = on;
    if (!on) return this.wake();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  wake() {
    if (this.frame || this.covered) return;
    this.toss.still = less.matches;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.next);
  }
  private next = (now: number) => {
    const { toss } = this;
    const dt = Math.max(0.001, Math.min(0.034, (now - this.last) / 1000));
    this.last = now;
    this.ride?.draw();
    const strolls = this.hut?.draw();
    const room = this.room();
    toss.place(room);
    this.tools.run(dt, room);
    toss.tick(dt);
    // Straight away, so a piece is never gone from the air before it's drawn in the box, or the other way round.
    if (toss.stale) {
      toss.stale = false;
      flushSync(this.draw);
    }
    // Where things are changes every frame, so it goes past React. It's from the bottom of the window, as the tabs are, so when a phone's
    // browser puts its own bars away, what's lying on the tabs moves with them by itself instead of a frame behind.
    for (const b of toss.bits) {
      const el = this.bits.get(b.id);
      if (el) el.style.transform = `translate(${b.x}px, ${b.y - this.tall}px) rotate(${b.turn}rad) scale(${b.scale})`;
    }
    for (const { key, loose } of toss.fallen) {
      const el = this.fallen.get(key);
      if (!el) continue;
      el.style.transform = `translate(${loose.x}px, ${loose.y - this.tall}px) rotate(${loose.turn}rad) scale(${(loose.face * loose.small) / Math.sqrt(loose.stretch)}, ${loose.small * loose.stretch})`;
      // Only an animal is drawn differently for it (styles.css).
      el.dataset.pose = poseOf(loose);
    }
    for (const [id, el] of this.rocks) {
      const t = toss.tubs.get(id);
      const lean = Math.max(-0.5, Math.min(0.5, t?.rock ?? 0)), squash = Math.max(-0.25, Math.min(0.25, t?.squash ?? 0));
      const up = (t?.lift ?? 0) * (t?.spot.k ?? 0);
      const flip = t ? toss.flipOf(t) : 0, half = (t?.spot.k ?? 0) * (74 + (t?.raised ?? 0) / 2);
      el.style.transform = Math.abs(lean) + Math.abs(squash) > 0.002 || up ? `translateY(${-up}px) ${flip ? `translateY(${-half}px) rotate(${flip}rad) translateY(${half}px) ` : ""}rotate(${lean}rad) scale(${1 + squash * 0.7}, ${1 - squash})` : "";
      this.arm(id, el);
      this.tongue(id, el);
    }
    for (const b of toss.birds) {
      const el = this.birds.get(b.id);
      if (el) drawToucan(toss, b, el, this.tall);
    }
    for (const p of toss.props) {
      const el = this.props.get(p.id);
      if (!el) continue;
      const wide = isDrop(p.kind) ? p.size / Math.sqrt(p.flat) : p.kind === "heart" ? p.size * p.flat : p.size, tall = p.size * p.flat;
      el.style.transform = `translate(${p.x}px, ${p.y - this.tall}px) rotate(${p.turn}rad) scale(${wide}, ${tall})`;
      el.style.opacity = `${isDrop(p.kind) ? Math.min(1, p.left * 2) : Math.min(1, p.left * 1.5)}`;
    }
    for (const w of toss.walkers) {
      const el = this.walkers.get(w.id), k = toss.tubs.get(w.id)?.spot.k ?? 0;
      if (!el) continue;
      el.style.opacity = w.doing === "wait" ? "0" : "1";
      el.style.transform = `translate(${w.x}px, ${w.y - this.tall - w.hop * k}px) rotate(${w.turn}rad) scale(${k})`;
      const other = Math.floor(w.step * 2) % 2;
      for (const i of [0, 1]) for (const l of el.querySelectorAll(`.legs${i}`)) l.setAttribute("opacity", i === other ? "1" : "0");
      const g = popIn(toss.since({ at: w.fresh }));
      for (const l of el.querySelectorAll(".wearing")) l.setAttribute("transform", g === 1 ? "" : `translate(1 -14) scale(${g}) translate(-1 14)`);
    }
    drawGulls(toss, this.gulls, this.tall);
    const stirred = toss.stirring || toss.wind.blowing;
    if (this.camp && room.scenery && (stirred || this.stirred)) {
      moveCamp(toss, this.camp.el, room.scenery.k);
      lightCamp(this.camp.el, lightOf(toss.stirredFor("campfire"), toss.burning));
    }
    this.stirred = stirred;
    this.fire.draw(toss, this.air, this.tall);
    this.sprays.draw(toss, this.air, this.tall);
    drawParis(toss, this.paris, this.tall);
    let glow = toss.flames.glow;
    for (const l of toss.lights) {
      const el = this.lights.get(l.id);
      if ((l.kind === "flare" || l.kind === "firework") && l.lit) glow = Math.max(glow, l.left);
      if (!el) continue;
      el.style.transform = `translate(${l.x}px, ${l.y - this.tall}px) scale(${l.scale})`;
      el.style.opacity = `${Math.min(1, l.left * 2)}`;
    }
    const moving = this.tools.draw(dt, room, this.tall) || ((this.ride || strolls) && !toss.paused);
    if (this.tint) this.tint.style.opacity = `${glow * 0.13}`;
    this.stop(toss.paused !== null);
    this.frame = toss.settled && !moving && !toss.stale ? 0 : requestAnimationFrame(this.next);
  };
  /** Moves the arm of a box that's doing something with what it holds, and the piece of that which moves. */
  private arm(id: string, el: HTMLElement) {
    const t = this.toss.tubs.get(id), act = t?.act;
    const puff = t?.puff, blown = !!puff && t.hand === "balloon" && (puff.n > 0 || puff.gone > 0 || Math.abs(puff.size - 1) + Math.abs(puff.v) > 0.01);
    const back = t ? popIn(this.toss.since({ at: t.stock.back })) : 1;
    const doing = !!act || (t?.hand === "torch" && t.outside && this.toss.burning < 1) || !!t?.away || blown || !!t?.stock.gone || !!t?.bites || !!t?.shell || back !== 1;
    if (!doing && !this.busy.has(id)) return;
    // Each is there twice, because the box has an outline (outline.tsx).
    const part = (name: string, attr: "transform" | "opacity", value: string) => {
      for (const it of el.querySelectorAll(`.arm .${name}`)) it.setAttribute(attr, value);
    };
    const a: Arm = t ? this.toss.armNow(t, this.toss.since(act ?? null)) : { turn: 0, up: 0, part: 0 };
    let at = `translate(0 ${-a.up}) rotate(${a.turn} 97 116)`;
    if (t && trickOf(t.hand) === "sword") {
      const s = this.toss.since(t.cut), cut = t.cut && s < SLASH ? slashOf(t.cut, s) : null;
      if (cut) at = `translate(${cut.x} ${cut.y}) rotate(${cut.turn} 101 113)`;
      part("swish", "opacity", cut ? `${cut.swish}` : "0");
      part("swish", "transform", `scale(${t.cut?.side ?? 1} 1)`);
    }
    if (t?.hand === "bow-and-arrow") at = bowAt(this.toss.aimOf(t), a, act?.trick === "gull" ? this.toss.since(act) : null, part);
    if (t?.hand === "toucan") part("bird", "opacity", t.away ? "0" : "1");
    if (puff && t.hand === "balloon") {
      part("skin", "transform", `translate(12 -62) rotate(${puff.v * 1.5}) scale(${puff.size + puff.v * 0.012} ${puff.size - puff.v * 0.012}) translate(-12 62)`);
      part("skin", "opacity", puff.gone ? "0" : "1");
      part("string", "transform", puff.gone ? "rotate(118) scale(1 .7)" : "");
    }
    // Over the boxes beside it.
    el.parentElement!.style.zIndex = (puff && t.hand === "balloon" && puff.size > 1.05) || act?.trick === "bop" ? "2" : "";
    if (t?.hand === "coconut") {
      // It comes up out of the popcorn as it opens.
      const u = this.toss.shadeOf(t), up = Math.min(1, u.open);
      for (const shade of el.querySelectorAll(".shade")) {
        shade.setAttribute("opacity", u.open > 0.05 ? "1" : "0");
        shade.setAttribute("transform", `translate(${60 + (u.x - 60) * up} ${88 + (u.y - 88) * up}) rotate(${(u.turn * 180) / Math.PI}) scale(${u.open * (1 + u.dent * 0.08)} ${up * (1 - u.dent * 0.3)})`);
      }
      part("brolly", "opacity", u.open > 0.05 ? "0" : "1");
    }
    if (t?.hand === "popcorn") {
      part("handful", "opacity", t.stock.gone ? "0" : "1");
      part("handful", "transform", back === 1 ? "" : `translate(2 -14) scale(${back}) translate(-2 14)`);
    }
    if (t?.hand === "omelette-pan") {
      // With less motion it's only turned over in there.
      const over = act?.trick === "flip" && this.toss.still ? -1 : 1;
      part("omelette", "opacity", t.stock.gone || this.toss.paris.flipping(t) ? "0" : "1");
      part("omelette", "transform", back === 1 && over === 1 ? "" : `translate(.5 -37) scale(${back} ${back * over}) translate(-.5 37)`);
    }
    // Its hand goes along to whoever it hits, turned around for somebody on the left.
    if (t && act?.trick === "bop") {
      const [dx, dy, way] = this.toss.paris.reachOf(t), near = a.near ?? 0;
      at = `translate(${dx * near} ${dy * near}) translate(101 0) scale(${way < 0 ? 1 - 2 * near : 1} 1) translate(-101 0) ${at}`;
    }
    if (act?.trick === "sing") at = `translate(${(a.near ?? 0) * 14} 0) ${at}`;
    if (t?.hand === "pizza" || t?.hand === "croissant" || t?.hand === "macarons") {
      for (const i of [0, 1, 2]) part(`left${i}`, "opacity", t.bites === i ? "1" : "0");
      part("slice", "opacity", t.stock.gone ? "0" : "1");
      part("slice", "transform", back === 1 ? "" : `scale(${back})`);
      // Each bite is a little further along.
      if (act?.trick === t.hand) at = `translate(${-(a.near ?? 0) * Math.max(0, t.bites - (this.toss.since(act) > WHEN[act.trick] ? 1 : 0)) * 11} 0) ${at}`;
    }
    if (t?.hand === "champagne") {
      part("cork", "opacity", t.stock.gone ? "0" : "1");
      part("cork", "transform", back === 1 ? "" : `translate(.5 -38) scale(${back}) translate(-.5 38)`);
      part("froth", "opacity", a.part > 0.02 ? "1" : "0");
      part("froth", "transform", `translate(.4 -38) scale(${0.4 + a.part * 0.6}) translate(-.4 38)`);
    }
    if (t?.hand === "perfume") {
      part("bulb", "opacity", a.part ? "0" : "1");
      part("pinched", "opacity", a.part ? "1" : "0");
      // In their other hand, turned around, when it's for somebody on the left.
      const over = this.toss.paris.wayOf(t) < 0 ? (a.near ?? 0) : 0;
      if (over) at = `translate(${-74 * over} 0) ${at} translate(97 116) scale(${1 - 2 * over} 1) translate(-97 -116)`;
    }
    if (t?.hand === "camera-phone") {
      part("flash", "opacity", a.part > 0.04 ? "1" : "0");
      part("flash", "transform", `translate(-4.4 -40.4) scale(${0.5 + a.part * 0.6}) translate(4.4 40.4)`);
    }
    if (t?.hand === "soda") {
      part("foam", "opacity", a.part > 0.02 ? "1" : "0");
      part("foam", "transform", `translate(2 -24) scale(${0.6 + a.part * 0.5} ${a.part * 1.1}) translate(-2 24)`);
    }
    if (t?.hand === "controller") part("jump", "transform", a.part ? `translate(9 -5) scale(${1 + a.part * 0.9}) translate(-9 5)` : "");
    if (t?.hand === "just-married") {
      // Each rocks on its own foot. The hearts over them fly off with the rest, and there are new ones at the end.
      const s = act?.trick === "clink" ? this.toss.since(act) : 0, there = s < WHEN.clink ? 1 : s < TAKES.clink - 0.26 ? 0 : popIn(s - TAKES.clink + 0.26);
      part("groom", "transform", a.part ? `rotate(${a.part} 0 12)` : "");
      part("bride", "transform", a.part ? `rotate(${-a.part} 0 12)` : "");
      part("hearts", "opacity", there ? "1" : "0");
      part("hearts", "transform", there === 1 ? "" : `translate(-3 -50) scale(${there}) translate(3 50)`);
    }
    if (t?.hand === "money") part("cash", "transform", act?.trick === "cash" ? `scale(${1 - 0.28 * Math.max(0, Math.sin(Math.min(1, this.toss.since(act) / 0.9) * Math.PI))} 1)` : "");
    if (t?.hand === "hermit-crab") {
      part("crab", "opacity", t.away ? "0" : "1");
      part("shell", "opacity", t.shell ? "0" : "1");
      // Which popcorn it has on is only known here, so the drawing leaves room for it. The first of the two is the outline.
      const worn = t.shell ? wornArt(t.shell) : "", which = t.shell ? `${t.shell.flavor} ${t.shell.v}` : "";
      el.querySelectorAll<SVGGElement>(".arm .wearing").forEach((g, i) => {
        if (g.dataset.which === which) return;
        g.dataset.which = which;
        g.innerHTML = i ? worn : outlineOf(worn, 3);
      });
    }
    for (const arm of el.querySelectorAll(".arm")) arm.setAttribute("transform", at);
    part("stick", "transform", `rotate(${act?.trick === "clap" ? a.part : AJAR} -14 -18)`);
    const lit = act?.trick === "remote" && a.part > 0;
    part("beam", "opacity", lit ? "1" : "0");
    part("led", "transform", lit ? "translate(1.5 -28.5) scale(1.5) translate(-1.5 28.5)" : "");
    const size = (act?.trick === "torch" ? a.part : 1) * (t?.outside ? this.toss.burning : 1);
    part("flicker", "transform", size === 1 ? "" : `translate(6 -27) scale(${(size - 1) * 0.8 + 1} ${size}) translate(-6 27)`);
    if (doing) this.busy.add(id);
    else this.busy.delete(id);
  }
  /** Puts a frog's tongue out as far as it is now. It's only there while it's catching something (frog.tsx). */
  private tongue(id: string, el: HTMLElement) {
    const t = this.toss.tubs.get(id), is = t && this.toss.tongueOf(t), key = `${id} tongue`;
    if (!is && !this.busy.has(key)) return;
    // Over the boxes beside it.
    el.parentElement!.style.zIndex = is ? "2" : "";
    if (!is) return void this.busy.delete(key);
    this.busy.add(key);
    const set = (name: string, to: string) => el.querySelectorAll(`.snap .${name}`).forEach((it) => it.setAttribute("transform", to));
    set("aim", `rotate(${is.turn})`);
    set("strip", `scale(1 ${is.long / STRIP})`);
    set("tip", `translate(0 ${-is.long})`);
  }
  /** Smoke, crumbs and words stop along with everything else, and it all starts again by itself after a while, so nobody is left wondering. */
  private stop(stopped: boolean) {
    if (stopped === this.stopped) return;
    this.stopped = stopped;
    for (const a of this.dust?.getAnimations({ subtree: true }) ?? []) stopped ? a.pause() : a.play();
    clearTimeout(this.playing);
    if (stopped) this.playing = window.setTimeout(() => (this.toss.play(), this.wake()), STOPPED);
  }
  private smoke(x: number, y: number, size: number, up = 10) {
    if (less.matches) return;
    const c = document.createElement("b"), w = 13 * size;
    c.style.cssText = `left:${x - w / 2}px;top:${y - w / 2}px;width:${w}px;height:${w}px`;
    this.dust?.append(c);
    c.animate([{ transform: "scale(0.6)", opacity: 0.75 }, { transform: `translate(${Math.random() * 16 - 8}px, ${-up}px) scale(1.7)`, opacity: 0 }], { duration: 1300, easing: "ease-out" })
      .onfinish = () => c.remove();
  }
  private word(x: number, y: number, text: string, lasts = 1) {
    const c = document.createElement("span");
    c.className = "shout";
    c.textContent = text;
    c.style.cssText = `left:0;top:${y}px`;
    this.dust?.append(c);
    // Far enough from the sides to be read, however large the text is.
    const half = c.offsetWidth / 2 + 12;
    c.style.left = `${Math.max(half, Math.min(innerWidth - half, x))}px`;
    const up = (y: number, opacity: number, offset?: number, scale = 1) => ({ transform: `translate(-50%, ${y}%) scale(${scale})`, opacity, offset });
    const moves = less.matches ? [up(-100, 1), up(-100, 1, 0.8), up(-100, 0)] : [up(-20, 0, 0, 0.3), up(-104, 1, 0.18, 1.14), up(-100, 1, 0.28), up(-100, 1, 0.78), up(-116, 0)];
    c.animate(moves, { duration: 900 * lasts, easing: "ease-out" }).onfinish = () => c.remove();
  }
  /** Says something over somebody. */
  shout(el: Element, text: string, lasts: number) {
    const r = el.getBoundingClientRect();
    // Not over the top of a phone's screen, where it says what time it is.
    this.word(r.x + r.width / 2, Math.max(150, r.y + 6 - raisedIn(el)), text, lasts);
  }
  /** What a seagull leaves behind. They rock from side to side on the way down. */
  private feathers(x: number, y: number) {
    if (less.matches) return;
    for (let i = 0; i < 6; i++) {
      const c = document.createElement("i"), size = 6 + Math.random() * 5, side = i % 2 ? 1 : -1, dx = side * (12 + Math.random() * 34), up = 14 + Math.random() * 30;
      c.className = "feather";
      c.style.cssText = `left:${x - size / 2}px;top:${y - size}px;width:${size}px;height:${size * 2}px`;
      this.dust?.append(c);
      const at = (across: number, down: number, turn: number) => `translate(${dx + side * across}px, ${down}px) rotate(${side * turn}deg)`;
      const moves = [
        { transform: "none" },
        { transform: at(0, -up, 60), offset: 0.16, easing: "ease-in-out" },
        { transform: at(16, 14 - up, 110), offset: 0.44, easing: "ease-in-out" },
        { transform: at(-8, 42 - up, 40), offset: 0.72, opacity: 1, easing: "ease-in-out" },
        { transform: at(10, 74 - up, 100), opacity: 0 },
      ];
      c.animate(moves, { duration: 1500 + Math.random() * 500, easing: "ease-out" }).onfinish = () => c.remove();
    }
  }
  /** What's left of a balloon. */
  private scraps(x: number, y: number) {
    if (less.matches) return;
    for (let i = 0; i < 9; i++) {
      const c = document.createElement("i"), size = 9 + Math.random() * 9, a = (Math.PI * 2 * i) / 9, far = 50 + Math.random() * 50;
      const dx = Math.cos(a) * far, dy = Math.sin(a) * far, spin = Math.random() * 720 - 360;
      c.className = "scrap";
      c.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size * 0.7}px`;
      this.dust?.append(c);
      const moves = [
        { transform: "none" },
        { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg)`, offset: 0.25, easing: "ease-in" },
        { transform: `translate(${dx * 1.3}px, ${dy + 190}px) rotate(${spin * 2}deg)`, opacity: 0 },
      ];
      c.animate(moves, { duration: 1100, easing: "ease-out" }).onfinish = () => c.remove();
    }
  }
  private crumbs(x: number, y: number, howMany: number) {
    crumbsIn(this.dust, x, y, howMany);
  }

  // ===== Hands =====

  press(e: Press, what: { box: string } | { bit: number }) {
    if (e.button) return;
    e.preventDefault();
    this.toss.place(this.room());
    this.toss.press(e.pointerId, e.clientX, e.clientY, e.timeStamp, e.pointerType !== "mouse", what);
    this.wake();
  }
  /** It's holding the box instead (holding.tsx), so no popcorn comes of it. */
  drop = (pointer: number) => {
    this.toss.release(pointer, 0, 0, performance.now(), true);
    this.wake();
  };
  floor = () => this.room().floor;
  hop(key: string) {
    this.toss.place(this.room());
    this.toss.hop(key);
    this.wake();
  }
  /** The phone was swung this hard, in g, and this way (shaking.ts). Only this phone shows it. Nothing comes of it under something that's open, or while the scenery is being moved around. */
  swung = (x: number, y: number) => {
    if (less.matches || this.covered || document.querySelector('[aria-modal="true"], .holding:not(.tip), .scenery.editing')) return;
    this.toss.place(this.room());
    this.toss.still = false;
    this.toss.quake.swung(x, y);
    this.wake();
  };
  /** Nothing is moving, and nobody has stopped it or is holding anything. */
  get calm() {
    return !this.toss.paused && this.toss.settled && !this.tools.busy && !this.ride && !this.hut?.moving;
  }
  sneeze(key: string, side: Side) {
    this.toss.place(this.room());
    this.toss.sneeze(key, side);
    this.wake();
  }
  /** A tap on the item that gets passed around, in their other hand. */
  useLeft(key: string, item: ItemId) {
    if (item === "scroll" && this.scroll && personOf(key) === this.me) return this.scroll();
    const did = this.strike(key, item);
    if (!did) return;
    play(ITEM_FEELS[item]);
    this.tapped({ of: personOf(key), row: rowOf(key), on: true, left: true });
  }
  private strike(key: string, item: ItemId) {
    const box = this.boxes.get(key);
    if (!box) return false;
    this.toss.play();
    this.wake();
    // After it's all started again, or what comes off would be stopped with it.
    this.stop(false);
    playItem(box, item, this.dust, less.matches);
    return true;
  }
  use(key: string) {
    this.toss.place(this.room());
    this.toss.still = less.matches;
    const of = personOf(key), did = this.held(of, key).map((k) => this.toss.use(k)).find((x) => x), to = this.toss.landsOn(key);
    if (did) this.tapped({ of, row: rowOf(key), on: did === "on", ...(to && { to: personOf(to) }) });
    this.wake();
  }
  /** Somebody tapped what they're holding on another phone, so it does the same here. Whether it did: this one may not have heard yet what they're holding. */
  follow({ of, row, hand, on, to, left }: Used): boolean {
    const key = this.find(of, row) ?? this.all(of)[0];
    if (left) {
      const item = key ? this.lefts.get(key) : undefined;
      return !!item && this.strike(key, item);
    }
    if (!key || this.sitting.get(key)?.hand !== hand) return false;
    this.toss.place(this.room());
    this.toss.still = less.matches;
    const head = to === undefined ? undefined : (this.find(to, rowOf(key)) ?? undefined);
    for (const k of this.held(of, key)) this.toss.follow(k, on, head);
    this.wake();
    return true;
  }
  /** Somebody did something to somebody with a tool, on another phone. */
  tooled(by: string, t: Tooled) {
    const { to, row, hit } = t, key = this.find(to, row), tool = toolOf(t), from = this.find(by, row);
    if (!key || less.matches) return;
    this.toss.place(this.room());
    this.toss.still = false;
    if (hit) this.toss.bring(tool, from, key, hit);
    else if (tool === "champagne") this.toss.bubbly.send(from, key);
    else this.toss.tickle(key);
    this.wake();
  }
  /** Something in the scenery was tapped, or a crab was pulled off its tree: here, unless it `came` from another phone. */
  touch(what: Touched, came = false) {
    this.toss.place(this.room());
    this.toss.still = less.matches;
    // Whoever is in the lean-to comes out, instead of it falling down on them.
    const out = what.id === "lean-to" ? (this.hut?.out(what.out) ?? null) : null;
    const tell = out === null ? this.toss.touch(what) : { id: what.id, out };
    if (tell && this.toss.rainedFor() === 0) tell.under = this.hut?.rain(what.under);
    if (tell && !came && !this.local) sendTouched(tell);
    this.wake();
  }
  /** The crab a finger is on, if it's on one. */
  crabNear(x: number, y: number) {
    this.toss.place(this.room());
    return this.toss.crabNear(x, y);
  }
  pullCrab(crab: number, e: PointerEvent) {
    this.toss.still = less.matches;
    this.toss.pullCrab(crab, e.clientX, e.clientY, e.timeStamp, e.pointerType !== "mouse");
    this.wake();
  }
  moveCrab(e: PointerEvent) {
    this.toss.place(this.room());
    this.toss.moveCrab(e.clientX, e.clientY, e.timeStamp);
  }
  dropCrab(e: PointerEvent) {
    const tell = this.toss.dropCrab(e.timeStamp, e.type === "pointercancel");
    if (tell && !this.local) sendTouched(tell);
    this.wake();
  }
  /** What a tap on one of somebody's boxes is for. What hits any of them hits that person, so what keeps popcorn off goes up in front of all of them. */
  private held = (person: string, key: string) => (blocks(this.sitting.get(key)?.hand ?? "none") ? this.all(person) : [key]);
  private all = (person: string) => [...this.boxes.keys()].filter((key) => personOf(key) === person);

  // ===== Hits =====

  private later(ms: number, what: () => void) {
    this.timers.push(window.setTimeout(what, ms));
  }
  /** Throws what they were hit with at one of their own boxes, then calls `after` with what each was, unless nothing moves. `from` is the popcorn of whoever threw each. */
  pelt(key: string, from: Flavor[], after: (came: (Bit | undefined)[]) => void) {
    const pieces = from.length, came: (Bit | undefined)[] = [];
    if (less.matches) return buzz(hitTap(0)), after(came);
    // Nobody could see it land while everything is stopped.
    if (this.toss.play()) this.wake();
    from.forEach((flavor, i) => this.later(i * 170, () => ((came[i] = this.toss.arrive(key, i, flavor)), this.wake())));
    this.later(pieces * 170 + 700, () => after(came));
  }
  /** Somebody is throwing right now. What hits a box that isn't in view isn't shown. Answers with what each is here, once it has been thrown. */
  play(by: string, thrown: Thrown[]): Map<Thrown, Bit | undefined> {
    const here = new Map<Thrown, Bit | undefined>();
    if (less.matches) return here;
    thrown.forEach((t, i) => this.later(i * EACH, () => {
      const to = this.find(t.to ?? by, t.hit?.row), row = to ? rowOf(to) : undefined;
      if (!to) return;
      this.toss.place(this.room());
      if (t.to === null) this.toss.hop(to);
      else here.set(t, this.toss.replay({ ...t, of: `${by} ${t.piece}`, by: this.find(by, row), from: t.from && this.find(t.from, row), to }));
      this.wake();
    }));
    return here;
  }
}

const Around = createContext<{ stage: Stage; drawn: number } | null>(null);
/** What the scenery uses (scenery.tsx). */
export const useStage = () => useContext(Around)!.stage;

/** Goes around a screen whose boxes have popcorn to throw. When it hits someone, it hits them on their own phone too: now if they're here, or else the next time they are.
 * A `local` one is only on this phone: nothing is sent from it or played on it. `place` is what's around everyone, which some of the tools go by. */
export function Tossing({ children, place, local = false }: { children: ReactNode; place: PlaceId | null; local?: boolean }) {
  const { s, say, name, person, refresh } = useApp();
  const [stage] = useState(() => new Stage());
  const [drawn, draw] = useReducer((n: number) => n + 1, 0);
  const around = useMemo(() => ({ stage, drawn }), [stage, drawn]);
  stage.me = s.me.id;
  stage.local = local;
  stage.tools.offers(toolsIn(place));
  stage.draw = draw;
  useEffect(() => stage.open(), [stage]);
  useShaking(stage.swung);

  /** Thrown at them just now, with their own box out of view. */
  const [missed, setMissed] = useState<State["hits"]>([]);
  /** Who has hit them while they're here. They're told the first time. After that they can see it, unless nothing moves. */
  const told = useRef(new Set<string>());
  const news = useRef<{ by: string; piece: () => Bit | undefined }[]>([]);
  const tell = useRef(() => {});
  tell.current = () => {
    // What their own blade or umbrella kept off them never hit them.
    const by = news.current.splice(0).filter((n) => !n.piece()?.fended).map((n) => n.by);
    if (!by.length) return;
    for (const id of by) told.current.add(id);
    say(hitText([...new Set(by)].map((id) => name(id)), by.length));
  };
  useVolleys(!local, (v) => {
    if (v.touched) return stage.touch(v.touched, true);
    if (v.tooled) return stage.tooled(v.by, v.tooled);
    if (v.used) {
      const { used } = v;
      // They've only just picked it up, so it's played once this phone knows.
      if (!stage.follow(used)) void refresh().then(() => setTimeout(() => stage.follow(used), 50));
      return;
    }
    const at = v.thrown.filter((t) => t.to === stage.me && !t.blocked), { saved } = v;
    const here = less.matches || stage.find(stage.me) !== null;
    const played = stage.play(v.by, here ? v.thrown : v.thrown.filter((t) => t.to !== stage.me));
    if (!at.length) return;
    if (!here) return void (saved && setMissed((old) => [...old, { id: saved, from: v.by, pieces: at.length }]));
    if (saved) saw([saved]);
    if (less.matches && !stage.toss.covered) buzz(hitTap(0));
    if (less.matches ? stage.toss.covered : told.current.has(v.by)) return;
    // By then they have all been thrown and got here.
    if (!news.current.length) setTimeout(() => tell.current(), 1000 + v.thrown.length * EACH);
    news.current.push(...at.map((t) => ({ by: v.by, piece: () => played.get(t) })));
  });

  // What they were hit with waits until their own box has been on the screen for a moment, so they see it land.
  const hits = local ? [] : [...s.hits, ...missed.filter((h) => !s.hits.some((o) => o.id === h.id))].filter((h) => !landed.has(h.id));
  const latest = useRef(hits);
  latest.current = hits;
  const waiting = hits.length > 0;
  useEffect(() => {
    if (!waiting) return;
    let looks = 0;
    const timer = setInterval(() => {
      const mine = document.visibilityState === "visible" ? stage.find(stage.me) : null;
      looks = mine ? looks + 1 : 0;
      if (!mine || looks < 2) return;
      looks = 0;
      const now = latest.current.filter((h) => !landed.has(h.id));
      if (!now.length) return;
      for (const h of now) landed.add(h.id);
      const from = now.flatMap((h) => Array<string>(h.pieces).fill(h.from));
      stage.pelt(mine, from.map((id) => (person(id) ?? NOBODY).outfit.flavor), (came) => {
        const by = from.filter((_, i) => !came[i]?.fended);
        if (by.length) say(hitText([...new Set(by)].map((id) => name(id)), by.length));
        saw(now.map((h) => h.id));
      });
    }, 400);
    return () => clearInterval(timer);
  }, [waiting, stage]);

  return (
    <Around.Provider value={around}>
      <Holding>{children}</Holding>
      {createPortal(<Air stage={stage} />, document.body)}
      {createPortal(<Tray tools={stage.tools} inside={stage.toss.inside} load={stage.toss.load} hats={stage.toss.kept.map(({ box, mood }) => ({ outfit: (person(personOf(box)) ?? NOBODY).outfit, mood }))} clinging={stage.toss.clinging} />, document.body)}
    </Around.Provider>
  );
}

/** Everything that has come off a box, or is on its way to one. */
export function Air({ stage }: { stage: Stage }) {
  const { person } = useApp();
  return (
    <div className={stage.toss.paused ? "air stopped" : "air"} aria-hidden="true" ref={(el) => void (stage.air = el)}>
      <div className="tint" ref={(el) => void (stage.tint = el)} />
      {stage.toss.bits.map((b) => <Loose key={b.id} id={b.id} v={b.drawn} popped={b.popped} half={b.half} flavor={b.flavor} held={b.held} size={stage.toss.size} stage={stage} outlined />)}
      {/* In front of popcorn, because that's what they land on. */}
      {stage.toss.fallen.map(({ key, box, mood, crab, loose: { k } }) => (
        <div key={key} className="fallen" ref={(el) => void (el ? stage.fallen.set(key, el) : stage.fallen.delete(key))}>
          {crab ? <CrabAlone crab={crab} size={k * WIDE} /> : <HatAlone outfit={(person(personOf(box)) ?? NOBODY).outfit} mood={mood} size={k * WIDE} />}
        </div>
      ))}
      {stage.toss.birds.map(({ id }) => (
        <div key={id} className="fallen" ref={(el) => void (el ? stage.birds.set(id, el) : stage.birds.delete(id))}>
          <ToucanArt size={stage.toss.tubs.get(id)?.spot.k ?? 1} />
        </div>
      ))}
      {stage.toss.props.map(({ id, kind, v }) => (
        <div key={id} className="fallen" ref={(el) => void (el ? stage.props.set(id, el) : stage.props.delete(id))}><PropArt kind={kind} v={kind === "bill" ? 0 : v} /></div>
      ))}
      {stage.toss.walkers.map((w) => (
        <div key={w.id} className="fallen" ref={(el) => void (el ? stage.walkers.set(w.id, el) : stage.walkers.delete(w.id))}><CrabWalking shell={w.shell} bare={w.bare} /></div>
      ))}
      <Gulls gulls={stage.toss.gulls} els={stage.gulls} />
      <ParisLoose toss={stage.toss} els={stage.paris} />
      <div ref={(el) => void (stage.dust = el)} />
      {stage.toss.lights.map((l) => <div key={l.id} className="fallen" ref={(el) => void (el ? stage.lights.set(l.id, el) : stage.lights.delete(l.id))}><LightArt kind={l.kind} lit={l.lit} /></div>)}
    </div>
  );
}

/** Someone's box, with popcorn to pull off and throw, inside `Tossing`. `row` says which of their boxes it is. */
export function TossBox({ row, p: who, mood, size }: { row: "front" | "night"; p: Person & { /** They're having a nap in the lean-to (hut.tsx), and a tap wakes them. */ asleep?: true }; mood: Mood; size: string }) {
  const { s, name } = useApp(), p = useTried(who), { asleep } = who;
  const { stage } = useContext(Around)!;
  const key = keyOf(row, p.id), mine = p.id === s.me.id;
  const shape = hairOf(p.outfit), { flavor, hat, body, print, face, hand } = p.outfit, raised = useRaised(p.outfit);
  useLayoutEffect(() => stage.sit(key, { me: mine, outside: row === "front", shape, flavor, hat, body, print, face, hand, mood, raised }), [stage, key, row, mine, shape, flavor, hat, body, print, face, hand, mood, raised]);
  useLayoutEffect(() => () => stage.sit(key, null), [stage, key]);
  const { left, spent } = p;
  useLayoutEffect(() => {
    if (!left) return;
    stage.lefts.set(key, left);
    return () => void stage.lefts.delete(key);
  }, [stage, key, left]);
  const t = stage.toss.tubs.get(key);
  const real = useMemo((): Real => ({ calm: () => stage.calm, sneeze: (side: Side) => stage.sneeze(key, side), soaked: () => { const wet = stage.toss.soaked(key); return wet && { ...wet, dry: !!stage.hut?.has(key) }; } }), [stage, key]);
  useLayoutEffect(() => (stage.faces.set(key, real), () => void stage.faces.delete(key)), [stage, key, real]);
  const { hold, swap, menu, open } = useHolding({ mine, stop: mine && row !== "night", box: () => stage.boxes.get(key), floor: stage.floor, drop: stage.drop });
  // A tap on what you're holding, or anywhere on your box under the popcorn, because a hand is only as wide as a finger at best. Only your own: nobody
  // else can set off what somebody is holding (the owner's choice, 30 December 2026, over anybody being able to).
  const use = { className: "use", onClick: () => (hand === "none" ? open() : stage.use(key)) };
  const grab = { className: "grab", onPointerDown: (e: Press) => stage.press(e, { box: key }) };
  const look = t?.mood === mood && t.shape === shape ? t.look : undefined;
  return (
    <>
    <div className={asleep ? "tosser asleep" : "tosser"} style={{ width: size, "--raised": raised } as CSSProperties} {...(asleep ? {} : hold)} ref={(el) => void (el ? stage.boxes.set(key, el) : stage.boxes.delete(key))}>
      <Cast><Drawn of={p} mood={mood} size="100%" look={look} shadow /></Cast>
      <div className={stage.toss.paused ? "stopped" : undefined} ref={(el) => void (el ? stage.rocks.set(key, el) : stage.rocks.delete(key))}>
        <RealPopcorn.Provider value={real}>
          <Drawn key={mood} of={p} mood={mood} size="100%" pop={mine} lively idles look={look} />
        </RealPopcorn.Provider>
      </div>
      {/* What a finger lands on: the popcorn, and a little round it. Throwing takes a hand, so only their own box is a stop for a keyboard, once, where one hops out. */}
      {asleep && <button type="button" className="wake" aria-label={mine ? "Wake your popcornhead up" : `Wake ${name(p.id)} up`} onClick={() => stage.touch({ id: "lean-to" })} />}
      {!asleep && mood !== "out" &&
        (mine && row !== "night" ? (
          <button type="button" aria-label="Take a piece of popcorn from your popcornhead" onClick={(e) => e.detail === 0 && stage.hop(key)} {...grab} />
        ) : (
          <div {...grab} />
        ))}
      {!asleep && mine && (row !== "night" ? <button type="button" aria-label={hand === "none" ? "Pick something to hold" : DOES[trickOf(hand)].replace("{it}", nameOf("hand", hand).toLowerCase())} {...use} /> : <div {...use} />)}
      {left && mood !== "out" && mine && (row !== "night"
        ? <button type="button" className="use-left" aria-label={useLabel(left, left === "scroll" && !spent && !stage.local)} onClick={() => stage.useLeft(key, left)} />
        : <div className="use-left" onClick={() => stage.useLeft(key, left)} />)}
      {!asleep && swap}
      {stage.toss.paused === key && <PauseSign />}
    </div>
    {/* Not what's to pick from. */}
    {!asleep && menu && <ByFire casts={null}>{menu}</ByFire>}
    </>
  );
}

/** Everyone's box, as in `People`, on the next night's ticket. */
export const TossPeople = (rest: { mood: (p: Person) => Mood; word: (p: Person) => string }) => (
  <People {...rest} draw={(p, mood) => <TossBox row="night" p={p} mood={mood} size="min(100%, 4rem)" />} />
);
const Drawn = memo(Box);

/** A piece that's been pulled off. A tap eats it, and that tap doesn't also press whatever it was lying on. */
export const Loose = memo(function Loose({ id, v, popped, half, flavor, held, size, stage, outlined }: { id: number; v: number; popped: boolean; half: Bit["half"]; flavor: Flavor; held: boolean; size: number; stage: Pick<Stage, "bits" | "press">; outlined?: boolean }) {
  return (
    <div className={held ? "bit held" : "bit"} ref={(el) => void (el ? stage.bits.set(id, el) : stage.bits.delete(id))} onPointerDown={(e) => stage.press(e, { bit: id })} onTouchEnd={(e) => e.preventDefault()}>
      <Corn popped={popped} half={half} v={v} flavor={flavor} size={`${(popped ? 31 : 21) * size}px`} outlined={outlined} />
    </div>
  );
});
