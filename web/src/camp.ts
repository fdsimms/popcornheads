import { FROM, TO, across, again, frondD } from "./backdrop.ts";
import { SUN, beach, stars } from "./beach.ts";
import { APARTMENT, PANELS, PARQUET, apartmentBack, apartmentFloor } from "./apartment.ts";
import { FURNITURE } from "./furniture.ts";
import { CANOE, riderAt, turnCanoe } from "./canoe.ts";
import { CREAM, DARK, GOLD, HAIR, THIN, bit, mix, num, oval, pen, solid, strap, turn } from "./draw.ts";
import { BARK, FERN, FLARE, KHAKI, LEAF, LIME, PEEKING, crabArt, flame, leaf, part, split } from "./outlast.ts";
import { CLEARING, VIEW } from "./exileArt.ts";
import { heaven, named, tint, tinted } from "./tint.ts";
import { gust, leans } from "./wind.ts";
import { VENICE, VENICE_SKY, WADED, VENICE_WATER, veniceBack, veniceFloor } from "./venice.ts";
import { FLOOR, ROOM, WALL, roomBack, roomFloor } from "./room.ts";
import type { Light } from "../../shared/daylight.ts";
import { type BackgroundId, type ThingId, TREE_CRABS } from "../../shared/scenery.ts";
import { HIDES, type Pose, REST, posesOf, pourAt, rockAt, spinAt } from "../../shared/stir.ts";
import type { Toss } from "../../shared/toss.ts";
import { DOUSES } from "../../shared/wet.ts";

// The scenery from Outlast (shared/scenery.ts; what's there while nothing is on is room.ts), each thing with its foot at 0, 0, and what puts them in motion. A `part` moves when the thing is
// tapped (shared/stir.ts says how), around its own 0, 0. The crab tree and the canoe are drawn from what the group said about them, not from a picture.

const TRUNK = "#8B6240", PALM = "#A9825A", PLANK = "#8A5733";

/** Its branches, the leaves behind the trunk, then the trunk standing on its roots. */
const crabTree = part(
  "sway",
  strap("M-4 -150Q-40 -176 -112 -232", 17, TRUNK) + strap("M4 -160Q50 -188 124 -240", 17, TRUNK) + strap("M-62 -196Q-70 -226 -62 -256M76 -208Q72 -240 86 -262", 9, TRUNK, THIN) +
    [[-128, -232, -62, 40], [-112, -262, -30, 42], [-72, -276, -6, 40], [138, -244, 60, 40], [118, -274, 30, 42], [84, -286, 6, 40], [-34, -262, -14, 34], [44, -268, 16, 34]].map(([x, y, a, r], i) => gust(split(x, y, a, r, i % 2 ? LEAF : FERN), x, y, 23)).join("") +
    [[-146, -214, -100, 40], [152, -226, 100, 40], [-96, -238, -150, 34], [104, -248, 150, 34], [-6, -258, -22, 40], [16, -262, 24, 40]].map(([x, y, a, l], i) => gust(leaf(x, y, a, l, 12, i % 2 ? LIME : LEAF), x, y, Math.abs(a) > 90 ? -38 : 38)).join("") +
    strap("M-10 -60Q-34 -50 -46 -4M10 -60Q36 -48 50 -4M-6 -50Q-18 -30 -20 2M8 -48Q18 -28 22 2M-14 -74Q-58 -56 -76 -8M14 -74Q60 -58 80 -8", 9, TRUNK, THIN) +
    solid("M-20 -44Q-14 -110 -18 -160Q-20 -200 -8 -244Q4 -252 14 -244Q12 -196 20 -160Q18 -110 22 -44Q0 -34 -20 -44Z", TRUNK) +
    pen("M-8 -70Q-4 -100 -8 -130M8 -110Q11 -140 6 -176M-6 -168Q-8 -190 0 -216M2 -58V-76", 2, mix(TRUNK, DARK, 0.35)) + pen("M-13 -150Q-13 -186 -4 -230", 2.4, mix(TRUNK, "#ffffff", 0.22)),
);
/** Each crab on it is by itself, so it can be gone while it's off (shared/toss.ts). Each wiggles now and then, at its own moment, as the ones on a popcornhead do (styles.css). */
const crabs = TREE_CRABS.map(([kind, pose, x, y, a, k, lead], i) => turn(`translate(${x} ${y}) rotate(${a})`, part("crawl", part(`jigs at${(i * 3) % 7}${i % 2 ? " other" : ""}`, crabArt({ kind, pose, lead, k }))))).join("");

