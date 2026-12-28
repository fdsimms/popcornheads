import { FROM, TO, across } from "./backdrop.ts";
import { CREAM, CYAN, DARK, GOLD, HAIR, RED, ROSE, THIN, bit, heartD, mix, oval, pen, ring, solid, starD, strap, tile, turn } from "./draw.ts";
import { BARK, FERN, LEAF, LIME, part, split } from "./outlast.ts";
import { heaven } from "./tint.ts";
import type { Light } from "../../shared/daylight.ts";
import type { HOME, PlaceId, ThingId } from "../../shared/scenery.ts";

// The living room everyone is in while nothing is on (shared/scenery.ts), drawn as the camp is (camp.ts): each thing with its foot at 0, 0, and a
// `part` that moves when it's tapped (shared/stir.ts says how), around its own 0, 0.

const RUST = "#D8703C", SEAT = "#E88A50", WOOD = "#9A6238", CAT = "#4B4358", EARS = "#E79AA5";
/** One that can't be seen until it's tapped. */
const hidden = (name: string, svg: string) => `<g class="${name}" opacity="0">${svg}</g>`;

/** Asleep on the back of the couch, with its tail down over it. */
const cat = turn(
  "translate(74 -170)",
  part(
    "jumps",
    turn("translate(46 -14)", part("swishes", strap("M0 0Q26 0 24 26Q23 42 34 46", 10, CAT, THIN))) +
      solid("M-50 4Q-58 -14 -40 -28Q-8 -46 30 -36Q58 -28 56 -6Q55 6 44 6H-44Z", CAT, THIN) + pen("M6 -38Q12 -30 10 -22M22 -37Q28 -29 26 -21M37 -32Q42 -25 40 -18", 3, mix(CAT, DARK, 0.45)) +
      solid("M-70 -34L-68 -58L-52 -47Q-42 -50 -32 -47L-16 -58L-14 -34Q-12 -8 -42 -6Q-72 -8 -70 -34Z", CAT, THIN) + bit("M-64 -44L-63 -51L-56 -46ZM-20 -44L-21 -51L-28 -46Z", EARS) +
      part("sleeps", pen("M-61 -29Q-55 -24 -49 -29M-35 -29Q-29 -24 -23 -29", 2.6, CREAM)) +
      turn("translate(-42 -30)", hidden("stares", bit(oval(-13, 0, 8.5, 9) + oval(13, 0, 8.5, 9), GOLD) + bit(oval(-13, 0, 2.8, 7) + oval(13, 0, 2.8, 7)))) +
      bit("M-46 -21H-38L-42 -16Z", EARS) + pen("M-42 -16Q-46 -11 -50 -14M-42 -16Q-38 -11 -34 -14", 1.8, CREAM),
  ),
);
const cushion = (x: number) => solid(tile(x, -34, 146, 36, 13), SEAT) + pen(`M${x + 16} -25H${x + 60}`, 2.2, mix(SEAT, "#ffffff", 0.35));
const couch =
  strap("M-160 -18L-166 0M160 -18L166 0M-60 -18V-2M60 -18V-2", 10, WOOD, THIN) +
  solid("M-172 -40V-142Q-172 -174 -140 -174H140Q172 -174 172 -142V-40Z", RUST) +
  solid(tile(-150, -160, 148, 92, 20), SEAT) + solid(tile(2, -160, 148, 92, 20), SEAT) + bit(oval(-76, -116, 4) + oval(76, -116, 4), mix(SEAT, DARK, 0.4)) +
  solid(tile(-176, -58, 352, 44, 12), RUST) + turn("translate(0 -54)", part("bounces", cushion(-148) + cushion(2))) +
  [1, -1].map((s) => turn(`scale(${s} 1)`, solid("M146 -14V-96Q146 -122 174 -122Q202 -122 202 -96V-26Q202 -14 190 -14Z", RUST) + pen("M160 -92Q160 -108 174 -108", 2.4, mix(RUST, "#ffffff", 0.35)))).join("") +
  turn("translate(-112 -88)", part("tosses", turn("rotate(-12)", solid(tile(-31, -31, 62, 60, 13), GOLD, THIN) + bit(heartD(0, 0, 14), RED)))) +
  cat;

