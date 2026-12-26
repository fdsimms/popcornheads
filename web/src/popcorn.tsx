import type { CSSProperties } from "react";
import { BOXES, HEAPS, KERNELS, type Mood } from "../../shared/boxes.ts";
import type { Doing, Look } from "../../shared/toss.ts";

// The drawings: everyone's popcorn box, the single pieces and kernels that ratings are made of, and the edges and heaps made of them.

const INK = "#2B1020";
const CREAM = "#FFF9E8";
const CORN = "#FFF3CF";
const GOLD = "#EDB84C";

const KernelAt = ({ x, y, turn, size = 1 }: { x: number; y: number; turn: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
    <path d="M0 -10C7 -6 9 2 7 7Q0 13 -7 7C-9 2 -7 -6 0 -10Z" fill={GOLD} stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />
    <path d="M-3 -2q1 -3 3 -4" stroke={CORN} strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </g>
);

/** What a box holds when nobody has touched it. */
const heapOf = (box: number, mood: Mood) =>
  mood === "in" ? (HEAPS[box] ?? HEAPS[0]).map(([x, y, r], id) => ({ id, x, y, r })) : mood === "wait" ? KERNELS.map(([x, y], id) => ({ id, x, y, r: 9 })) : [];
/** Where someone looks when nothing is going on: straight ahead, or away while they haven't said. */
const AHEAD = { in: { x: 0, y: 0, doing: null }, wait: { x: 2, y: -3, doing: null }, out: { x: 0, y: 0, doing: null } };

/**
 * Someone's popcorn box: full when they're in, a few unpopped kernels while they haven't said, shut when they can't. `size` is how wide
 * it is, as a CSS length. It pops as it appears with `pop`, so give it a new key to do it again. Give it a `label` when nothing beside
 * it says the same. `look` is for one whose popcorn is being pulled off (toss.tsx).
 */
export function Box({ box, mood = "in", size, label, style, pop, look }: { box: number; mood?: Mood; size: string; label?: string; style?: CSSProperties; pop?: boolean; look?: Look }) {
  const { color } = BOXES[box] ?? BOXES[0];
  const line = { stroke: INK, strokeWidth: 4.6, strokeLinejoin: "round" as const };
  const heap = look?.heap ?? heapOf(box, mood);
  const inside = <path d="M22 64Q60 40 98 64Z" fill="#4A2233" stroke={INK} strokeWidth="4" />;
  return (
    <svg viewBox="0 -4 120 144" className={pop ? "box pop" : "box"} style={{ width: size, ...style }} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {mood === "in" && (
        <>
          {look?.short && inside}
          {heap.map(({ id, x, y, r }) => <circle key={id} cx={x} cy={y} r={r + 4} fill={INK} />)}
          {heap.map(({ id, x, y, r }) => <circle key={id} cx={x} cy={y} r={r} fill={CORN} />)}
          {heap.map(({ id, x, y, r }) => id % 2 === 0 && <path key={id} d={`M${x - r * 0.45} ${y + r * 0.1}q${r * 0.45} ${-r * 0.75} ${r * 0.9} 0`} fill="none" stroke={GOLD} strokeWidth="3.6" strokeLinecap="round" />)}
        </>
      )}
      {mood === "wait" && (
        <>
          {inside}
          {heap.map(({ id, x, y, r }) => <KernelAt key={id} x={x} y={y} turn={KERNELS[id][2]} size={r / 9} />)}
        </>
      )}
      <path d="M20 66H100L91 131Q90 137 84 137H36Q30 137 29 131Z" fill={color} {...line} />
      <path d="M24.6 74H36L40.5 134.6H36.5Q32 134.6 31.4 130.5Z" fill={CREAM} />
      <path d="M95.4 74H84L79.5 134.6H83.5Q88 134.6 88.6 130.5Z" fill={CREAM} />
      {mood === "out" ? (
        <>
          <path d="M15 60L28 46H92L105 60L102 72H18Z" fill={color} {...line} />
          <path d="M16 60H104" stroke={INK} strokeWidth="4" />
          <path d="M44 46L52 60M76 46L68 60" stroke={INK} strokeWidth="3.4" />
        </>
      ) : (
        <path d="M15 60H105L102 77L92.5 71L83 78L71.5 71L60 78L48.5 71L37 78L27.5 71L18 77Z" fill={color} {...line} />
      )}
      <Eyes mood={mood} {...(look ?? AHEAD[mood])} />
      <Mouth mood={mood} doing={look?.doing ?? null} />
    </svg>
  );
}

const Line = ({ d }: { d: string }) => <path d={d} fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />;

/** `x` and `y` are where they're looking. */
function Eyes({ mood, x, y, doing }: { mood: Mood; x: number; y: number; doing: Doing }) {
  if (doing === "ouch") return <Line d="M42 84L51 89L42 94M78 84L69 89L78 94" />;
  if (mood === "out") return <Line d="M40 89Q47 96 54 89M66 89Q73 96 80 89" />;
  if (mood === "in" && doing !== "bare") return <>{[47, 73].map((at) => <circle key={at} cx={at + x} cy={90 + y} r="4.6" fill={INK} />)}</>;
  return (
    <>
      {[47, 73].map((at) => <circle key={at} cx={at} cy="88" r="7.5" fill={CREAM} stroke={INK} strokeWidth="3" />)}
      {[47, 73].map((at) => <circle key={at} cx={at + x} cy={88 + y} r="3.4" fill={INK} />)}
    </>
  );
}

function Mouth({ mood, doing }: { mood: Mood; doing: Doing }) {
  if (doing === "bite") return <Line d="M50 105Q60 112 70 105" />;
  if (doing === "chew") return <Line d="M53 109Q60 103 67 109" />;
  if (doing === "ouch") return <Line d="M51 109L56 104L62 110L69 104" />;
  if (doing === "bare") return <circle cx="60" cy="109" r="5" fill={INK} />;
  if (doing === "open") {
    return (
      <>
        <path d="M46 99H74Q75 124 60 124Q45 124 46 99Z" fill={INK} />
        <path d="M51 119Q60 110 69 119Q66 124 60 124Q54 124 51 119Z" fill="#FF7A7A" />
      </>
    );
  }
  if (mood === "wait") return <Line d="M54 107H66" />;
  if (mood === "out") return <Line d="M53 108Q60 102 67 108" />;
  return (
    <>
      <path d="M49 100H71Q70 113 60 113Q50 113 49 100Z" fill={INK} />
      <path d="M54 109.5Q60 105 66 109.5Q63 113 60 113Q57 113 54 109.5Z" fill="#FF7A7A" />
    </>
  );
}

const PIECES: [x: number, y: number, r: number][][] = [
  [[12, 14, 7], [22, 11, 7.5], [27, 20, 6.5], [17, 22, 7.5]],
  [[11, 18, 7], [18, 10, 7], [27, 14, 7], [22, 23, 7]],
];
const Piece = ({ v }: { v: number }) => (
  <>
    {PIECES[v % 2].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r + 2.5} fill={INK} />)}
    {PIECES[v % 2].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={CORN} />)}
    <circle cx="18" cy="16" r="6" fill={CORN} />
    <path d="M14 17q4 -6 8 -1" fill="none" stroke={GOLD} strokeWidth="2.6" strokeLinecap="round" />
  </>
);
/** One piece of popcorn, or one kernel that hasn't popped. */
export function Corn({ popped, v = 0, size, style, pop }: { popped: boolean; v?: number; size?: string; style?: CSSProperties; pop?: boolean }) {
  return (
    <svg viewBox="0 0 36 34" className={pop ? "corn pop" : "corn"} style={{ width: size, ...style }} aria-hidden="true">
      {popped ? <Piece v={v} /> : <KernelAt x={18} y={18} turn={0} />}
    </svg>
  );
}