const thatch = (y: number, a: number, l: number, from: number) => Array.from({ length: from / 8 + 1 }, (_, i) => gust(leaf(num(-from + i * 16), y, num(a + (i % 2 ? 7 : -7) + (i - from / 16) * 1.2), l, 11, [LEAF, FERN, LIME][i % 3]), num(-from + i * 16), y, a > 90 ? -36 : 36)).join("");
/** Its back, something to sleep on, two posts and a roof of leaves tied to them. */
const EAVES = thatch(-130, 180, 36, 112);
const leanTo = part(
  "falls",
  solid("M-112 -128H112L92 -6Q0 4 -92 -6Z", "#33472C") + pen("M-74 -124L-62 -6M-37 -124L-31 -2M0 -124V0M37 -124L31 -2M74 -124L62 -6", 4, "#5E5A36") + pen("M-104 -88H104M-98 -50H98", 2.4, "#4E5A34") +
    solid("M-80 0Q-84 -18 -58 -18Q0 -26 58 -18Q84 -18 80 0Q0 10 -80 0Z", KHAKI, THIN) + pen("M-56 -8Q-20 -14 6 -9M14 -12Q38 -14 58 -8", 1.8, mix(KHAKI, DARK, 0.35)) +
    strap("M-104 4L-100 -138M-100 -122L-114 -142M104 4L100 -138M100 -122L114 -142", 9, BARK, THIN) +
    thatch(-124, 0, 40, 104) + strap("M-126 -128H126", 9, BARK, THIN) + EAVES +
    pen("M-104 -134L-96 -122M-96 -134L-104 -122M104 -134L96 -122M96 -134L104 -122", 3, KHAKI),
);

/** The river it's on. It has no outline, because it isn't a thing. */
const WATER = bit(oval(0, 2, 206, 17), "#3E7F86") + pen("M-190 -4Q-160 -10 -140 -4M150 -4Q168 -10 190 -4M-60 12Q-30 7 0 12", 2.6, "#8CC4BE");

const campfire =
  solid(oval(0, 0, 47, 10), "#5B4130", THIN) + strap("M-30 2L24 -14M30 2L-24 -14M0 4L4 -14", 9, BARK, THIN) + `<g class="embers" opacity="0">${bit(oval(-9, -7, 5, 1.8) + oval(10, -8, 4.4, 1.7) + oval(1, -3.4, 3.6, 1.5), FLARE) + bit(oval(-8, -7.2, 2.2, 0.8) + oval(9.4, -8.2, 1.9, 0.8), GOLD)}</g>` +
  part("burns", part("flickers", leans(flame(-15, -14, 1.35), -15, -14, 46) + leans(flame(17, -14, 1.2), 17, -14, 46) + leans(flame(0, -12, 2.1), 0, -12, 40))) +
  [[-40, 2], [-24, 8], [-5, 11], [15, 10], [33, 6], [45, -1]].map(([x, y], i) => solid(oval(x, y, 10, 7.5), i % 2 ? "#A79C8F" : "#8C8279", HAIR)).join("");

const frond = (a: number, l: number, c: string) => gust(turn(`rotate(${a})`, solid(frondD(l), c, THIN)), 0, 0, 15);
const nut = solid(oval(0, 0, 12.5, 13.5), "#6E4630", THIN) + bit(oval(-4, -3, 1.8) + oval(3, -4, 1.8) + oval(0, 2, 1.8), DARK);
const palm =
  part(
    "sway",
    strap("M4 0Q22 -90 -8 -186", 15, PALM) + pen("M-2 -20L14 -22M4 -48L20 -48M7 -76L22 -74M4 -104L19 -100M0 -132L13 -127M-6 -158L6 -152", 2.2, mix(PALM, DARK, 0.4)) +
      turn("translate(-9 -190)", turn("scale(-1 1)", frond(24, 92, FERN) + frond(-10, 104, LEAF)) + frond(26, 92, FERN) + frond(-8, 104, LEAF) + frond(-52, 88, LIME) + turn("scale(-1 1)", frond(-48, 84, LEAF))),
  ) + turn("translate(-22 -178)", nut) + turn("translate(6 -177)", nut) + turn("translate(-8 -170)", part("drops", nut));

