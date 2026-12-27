import { Art } from "./art.tsx";
import { CREAM, GOLD, HAIR, THIN, bit, num, oval, solid, starD, tile } from "./draw.ts";

// What flies off the things people hold on Now (shared/tricks.ts): a flare on its way up and once it has gone off, and an ember from a torch. The
// sign over a remote that has paused everything is here too. This flare burns out. A small one that stays lit is how a flare gun says someone
// can't make it (outlast.ts), so the two have to look different.

const FLARE = "#E36A35";
const spikes = (r: number) => `M${Array.from({ length: 24 }, (_, i) => { const a = (Math.PI * i) / 12, q = i % 2 ? r * 0.47 : i % 4 ? r * 0.79 : r; return `${num(q * Math.sin(a))} ${num(-q * Math.cos(a))}`; }).join("L")}Z`;
const BURST = bit(oval(0, 0, 34), "#F08A4B", 0.26) + bit(oval(0, 0, 25), "#F08A4B", 0.3) + solid(spikes(28), FLARE, THIN) + bit(starD(0, 0, 15, 0.6), GOLD) + bit(oval(0, 0, 5.2), CREAM);
const SHOT = bit(oval(0, 0, 13), "#F08A4B", 0.35) + solid(oval(0, 0, 6.2), FLARE, THIN) + bit(oval(0, 0, 3), CREAM);
const EMBER = bit(oval(0, 0, 8.5), "#F08A4B", 0.35) + solid(starD(0, 0, 6.5, 0.55), GOLD, HAIR);
/** One of them, with the middle of it at 0, 0. */
export const LightArt = ({ kind, lit }: { kind: "flare" | "ember"; lit: boolean }) => (
  <svg viewBox="-40 -40 80 80" style={{ width: 116, height: 116, margin: "0 0 -58px -58px" }}><Art svg={kind === "ember" ? EMBER : lit ? BURST : SHOT} /></svg>
);
const BARS = solid(tile(-10, -11, 7.5, 22, 2), CREAM, THIN) + solid(tile(2.5, -11, 7.5, 22, 2), CREAM, THIN);
export const PauseSign = () => <svg className="paused" viewBox="-14 -14 28 28" aria-hidden="true"><Art svg={BARS} /></svg>;
