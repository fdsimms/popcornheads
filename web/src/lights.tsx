import { Art } from "./art.tsx";
import type { Light } from "../../shared/toss.ts";
import { FLYING } from "./outlast.ts";
import { Outline } from "./outline.tsx";
import { CREAM, GOLD, HAIR, KERNEL, THIN, bit, looseIn, num, oval, solid, starD, tile, turn } from "./draw.ts";

// What flies off the things people hold on Now (shared/tricks.ts): a flare on its way up and once it has gone off, the gold one's fireworks, an ember from a torch, a spark from a
// blade, a balloon as it bursts, and a toucan. The sign over a remote that has paused everything is here too. This flare burns out. A small one that stays lit is how a flare gun says someone
// can't make it (outlast.ts), so the two have to look different.

const FLARE = "#E36A35";
const spikes = (r: number) => `M${Array.from({ length: 24 }, (_, i) => { const a = (Math.PI * i) / 12, q = i % 2 ? r * 0.47 : i % 4 ? r * 0.79 : r; return `${num(q * Math.sin(a))} ${num(-q * Math.cos(a))}`; }).join("L")}Z`;
const BURST = bit(oval(0, 0, 34), "#F08A4B", 0.26) + bit(oval(0, 0, 25), "#F08A4B", 0.3) + solid(spikes(28), FLARE, THIN) + bit(starD(0, 0, 15, 0.6), GOLD) + bit(oval(0, 0, 5.2), CREAM);
const SHOT = bit(oval(0, 0, 13), "#F08A4B", 0.35) + solid(oval(0, 0, 6.2), FLARE, THIN) + bit(oval(0, 0, 3), CREAM);
const SPARK = solid(starD(0, 0, 20, 0.42), CREAM, THIN) + bit(starD(0, 0, 10, 0.5), GOLD);
const BANG = solid(spikes(38), GOLD, THIN) + bit(spikes(24), CREAM);
const EMBER = bit(oval(0, 0, 8.5), "#F08A4B", 0.35) + solid(starD(0, 0, 6.5, 0.55), GOLD, HAIR);
/** `n` of something in a ring, `r` from the middle, each standing away from it. */
const around = (n: number, r: number, first: number, one: (i: number) => string) => Array.from({ length: n }, (_, i) => turn(`rotate(${num(first + (360 * i) / n)}) translate(0 ${-r})`, one(i))).join("");
/** A kernel goes up, and it's gold popcorn when it bursts. */
const SHELL = bit(oval(0, 0, 15), GOLD, 0.35) + solid(starD(-6, 20, 4), CREAM, HAIR) + solid(starD(5, 27, 5.5), CREAM, HAIR) + solid(starD(-2, 37, 3.4), CREAM, HAIR) + KERNEL;
const FIREWORK =
  around(10, 27, 0, () => bit("M0 -17L2.4 5Q0 8 -2.4 5Z", "#D9951A")) +
  around(5, 43, 18, () => solid(starD(0, 0, 7), CREAM, HAIR)) +
  around(10, 58, 0, (i) => looseIn(i % 2 ? "#FFE08A" : GOLD, i % 2 ? GOLD : "#D9951A", i)) +
  solid(starD(0, 0, 13, 0.6), GOLD, THIN);
/** One of them, with the middle of it at 0, 0. */
export const LightArt = ({ kind, lit }: { kind: Light["kind"]; lit: boolean }) => (
  <svg viewBox="-40 -40 80 80" style={{ width: 116, height: 116, margin: "0 0 -58px -58px" }}><Art svg={{ ember: EMBER, spark: SPARK, bang: BANG, flare: lit ? BURST : SHOT, firework: lit ? FIREWORK : SHELL }[kind]} /></svg>
);
/** The toucan in the air. */
export const BirdArt = ({ size }: { size: number }) => {
  const w = 104 * size;
  return <svg viewBox="-52 -52 104 104" style={{ width: w, height: w, margin: `0 0 ${-w / 2}px ${-w / 2}px` }}><Outline><Art svg={FLYING} /></Outline></svg>;
};
const BARS = solid(tile(-10, -11, 7.5, 22, 2), CREAM, THIN) + solid(tile(2.5, -11, 7.5, 22, 2), CREAM, THIN);
export const PauseSign = () => <svg className="paused" viewBox="-14 -14 28 28" aria-hidden="true"><Art svg={BARS} /></svg>;