const ferns =
  // Its frog is down behind them until they're tapped. The small ones in the middle hide the end of it, and it holds on to the two beside them.
  `<g class="peeks" opacity="0" transform="translate(0 ${HIDES})">${turn("translate(0 -56) scale(1.75)", PEEKING.frog)}</g>` +
  turn("scale(2)", part("rustles", [[-32, 2, -60, 48], [32, 2, 60, 48], [-24, 2, -38, 60], [24, 2, 38, 60], [-13, 3, -17, 52], [13, 3, 17, 52], [-9, 4, -9, 38], [9, 4, 9, 38], [0, 5, 0, 30]].map(([x, y, a, l], i) => gust(leaf(x, y, a, l, 14, [LIME, LEAF, FERN][i % 3]), x, y, 30)).join("") + split(-22, 6, -24, 20, LEAF) + split(23, 6, 22, 20, FERN))) +
  [1, -1].map((s) => turn(`translate(${s * 30} -70) scale(${s * 1.75} 1.75)`, `<g class="holds" opacity="0">${turn("rotate(25)", PEEKING.arm)}</g>`)).join("");

/** The board swings by the nail on its left (`moveCamp`). What it says is written on it by scenery.tsx. */
export const BOARD = solid("M-76 -98L74 -104L78 -52L-72 -46L-79 -60L-71 -72Z", PLANK) + pen("M-58 -88L40 -92M-40 -56L62 -60", 1.8, mix(PLANK, DARK, 0.35)) + bit(oval(-43, -91, 3) + oval(43, -95, 3), GOLD);
export const PAINT = CREAM;
const POSTS = strap("M-44 4L-42 -96M44 4L42 -96", 9, BARK, THIN);
/** How much bigger the sign is than it's drawn, so it can be read on a phone. */
export const SIGN = 1.3;
const NAIL = "-43 -91";

/** `back` goes behind the boxes when the thing is in front of them. `front` is what's in front of whoever is in it (hut.tsx). `view` is what to show of it by itself. `whole` is all of it, when scenery.tsx draws some of it itself, and `casts`
 * is what its shadow is of (firelight.tsx), when that isn't all of it. */
export const CAMP: Record<ThingId, { svg: string; back?: string; front?: string; view: string; whole?: string; casts?: string }> = {
  "crab-tree": { svg: crabTree + crabs, view: "-190 -345 380 360", casts: crabTree },
  "lean-to": { svg: leanTo, front: part("falls", EAVES), view: "-145 -185 290 205" },
  canoe: { svg: part("spins", CANOE.front), back: part("spins", CANOE.back), view: "-185 -85 370 105" },
  campfire: { svg: campfire, view: "-62 -78 124 104" },
  palm: { svg: palm, view: "-125 -285 235 300" },
  ferns: { svg: ferns, view: "-158 -138 316 164" },
  "camp-sign": { svg: POSTS, view: "-122 -152 244 168", whole: turn(`scale(${SIGN})`, POSTS + part("hangs", BOARD)) },
  ...ROOM,
  ...APARTMENT,
  ...FURNITURE,
  ...VENICE,
};

/** One of them as it is in some light. Nothing indoors changes, where there's a lamp, and a fire doesn't either. */
export function thingIn(id: ThingId, light: Light): { svg: string; back?: string; front?: string } {
  const { svg, back, front } = CAMP[id];
  if (id in VENICE) return { svg: svg.replaceAll(WADED, VENICE_WATER[light]) };
  return id in ROOM || id in APARTMENT || id in FURNITURE || id === "campfire" ? { svg, back } : { svg: tinted(id, svg, light), back: back && tinted(`${id} back`, back, light), front: front && tinted(`${id} front`, front, light) };
}