/** Color bars, and the channel after that: somebody's box, waving. */
const BARS = [CREAM, GOLD, CYAN, "#1FB5A6", "#F0559A", RED, "#5B7DFF"].map((c, i) => bit(`M${-56 + i * 16} -37H${-56 + (i + 1) * 16}V37H${-56 + i * 16}Z`, c)).join("");
const PICTURE =
  bit("M-56 -37H56V37H-56Z", CYAN) + bit("M-56 18Q-20 6 10 16T56 14V37H-56Z", LEAF) + bit(oval(38, -24, 9), GOLD) +
  turn("translate(0 34)", part("waves", solid(oval(-13, -38, 9) + oval(13, -38, 9) + oval(0, -44, 11), "#FFF3CF", HAIR) + solid("M-22 -36H22L17 0H-17Z", CREAM, HAIR) + bit("M-22 -36H-12L-10 0H-17ZM-4 -36H4L3 0H-3ZM12 -36H22L17 0H10Z", RED) + bit(oval(-7, -20, 2.6) + oval(7, -20, 2.6)) + pen("M-5 -12Q0 -7 5 -12", 2)));
/** What goes around the screen is on top of the picture, whose corners are square. */
const GLASS = tile(-54, -35, 108, 70, 14), EDGE = tile(-61, -42, 122, 84, 17);
const tv =
  strap("M-66 -14L-74 0M66 -14L74 0", 9, WOOD, THIN) + solid(tile(-88, -66, 176, 54, 8), WOOD) + pen("M0 -60V-18", 2.4, mix(WOOD, DARK, 0.45)) + bit(oval(-10, -39, 3.6) + oval(10, -39, 3.6), GOLD) +
  strap("M-4 -170L-34 -218M4 -170L38 -212", 3.4, "#A9A3B0", HAIR) + bit(oval(-34, -218, 5) + oval(38, -212, 5), "#A9A3B0") + solid("M-20 -166Q0 -186 20 -166Z", "#6B6478", THIN) +
  solid(tile(-84, -168, 168, 102, 17), "#E9D9B4") +
  turn("translate(-18 -117)", bit(EDGE, "#343B4E") + pen("M-42 -14Q-42 -26 -30 -26M-18 -26H-14", 3.4, "#66708A") + hidden("tunes", PICTURE + part("flips", BARS)) + ring(EDGE + GLASS, "#6B6478")) +
  solid(oval(61, -138, 9), "#6B6478", HAIR) + solid(oval(61, -112, 9), "#6B6478", HAIR) + pen("M61 -143V-138M61 -112L65 -109", 2, CREAM) + pen("M53 -92H69M53 -85H69M53 -78H69", 2.2, "#A08C62");

/** Its light has no line around it and can be seen through, as the campfire's. */
const LIT = "#FFE9A3";
const lamp =
  part("shines", bit("M-40 -226L-104 0Q0 14 104 0L40 -226Z", LIT, 0.22) + bit(oval(0, -256, 96, 84), LIT, 0.26)) +
  solid(oval(0, -3, 36, 8), GOLD, THIN) + strap("M0 -6V-232", 6, GOLD, THIN) + turn("translate(17 -226)", part("pulls", pen("M0 -6V24", 2, "#A67C2E") + solid(oval(0, 27, 4.4), CREAM, HAIR))) +
  solid("M-30 -294H30L50 -226Q0 -214 -50 -226Z", "#B0605F") + part("shines", solid("M-30 -294H30L50 -226Q0 -214 -50 -226Z", "#FFD98A") + pen("M-14 -286L-23 -232M14 -286L23 -232", 2, "#E8B45A"));

