import { OFF } from "./passed.ts";
import { itemName, type ItemId } from "../../shared/weekly.ts";

// What happens on Now when the item that gets passed around (passed.ts) is tapped. It moves in the hand, and something comes off it into `dust`,
// which the remote stops along with everything else (toss.tsx).

/** `opens` is for a scroll that hasn't been used, which opens instead (scroll.tsx). */
export const useLabel = (item: ItemId, opens: boolean) => (opens ? "Use your scroll to vote someone off the island" : `${item === "outlast" ? "Strike" : "Shake"} your ${itemName(item)}`);

/** How each moves, around the hand or, for the sign, the hole it hangs by. */
const MOVES: Record<ItemId, { about: string; turns: number[]; takes: number }> = {
  outlast: { about: "23px 113px", turns: [0, -12, 7, -12, 7, 0], takes: 560 },
  scroll: { about: "23px 113px", turns: [0, -12, 7, -12, 7, 0], takes: 560 },
  "love-is-blind": { about: "23px 113px", turns: [0, -16, 12, -6, 0], takes: 600 },
  "magnolia-motel": { about: "23px 79px", turns: [0, 28, -20, 12, -6, 0], takes: 1100 },
  mystery: { about: "23px 98px", turns: [0, -10, 10, -10, 10, -6, 0], takes: 600 },
};

/** Where one of the things that come off is, so far along: how far across and down from the item, how big, and how much it's turned. */
type Way = (i: number) => { many: number; delay: number; takes: number; size: number; path: [x: number, y: number, scale: number, turn: number, opacity: number][] };
const random = (from: number, to: number) => from + Math.random() * (to - from);
const WAYS: Record<ItemId, Way> = {
  // Two strikes, each a spray that shoots up and rains down.
  outlast: (i) => {
    const x = random(-20, 75), y = random(-75, -15);
    return { many: 22, delay: i < 11 ? 60 : 280, takes: random(420, 800), size: random(7, 17), path: [[0, 0, 1, 0, 1], [x * 0.7, y, 1, 140, 1], [x, y + random(45, 100), 0.3, 260, 0]] };
  },
  scroll: (i) => {
    const x = random(-20, 75), y = random(-75, -15);
    return { many: 5, delay: i * 50, takes: random(420, 800), size: random(7, 17), path: [[0, 0, 1, 0, 1], [x * 0.7, y, 1, 140, 1], [x, y + random(45, 100), 0.3, 260, 0]] };
  },
  "love-is-blind": (i) => {
    const x = random(-30, 40);
    return { many: 7, delay: i * 90, takes: 1300, size: random(16, 27), path: [[0, 0, 0.3, 0, 1], [x, -40, 1, random(-20, 20), 1], [x * 0.4, -105, 1, random(-20, 20), 0]] };
  },
  "magnolia-motel": (i) => ({ many: 3, delay: i * 330, takes: 1400, size: 14 + i * 6, path: [[0, 0, 0.4, 0, 1], [16 + i * 6, -38, 1, -12, 1], [6 + i * 14, -82, 1.1, 10, 0]] }),
  mystery: (i) => {
    const x = (i - 2) * 22;
    return { many: 5, delay: i * 60, takes: 800, size: 22, path: [[0, 0, 0.3, 0, 1], [x, random(-60, -35), 1.1, x / 2, 1], [x * 1.2, -20, 0.8, x, 0]] };
  },
};

export function playItem(box: Element, item: ItemId, dust: HTMLElement | null, still: boolean) {
  const [held] = box.querySelectorAll(".other");
  if (!held) return;
  const { left, top, width } = held.getBoundingClientRect();
  if (!still) {
    const { about, turns, takes } = MOVES[item];
    // Each part is there twice, because the box has an outline (outline.tsx).
    for (const el of box.querySelectorAll<SVGGElement>(".other")) {
      el.style.transformOrigin = about;
      el.animate(turns.map((t) => ({ transform: `rotate(${t}deg)` })), { duration: takes, easing: "ease-in-out" });
    }
    for (const el of box.querySelectorAll(".other .striker")) {
      el.animate([0, 1, 0, 1, 0].map((down) => ({ transform: `translate(${-5 * down}px, ${17 * down}px)` })), { duration: 440, easing: "ease-in" });
    }
  }
  const way = WAYS[item], { many } = way(0);
  for (let i = 0; i < many; i++) {
    const { delay, takes, size, path } = way(i), c = document.createElement("span");
    // With less motion they only show beside it, and go.
    const [x, y] = [left + width / 2 + (still ? (i % 4) * 9 - 12 : 0), top + (still ? -((i % 3) * 8) : 6)];
    c.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    c.innerHTML = `<svg viewBox="-12 -12 24 24" width="100%" height="100%" overflow="visible">${OFF[item]}</svg>`;
    dust?.append(c);
    const frames = still ? [{ opacity: 1 }, { opacity: 0 }] : path.map(([dx, dy, scale, turn, opacity]) => ({ transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(${scale})`, opacity }));
    c.animate(frames, { duration: takes, delay: still ? 0 : delay, fill: "backwards", easing: "ease-out" }).onfinish = () => c.remove();
  }
}