// What's behind everything.
/** The jungle's colors in one light. `light` is what's past the clearing. */
interface Colors { sky: string; trees: string; light: string; trunks: string; bush: string; bush2: string; ground: string; vine: string; near: readonly [string, string, string] }
const JUNGLE: Record<Light, Colors> = {
  day: { sky: "#6E9A5B", trees: "#86AF69", light: "#D9E5A6", trunks: "#5C7F4E", bush: "#5A8649", bush2: "#74A057", ground: "#A07B50", vine: "#4C763A", near: [FERN, LEAF, LIME] },
  sunset: { sky: "#7C5A55", trees: "#A9715A", light: "#FBC07F", trunks: "#5D4550", bush: "#564A50", bush2: "#6E5A56", ground: "#98684F", vine: "#463B44", near: ["#3D4A40", "#526148", "#6E7650"] },
  night: { sky: "#1C3244", trees: "#234256", light: "#3D5F8C", trunks: "#182B3C", bush: "#1B3B42", bush2: "#244C50", ground: "#54505E", vine: "#14293A", near: ["#1F3F3C", "#2A5145", "#3A654C"] },
};
/** A row of round shapes from one side to the other, over or under a line. */
const bumps = (from: number, y: number, sizes: number[], up: 1 | -1) => {
  let d = `M${from} 80V${y}`, x = from;
  for (let i = 0; x < TO; i++) { const w = sizes[i % sizes.length]; d += `q${w / 2} ${num(-w * 0.62 * up)} ${w} 0`; x += w; }
  return up === 1 ? `${d}V80Z` : `${d.replace(" 80V", " -2400V")}V-2400Z`;
};
/** The sun going down past the clearing, or the moon. By day there's only its light. */
const PAST: Record<Light, string> = {
  day: "",
  sunset: heaven(bit(oval(384, -338, 96), "#FDD59B") + bit(oval(384, -338, 44), "#FFF0B8"), "sets"),
  night: stars(224, 566, -286, 110) + heaven(bit(oval(404, -384, 66), "#55789F") + bit(oval(404, -384, 27), "#FBF3D2") + bit(oval(395, -390, 5) + oval(412, -375, 6.5) + oval(414, -394, 3.4), "#E1DECB"), "rises"),
};
/** Where the moon is, and how big, for when it's darker around it (firelight.tsx). */
export const MOONS: Partial<Record<BackgroundId, readonly [x: number, y: number, r: number]>> = { jungle: [404, -384, 27], beach: SUN.night };
/** `view` is what's out past the clearing. */
const jungle = ({ sky, trees, light: open, trunks, bush, bush2, ground, vine }: Colors, light: Light, view: string) =>
  bit(`M${FROM} 80V-2400H${TO}V80Z`, sky) + bit(bumps(FROM, -330, [86, 124, 98, 140, 110], -1), trees) +
  bit(CLEARING, open) + (PAST[light] && `<clipPath id="past"><path d="${CLEARING}"/></clipPath><g clip-path="url(#past)">${PAST[light]}</g>`) + bit("M300 -170L346 -456H398L372 -170ZM430 -170L452 -470H492L510 -170Z", "#ffffff", light === "day" ? 0.2 : 0.07) + view +
  [-640, -470, -352, -180, 58, 176, 604, 706, 900, 1040, 1206, 1340].map((x, i) => { const w = [26, 18, 20, 28][i % 4] / 2; return bit(`M${x - w} -150Q${x - w + 4} -500 ${x - w - 6} -1200V-2400H${x + w + 6}V-1200Q${x + w - 4} -500 ${x + w} -150Z`, trunks); }).join("") +
  across(620, (x) => turn(`translate(${x + 130} 0)`, ["M118 -2400V-420Q120 -380 128 -372", "M150 -2400V-1200Q146 -500 236 -470Q330 -440 352 -1200V-2400", "M520 -2400V-1200Q548 -500 640 -494Q690 -490 684 -1200V-2400"].map((d) => gust(pen(d, 4, vine), 300, -2400, -0.5)).join("") + gust(pen("M664 -492V-380", 4, vine), 664, -492, -24))) +
  leans(bit(bumps(FROM, -182, [92, 70, 108, 80, 96], 1), bush), 380, -170, 22) + leans(bit(bumps(FROM - 40, -166, [66, 94, 76, 104], 1), bush2), 380, -160, 18);