const stem = (d: string) => strap(d, 5, "#5C8A45", HAIR);
const houseplant =
  turn("translate(0 -56)", part("rustles", stem("M-4 6Q-14 -50 -44 -78M4 6Q12 -60 40 -88M0 6Q-6 -70 -6 -112M-8 6Q-34 -20 -58 -30M8 6Q34 -14 58 -34") + split(-50, -72, -46, 42, FERN) + split(44, -82, 42, 44, LEAF) + split(-6, -102, -4, 46, LIME) + split(-54, -26, -84, 32, LEAF) + split(56, -30, 82, 32, FERN))) +
  solid("M-40 -56H40L31 0H-31Z", CREAM) + bit("M-37.5 -40L-30 -26L-20 -40L-10 -26L0 -40L10 -26L20 -40L30 -26L37.5 -40L36 -30L30 -18L20 -32L10 -18L0 -32L-10 -18L-20 -32L-30 -18L-36 -30Z", "#5BA8A0") + solid(tile(-46, -66, 92, 16, 6), CREAM) +
  // After the pot, so the leaf that lets go comes down in front of it.
  turn("translate(24 -70)", part("floats", split(0, 0, 24, 26, LIME)));

export const ROOM: Record<Extract<ThingId, "couch" | "tv" | "floor-lamp" | "houseplant">, { svg: string; view: string }> = {
  couch: { svg: couch, view: "-214 -240 428 252" },
  tv: { svg: tv, view: "-104 -230 208 240" },
  "floor-lamp": { svg: lamp, view: "-64 -304 128 318" },
  houseplant: { svg: houseplant, view: "-108 -224 216 236" },
};

export const FLOOR = "#B98252";
export const WALL = "#6FA9A4";
const STRIPE = "#7AB3AC", NIGHT = "#2F3B73", FRAME = "#F3E3BC", DRAPE = "#F2C063";
/** A picture on the wall, with its middle at 0, 0. */
const framed = (x: number, y: number, w: number, h: number, c: string, svg: string) => turn(`translate(${x} ${y})`, solid(tile(-w / 2, -h / 2, w, h, 4), FRAME, THIN) + bit(tile(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 2), c) + svg);
const POPCORN = solid("M-13 -8H13L10 20H-10Z", CREAM, HAIR) + bit(oval(-9, -11, 7) + oval(9, -11, 7) + oval(0, -15, 10), "#FFF3CF"), HEART = bit(heartD(0, 0, 13), CREAM), STAR = bit(starD(0, 0, 16), CREAM);
const MOON = bit(oval(0, 0, 16), "#FFF3CF") + bit(oval(-7, -5, 14), NIGHT), SPRIG = turn("translate(0 18)", split(0, 0, 0, 26, LEAF));
/** Lights on a string, and pictures all the way up. Only a phone that's showing the room over its whole screen sees that far up the wall. */
const HIGH =
  across(192, (x) => pen(`M${x} -560Q${x + 96} -500 ${x + 192} -560`, 3, BARK) + [32, 96, 160].map((at, i) => bit(oval(x + at, i === 1 ? -518 : -533, 9, 11), [GOLD, ROSE, CREAM][i])).join("")) +
  ([[150, -680, 96, 112, RED, POPCORN], [384, -700, 150, 104, NIGHT, MOON], [622, -676, 92, 92, GOLD, STAR], [262, -872, 104, 124, CYAN, SPRIG], [506, -864, 120, 96, ROSE, HEART], [128, -1050, 116, 92, GOLD, HEART], [388, -1062, 100, 116, CREAM, SPRIG], [636, -1044, 104, 104, CYAN, STAR],
    [264, -1244, 130, 98, ROSE, STAR], [512, -1252, 96, 118, RED, POPCORN], [140, -1430, 100, 118, NIGHT, MOON], [386, -1440, 124, 94, CYAN, HEART], [630, -1426, 96, 112, GOLD, POPCORN]] as const).map(([x, y, w, h, c, svg]) => framed(x, y, w, h, c, turn("scale(1.5)", svg))).join("");
