import type { Reaction } from "../../shared/talk.ts";

// What a reaction does as it's put on something (the owner asked for more than a small pop, 27 December 2026). It comes down hard on the corner,
// small ones of the same fly off, and what was said is knocked. Then it does something of its own, and the words go along with it. It's all over
// in about a second, because eyes are on the TV.

/** How long yours takes to come over from where you picked it, and how long any of them takes to come down, in milliseconds. */
const OVER = 230, DOWN = 150;
/** How long each goes on after that: the reaction, the words, and what flies off. */
const AFTER = 680, KNOCK = 520, FLIES = 620;
/** How many small ones fly off. */
export const FLECKS = 7;

const rocking = (by: number, times: number) => Array.from({ length: times }, (_, i) => by * (i % 2 ? -1 : 1) * (1 - i / times));
/** What each does once it has landed, which is also what your own feels like (`REACTION_FEELS`, shared/buzz.ts), and what the words do. `way` is 1 when the corner it's on is the right one, and -1 for the left. */
const MOVES: Record<Reaction, { its: string[]; words: (way: number) => string[] }> = {
  // Beats twice.
  heart: { its: ["scale(1.55)", "scale(0.95)", "scale(1.35)"], words: () => ["scale(1.045)", "scale(0.99)", "scale(1.03)"] },
  up: { its: ["translateY(-15px) scale(1.2, 1.35) rotate(-14deg)", "scale(1.2, 0.82)", "translateY(-5px)"], words: (way) => [`translateY(-10px) rotate(${way * -1.4}deg)`, "translateY(2px)"] },
  down: { its: ["translateY(9px) scale(1.2, 1.35) rotate(12deg)", "translateY(6px) scale(1.25, 0.85)", "translateY(-2px)"], words: (way) => [`translateY(11px) rotate(${way * 3}deg)`, `translateY(9px) rotate(${way * 2.4}deg)`, "translateY(-2px)"] },
  haha: { its: rocking(24, 8).map((r, i) => `translateY(${i % 2 ? 0 : -5}px) scale(1.25) rotate(${r}deg)`), words: () => rocking(2.2, 7).map((r) => `rotate(${r}deg)`) },
  wow: { its: ["scale(1.75) rotate(-8deg)", ...rocking(4, 6).map((x) => `translateX(${x}px) scale(1.55)`)], words: () => ["translateY(-8px) scale(1.03)", ...rocking(5, 5).map((x) => `translateX(${x}px)`)] },
  what: { its: ["scale(1.4) rotate(-28deg)", "scale(1.3) rotate(24deg)", "rotate(-10deg)"], words: (way) => [`rotate(${way * -2.6}deg)`, `rotate(${way * 1.6}deg)`] },
};

/**
 * Puts one down on what was said. `mark` is the reaction, with the small ones in it, and `from` is where it was picked, for your own. Answers how
 * long until it lands, in milliseconds.
 */
export function land(puff: HTMLElement, mark: HTMLElement, what: Reaction, from: DOMRect | null): number {
  const chip = mark.querySelector<SVGElement>(":scope > .chip")!, at = chip.getBoundingClientRect(), lands = (from ? OVER : 0) + DOWN;
  const { its, words } = MOVES[what], all = lands + AFTER;
  const over = from && [from.left + from.width / 2 - at.left - at.width / 2, from.top + from.height / 2 - at.top - at.height / 2];
  chip.animate(
    [
      ...(over ? [{ transform: `translate(${over[0]}px, ${over[1]}px) scale(${from.width / at.width})`, easing: "ease-out" }] : []),
      { offset: (lands - DOWN) / all, opacity: over ? 1 : 0, transform: `${over ? `translate(${over[0] * 0.2}px, ${over[1] * 0.2}px) ` : ""}translateY(-24px) scale(2.7) rotate(-16deg)`, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
      { offset: lands / all, opacity: 1, transform: "scale(0.72)", easing: "ease-out" },
      ...its.map((transform) => ({ transform, easing: "ease-in-out" })),
      { transform: "none" },
    ],
    { duration: all },
  );
  // The corner it lands on goes down first.
  const way = puff.classList.contains("yours") ? -1 : 1;
  puff.animate([{ transform: "none", easing: "ease-out" }, { offset: 0.14, transform: `translateY(6px) rotate(${way * 2.6}deg) scale(0.985)`, easing: "ease-in-out" }, ...words(way).map((transform) => ({ transform, easing: "ease-in-out" })), { transform: "none" }], { duration: KNOCK, delay: lands });
  // Up and to the sides, so they're not over the words.
  mark.querySelectorAll(".fleck").forEach((fleck, i) => {
    const a = -Math.PI + (i * Math.PI) / (FLECKS - 1), far = i % 2 ? 58 : 42, x = Math.cos(a) * far, y = Math.sin(a) * far, turn = (i % 2 ? 1 : -1) * (12 + i * 5);
    fleck.animate(
      [{ opacity: 1, transform: "scale(0.4)", easing: "cubic-bezier(0.1, 0.8, 0.4, 1)" }, { offset: 0.55, opacity: 1, transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, easing: "ease-in" }, { opacity: 1, transform: `translate(${x * 1.12}px, ${y + 12}px) rotate(${turn * 1.6}deg) scale(0)` }],
      { duration: FLIES + (i % 3) * 60, delay: lands },
    );
  });
  return lands;
}