/** The ground, whose far end is `up` further back than in a wide picture. */
const groundOf = ({ ground }: Colors) => (up: number) =>
  solid(`M${FROM} 80V${-178 - up}${across(360, () => "q90 -14 180 -2t180 2")}V80Z`, ground) +
  again(up, (dx, y) => across(340, (x) => turn(`translate(${x + dx} ${y})`, pen("M60 -150q18 -5 34 0M214 -160q16 -5 30 0M300 -138q18 -5 34 0M150 -112q18 -5 34 0M270 -96q16 -5 30 0M40 -78q16 -5 30 0", 2.8, mix(ground, DARK, 0.35)))));
/** What hangs down over an upright screen, from the middle of its top edge. */
const canopyOf = ({ near: [a, b, c] }: Colors) =>
  [1, -1]
    .map((s) =>
      turn(`scale(${s} 1)`,
        gust(split(268, -34, 214, 104, a), 268, -34, -14) + gust(split(196, -52, 190, 96, b), 196, -52, 16) + gust(leaf(120, -30, 170, 92, 26, a), 120, -30, -20) +
        gust(leaf(84, -34, 196, 74, 22, c), 84, -34, 22) + gust(split(262, 70, 250, 74, c), 262, 70, -16) + gust(leaf(40, -40, 186, 70, 22, b), 40, -40, 20)))
    .join("");
/** The leaves closest to whoever is looking, at the left edge of the picture. The right edge has them the other way around. */
const nearOf = ({ near: [a, b, c] }: Colors) => gust(split(-6, -430, 118, 84, a), -6, -430, -20) + gust(split(70, -480, 168, 74, b), 70, -480, -22) + gust(leaf(-14, -178, 34, 92, 24, b), -14, -178, 24) + gust(leaf(-10, -168, 62, 84, 22, c), -10, -168, 28);
/**
 * What's behind everything, the ground or floor, what's at the edges of the picture, on the left, the color of the ground, which goes on below it in full screen, and the
 * water the canoe is in there. `high` hangs down over an upright screen, and `sky` is the color at the top of it. `sea` is the same as `far` with the way out to the island in it, which is only for Now (exileArt.ts), and `over` is the trees that whoever
 * flies there goes behind, drawn once more, where nothing cuts them off instead (`WAYS_OUT`, shared/exile.ts).
 */
export interface Behind { far: string; floor: (up: number) => string; near: string; high: string; sky: string; ground: string; water: string; sea?: string; over?: string }
const BEHIND: Record<BackgroundId, (light: Light) => Behind> = {
  jungle: (light) => {
    const of = JUNGLE[light];
    return { far: jungle(of, light, ""), sea: jungle(of, light, tint(VIEW, light)), floor: groundOf(of), near: nearOf(of), high: canopyOf(of), sky: of.trees, ground: of.ground, water: tint(WATER, light) };
  },
  beach,
  apartment: (light) => ({ far: apartmentBack(light), floor: apartmentFloor, near: "", high: "", sky: PANELS, ground: PARQUET, water: "" }),
  venice: (light) => ({ far: veniceBack(light), floor: veniceFloor(light), near: "", high: "", sky: VENICE_SKY[light], ground: VENICE_WATER[light], water: "" }),
  "living-room": (light) => ({ far: roomBack(light), floor: roomFloor, near: "", high: "", sky: WALL, ground: FLOOR, water: "" }),
};
/** A screen asks for the same one each time it's drawn again. */
const lastOf = (floor: (up: number) => string) => { let was: number | null = null, last = ""; return (up: number) => (up === was ? last : (last = floor((was = up)))); };
const drawn = new Map<string, Behind>();
/** One of them in some light, drawn the first time it's asked for. */
export function behindIn(id: BackgroundId, light: Light): Behind {
  const key = `${id} ${light}`, was = drawn.get(key);
  if (was) return was;
  const { far, sea, floor, ...rest } = BEHIND[id](light), now = { ...rest, floor: lastOf(floor), far: named(far, light), sea: sea && named(sea, light) };
  drawn.set(key, now);
  return now;
}