/** Where a picture meets the page: a heaped edge in the page's color, like the top of a full box. */
export function Edge() {
  const sizes = [36, 30, 42, 34, 36, 42, 30, 34, 42, 36, 30, 34];
  let d = "M-14 30V24";
  for (let x = -14, i = 0; x < 1100; x += sizes[i % sizes.length], i++) {
    const s = sizes[i % sizes.length];
    d += `a${s / 2 + 1} ${s / 2 + 1} 0 0 1 ${s} 0`;
  }
  return <svg className="edge" width="1100" height="28" viewBox="0 0 1100 28" aria-hidden="true"><path d={`${d}V30Z`} fill="var(--page)" /></svg>;
}

/** Pieces flying about: x and y are percentages, and how big each is depends on the space. */
const FLYING: [x: number, y: number, size: number, turn: number][] = [
  [3, 9, 2.1, 20], [16, 30, 1.6, 140], [8, 54, 2.6, 250], [27, 8, 2.6, 75], [22, 67, 1.9, 310], [65, 6, 3, 190], [75, 27, 2.1, 40], [87, 10, 2.6, 285],
  [84, 52, 1.6, 110], [71, 73, 3, 5], [4, 79, 2.1, 200], [89, 78, 2.6, 335], [43, 4, 1.6, 90], [58, 20, 1.9, 260],
];
export const Flying = ({ drop, few }: { drop?: boolean; few?: boolean }) => (
  <div className="flying" aria-hidden="true">
    {FLYING.filter(([, y], i) => !few || (i % 2 === 0 && y > 15)).map(([x, y, size, turn], i) => (
      <span key={i} className={drop ? "drop" : ""} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 5) * 60}ms` }}>
        <Corn popped v={i} size={`${size}rem`} style={{ transform: `rotate(${turn}deg)` }} />
      </span>
    ))}
  </div>
);

const TOP: [x: number, y: number, size: number, turn: number, v: number][] = [
  [152, 86, 2.5, 12, 0], [212, 80, 2.7, 200, 1], [274, 88, 2.3, 95, 0], [96, 106, 2.5, 300, 1], [322, 102, 2.5, 160, 0], [178, 122, 2.7, 45, 1], [248, 118, 2.5, 250, 0],
  [42, 138, 2.3, 130, 1], [126, 134, 2.5, 15, 0], [294, 138, 2.7, 340, 1], [364, 134, 2.3, 80, 0], [6, 160, 2.5, 220, 1], [84, 156, 2.7, 170, 0], [162, 162, 2.5, 60, 1],
  [214, 156, 2.3, 280, 0], [264, 160, 2.5, 110, 1], [336, 156, 2.7, 30, 0], [40, 186, 2.5, 320, 1], [118, 182, 2.5, 90, 0], [188, 188, 2.7, 210, 1], [240, 182, 2.5, 0, 0],
  [302, 186, 2.3, 140, 1], [386, 182, 2.5, 260, 0], [-4, 210, 2.7, 50, 1], [78, 206, 2.5, 190, 0], [150, 212, 2.3, 330, 1], [216, 206, 2.7, 100, 0], [278, 210, 2.5, 230, 1],
  [340, 206, 2.5, 15, 0], [38, 230, 2.5, 290, 1], [112, 226, 2.7, 120, 0], [180, 232, 2.3, 40, 1], [252, 226, 2.5, 180, 0], [310, 230, 2.7, 70, 1], [374, 226, 2.5, 305, 0],
];
/** The heap and the lip of a box as wide as the page, for the page people join on. */
export function BigBox() {
  let lip = "M-6 0H396V34";
  for (let i = 0; i < 11; i++) lip += `L${390 - (i + 0.5) * (390 / 11)} 60L${390 - (i + 1) * (390 / 11)} 34`;
  return (
    <svg className="bigbox" viewBox="0 0 390 272" aria-hidden="true">
      <rect width="390" height="214" fill="var(--page)" />
      <svg width="390" height="214" overflow="hidden">{TOP.map(([x, y, size, turn, v], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(-19 -17)`}><Piece v={v} /></g>)}</svg>
      <path d={`${lip}L-6 34Z`} transform="translate(0 206)" fill="#C8203A" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