const HILLS = (far: string, near: string) => bit("M276 -256V-300Q320 -326 372 -304Q430 -334 492 -302V-256Z", far) + bit("M276 -256V-280Q340 -300 400 -280Q450 -296 492 -278V-256Z", near);
/** What's outside the window. */
const OUTSIDE: Record<Light, string> = {
  day: heaven(bit(oval(446, -398, 34), "#D3EFEC") + bit(oval(446, -398, 21), "#FFF3C4"), "rises") + bit("M288 -352q-8 -16 10 -20q6 -16 24 -10q18 -8 24 10q14 2 10 20ZM420 -330q-6 -12 8 -15q6 -12 19 -7q14 -5 18 8q10 2 7 14Z", "#F4FBFB") + HILLS("#8DB878", "#74A057"),
  sunset: heaven(bit(oval(446, -334, 46), "#F9C98F") + bit(oval(446, -334, 24), "#FFF0B8"), "sets") + bit("M288 -382q-8 -12 10 -15q6 -12 24 -8q18 -6 24 8q14 2 10 15Z", "#F7BDA0") + HILLS("#A3708A", "#7A5C7C"),
  night: heaven(bit(oval(446, -398, 21), "#FFF3CF") + bit(oval(437, -404, 18), NIGHT), "rises") +
    bit(starD(312, -410, 6) + starD(356, -384, 4.5) + starD(330, -368, 4) + starD(402, -418, 5) + starD(412, -368, 4) + starD(474, -364, 5) + starD(304, -318, 5), "#FFF3CF"),
};
/** Everything on the wall comes back on a wide window, past where the things are, but for the window. Only what's outside it changes with the light. */
export const roomBack = (light: Light) =>
  bit(`M${FROM} -180V-2400H${TO}V-180Z`, WALL) + across(96, (x) => bit(`M${x} -180V-2400H${x + 48}V-180Z`, STRIPE)) + HIGH +
  solid(tile(262, -452, 244, 210, 6), FRAME) + bit(tile(276, -438, 216, 182, 3), { day: "#A9DDE8", sunset: "#F2A07B", night: NIGHT }[light]) + OUTSIDE[light] + solid("M379 -438H389V-256H379Z", FRAME, HAIR) + pen("M278 -346H490", 9, FRAME) +
  [1, -1].map((s) => turn(`translate(384 0) scale(${s} 1)`, solid("M92 -470H152Q150 -370 160 -236H112Q128 -350 92 -470Z", DRAPE, THIN) + pen("M116 -462Q138 -360 130 -244M136 -462Q144 -360 146 -244", 2.4, mix(DRAPE, DARK, 0.28)))).join("") +
  strap("M214 -470H554", 8, BARK, THIN) + solid(oval(212, -470, 9) + oval(556, -470, 9), BARK, THIN) +
  framed(56, -398, 68, 78, RED, POPCORN) + framed(148, -406, 62, 62, ROSE, HEART) +
  [-200, -520, 968, 1290].map((x, i) => framed(x, -400, 110, 84, [CYAN, GOLD, ROSE, CYAN][i], i % 2 ? STAR : HEART)).join("") +
  solid(`M${FROM} -204H${TO}V-184H${FROM}Z`, FRAME, THIN);
/** The floor, whose far end is `up` further back than in a wide picture, and the rug, which comes all the way from in front of the couch. */
export const roomFloor = (up: number) => {
  const lines = mix(FLOOR, DARK, 0.28), rows = [-186 - up, -158 - up];
  // The boards are wider the closer they are.
  for (let y = -158 - up, wide = 34; (y += wide) < 0; wide += 9) rows.push(y);
  return (
    solid(`M${FROM} 80V${-186 - up}H${TO}V80Z`, FLOOR) +
    pen(rows.slice(1).map((y) => `M${FROM} ${y}H${TO}`).join(""), 2.4, lines) + across(230, (x) => pen(rows.map((y, i) => `M${x + [40, 150, 80, 200, 20][i % 5]} ${y}V${rows[i + 1] ?? 80}`).join(""), 2.4, lines)) +
    solid(`M150 ${-126 - up}H618L704 6H64Z`, "#C8506A", THIN) + bit(`M166 ${-116 - up}H602L676 -2H92Z`, "#F2B5A6") + bit(`M182 ${-106 - up}H586L648 -12H120Z`, "#C8506A")
  );
};