// A downpour, over everything: the sky going dark, two sheets of rain, and splashes on the ground. Each sheet is drawn over and over, one above the other, so
// it can go on falling for as long as it likes. It reaches well past the picture's sides and top, for a wide window or a tall one.
/** How far a sheet falls before it looks the same again. */
const SHEET = 480;
/** How many of them are drawn one above the other, enough to reach the top of a phone that's showing the scenery over the whole screen. */
const STACK = 5;
/** A number from 0 to 1 that looks picked at random, and is the same on every phone. */
const scatter = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const drops = (n: number, long: number, wide: number, c: string, from: number) =>
  pen(Array.from({ length: n * STACK }, (_, i) => {
    // Across in even steps and nudged, so there are no gaps and no stripes.
    const k = i % n, x = -300 + ((k + scatter(k + from)) / n) * 1400, y = (scatter(k * 3 + from + 7) + Math.floor(i / n) - (STACK - 1)) * SHEET;
    return `M${num(x)} ${num(y)}l${num(-long * 0.16)} ${long}`;
  }).join(""), wide, c);
/** They're all over the ground, however far back that goes. */
const splashes = (from: number, up: number) =>
  pen(Array.from({ length: 16 + Math.round(up / 14) }, (_, i) => { const x = ((i * 211 + from) % 860) - 40, y = -8 - ((i * 47 + from) % (150 + up)); return `M${x - 9} ${y - 7}l5 6M${x} ${y - 11}v8M${x + 9} ${y - 7}l-5 6`; }).join(""), 2.6, "#DCEFF5");
export const rain = (up: number) =>
  `<path class="dark" fill="#1F3550" d="M-900 -2400H1700V240H-900Z"/><g class="far">${drops(165, 26, 2, "#B9D9E8", 31)}</g><g class="near">${drops(100, 44, 3.4, "#E3F4FA", 577)}</g>` +
  `<g class="splash0">${splashes(17, up)}</g><g class="splash1">${splashes(433, up)}</g>`;
/** Puts the rain where it is `s` seconds in. */
function pour(el: HTMLElement, s: number | null, { near, t }: Toss["wind"]) {
  const rain = el.querySelector<SVGElement>(".downpour");
  if (!rain) return;
  const hard = pourAt(s), at = s ?? 0;
  rain.style.display = hard ? "block" : "none";
  if (!hard) return;
  const set = (name: string, attr: string, value: string) => rain.querySelector(`.${name}`)!.setAttribute(attr, value);
  set("dark", "opacity", (hard * 0.34).toFixed(3));
  for (const [name, speed] of [["far", 620], ["near", 940]] as const) {
    set(name, "transform", `translate(0 ${num((at * speed) % SHEET)})${near ? ` skewX(${num(near * (14 + Math.sin(t * 7) * 6))})` : ""}`);
    set(name, "opacity", (hard * 0.85).toFixed(3));
  }
  for (const i of [0, 1]) set(`splash${i}`, "opacity", Math.floor(at * 9) % 2 === i ? hard.toFixed(3) : "0");
}

const written = ({ x, y, turn, wide, tall, lean }: Pose, around = "") =>
  [(x || y) && `translate(${num(x)} ${num(y)})`, turn && `rotate(${num(turn)}${around && ` ${around}`})`, lean && `skewX(${num(lean)})`, (wide !== 1 || tall !== 1) && `scale(${wide.toFixed(3)} ${tall.toFixed(3)})`].filter(Boolean).join(" ");