/** Back to front, across one repeat. */
const SPILL: [x: number, y: number, size: number, turn: number][] = [
  [36, 52, 1.9, 200], [128, 40, 2.1, 20], [214, 56, 1.9, 310], [292, 44, 2, 95], [80, 76, 2.1, 130], [172, 74, 2, 250], [254, 80, 2.1, 60], [338, 74, 1.9, 170],
  [30, 104, 2, 330], [118, 106, 2.1, 80], [206, 104, 1.9, 190], [298, 108, 2.1, 10],
];
/** Popcorn along the bottom of a wide window, however wide it is. */
export function Floor() {
  const wide = 360;
  return (
    <svg className="floor" width="100%" height="96" aria-hidden="true">
      <defs>
        <pattern id="spill" width={wide} height="96" patternUnits="userSpaceOnUse">
          {SPILL.flatMap(([x, y, size, turn], i) => [-wide, 0, wide].map((by) => <g key={`${i}${by}`} transform={`translate(${x + by} ${y}) rotate(${turn}) scale(${size}) translate(-19 -17)`}><Piece v={i} /></g>))}
        </pattern>
      </defs>
      <rect width="100%" height="96" fill="url(#spill)" />
    </svg>
  );
}

/** The whole box, for beside the form when there's room. The heap spills over its sides. */
export function Tub() {
  const [top, bottom, left, right, foot] = [212, 716, 62, 478, 54];
  const at = (n: number, y: "top" | "bottom") => (y === "top" ? left + ((right - left) * n) / 9 : left + foot + ((right - left - foot * 2) * n) / 9);
  let lip = `M${left - 14} ${top - 6}H${right + 14}L${right + 8} ${top + 34}`;
  const step = (right - left + 16) / 11;
  for (let i = 0; i < 11; i++) lip += `L${right + 8 - (i + 0.5) * step} ${top + 62}L${right + 8 - (i + 1) * step} ${top + 34}`;
  return (
    <svg className="whole" viewBox="0 0 540 724" aria-hidden="true">
      <g transform="translate(66 -6) scale(1.045)">{TOP.map(([x, y, size, turn, v], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size}) translate(-19 -17)`}><Piece v={v} /></g>)}</g>
      <path d={`M${left} ${top}H${right}L${right - foot} ${bottom - 12}Q${right - foot - 2} ${bottom} ${right - foot - 14} ${bottom}H${left + foot + 14}Q${left + foot + 2} ${bottom} ${left + foot} ${bottom - 12}Z`} fill="#FFF7E0" stroke={INK} strokeWidth="10" strokeLinejoin="round" />
      {[0, 2, 4, 6, 8].map((n) => <path key={n} d={`M${at(n, "top")} ${top}H${at(n + 1, "top")}L${at(n + 1, "bottom")} ${bottom - 5}H${at(n, "bottom")}Z`} fill="#C8203A" />)}
      <path d={`M${left} ${top}L${left + foot} ${bottom - 12}Q${left + foot + 2} ${bottom} ${left + foot + 14} ${bottom}H${right - foot - 14}Q${right - foot - 2} ${bottom} ${right - foot} ${bottom - 12}L${right} ${top}`} fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d={`${lip}Z`} fill="#C8203A" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

/** A starburst, for something new. */
export function Sticker({ children }: { children: string }) {
  const points = Array.from({ length: 28 }, (_, i) => {
    const [a, r] = [(Math.PI * 2 * i) / 28, i % 2 ? 47 : 40];
    return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  });
  return (
    <span className="sticker">
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d={`M${points.join("L")}Z`} fill="#FF5F87" stroke={INK} strokeWidth="3" strokeLinejoin="round" /></svg>
      <b>{children}</b>
    </span>
  );
}