/** Only when that changes something, because what's written again is drawn again, and at night by the fire that's all of the dark (firelight.tsx). */
export const put = (el: Element, attr: string, value: string) => void (el.getAttribute(attr) !== value && el.setAttribute(attr, value));
const pose = (parts: Iterable<Element>, to: Pose, around?: string) => {
  const at = written(to, around), shows = num(to.shows).toString();
  for (const it of parts) (put(it, "transform", at), put(it, "opacity", shows));
};
/** Puts one thing as it is `s` seconds after a tap, or as it always is. `blown` is what the wind makes of that. */
export function poseThing(thing: Element, id: ThingId, s: number | null, blown = (_: string, to: Pose) => to) {
  for (const [name, to] of posesOf(id, s)) pose(thing.querySelectorAll(`.${name}`), blown(name, to), name === "hangs" ? NAIL : "");
}
/** What's flying about on the page isn't on the sofa or on the bar cart meanwhile (shared/furniture.ts). */
const without = (away: ReadonlySet<string>, to: ReturnType<typeof blownBy>): ReturnType<typeof blownBy> => (away.size ? (name, at) => (away.has(name) ? { ...at, shows: 0 } : to ? to(name, at) : at) : to);
/** Under a helicopter (shared/wind.ts), a tree bends, the board swings on its nail, and a fire is flattened. */
const blownBy = ({ wind }: Toss, thing: Element) => {
  if (!wind.near) return undefined;
  const r = thing.getBoundingClientRect(), x = r.x + r.width / 2, push = wind.pushAt(x), w = wind.forceAt(x), by = Math.sin(wind.t * 6.1 + r.x) * w;
  return (name: string, to: Pose): Pose => {
    if (name === "sway") return { ...to, turn: to.turn + push * 2 + by * 2.4 };
    if (name === "hangs") return { ...to, turn: to.turn + push * 5 + Math.sin(wind.t * 9) * w * 9 };
    if (name === "burns") return { ...to, tall: to.tall * (1 - w * 0.34 + by * 0.16), wide: to.wide * (1 + w * 0.12) };
    if (name === "falls") return { ...to, lean: to.lean - push * 2.5 - by * 2 };
    return to;
  };
};
/** Puts everything where it is now. `el` is all of the scenery, front row included, where anyone in the canoe says how far they are from its middle. */
export function moveCamp(toss: Toss, el: HTMLElement, k: number) {
  pour(el, toss.stirredFor("rain"), toss.wind);
  el.classList.toggle("pouring", pourAt(toss.stirredFor("rain")) > DOUSES);
  let sails = { x: 0, y: 0, turn: 0 }, big = 1;
  const tips = rockAt(toss.stirredFor("canoe")) + toss.wind.near * (Math.sin(toss.wind.t * 5.3) * 2.6 + Math.sin(toss.wind.t * 8.9) * 1.1), tip = (tips * Math.PI) / 180;
  // With the fire out there are no shadows to move (firelight.tsx).
  for (const thing of el.querySelectorAll<SVGElement>(toss.burning ? "[data-thing]" : "[data-thing]:not(.nightfall *, .shadows *), .skylit [data-thing]")) {
    const id = thing.dataset.thing as ThingId, { burning } = toss;
    if (id !== "campfire" || burning === 1) poseThing(thing, id, toss.stirredFor(id), without(toss.furniture.away(id), blownBy(toss, thing)));
    else {
      pose(thing.querySelectorAll(".burns"), { ...REST, wide: 0.35 + burning * 0.65, tall: burning, shows: burning ? 1 : 0 });
      pose(thing.querySelectorAll(".embers"), { ...REST, shows: toss.embers });
    }
    // Each is there twice, because everything has an outline.
    if (id === "crab-tree") thing.querySelectorAll(".crawl").forEach((it, i) => put(it, "opacity", toss.isOff(i % TREE_CRABS.length) ? "0" : "1"));
    if (id !== "canoe") continue;
    // How far it goes is for everyone in it, so it's the same however small the canoe is, or which way around.
    const size = +thing.dataset.size!, way = Math.sign(size);
    big = Math.abs(size);
    sails = spinAt(toss.roundFor(), thing.dataset.way === "left" ? -1 : 1);
    pose(thing.querySelectorAll(".spins"), { ...REST, x: sails.x / size, y: sails.y / big, turn: tips * way });
    turnCanoe(thing, sails.turn * way);
  }
  // Whoever is in it goes up and down as it rocks, goes around with it, and past each other. Everyone else is where they always are, also when it has just been moved away from them.
  for (const seat of el.querySelectorAll<HTMLElement>(".seats > span")) {
    const from = +(seat.dataset.from ?? NaN), going = !Number.isNaN(from) && (sails.turn > 0 || tips !== 0), at = riderAt(from, sails.turn, big);
    seat.style.transform = going ? `translate(${num((sails.x + at.x) * k)}px, ${num((sails.y + at.y + (from + at.x) * Math.sin(tip)) * k)}px)` : "";
    seat.style.zIndex = going && at.near ? "1" : "";
  }
}
