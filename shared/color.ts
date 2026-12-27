// Color math for the pages that take their colors from a picture (look.ts, server/src/pictures.ts). It's all in OKLab, where an
// equal step looks equally different in any color, so one can be made lighter or darker and still look like itself.

/** Lightness 0 to 1, chroma from 0 (gray) to about 0.32, hue in degrees. */
export interface Lch {
  l: number;
  c: number;
  h: number;
}
/** The same color as a point, for distances and averages. */
export type Lab = [l: number, a: number, b: number];
type Rgb = [r: number, g: number, b: number];

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

const hexToRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export function rgbToLab([r, g, b]: Rgb): Lab {
  const [R, G, B] = [toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function labToLinear([L, a, b]: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const labToHex = (lab: Lab) =>
  `#${labToLinear(lab).map((v) => Math.round(fromLinear(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("")}`;
export const hexToLab = (hex: string) => rgbToLab(hexToRgb(hex));

export function hexToLch(hex: string): Lch {
  const [l, a, b] = hexToLab(hex);
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}
/** The nearest a screen can show, easing off how colorful it is rather than changing its hue. */
export function lchToHex({ l, c, h }: Lch): string {
  const L = Math.min(1, Math.max(0, l));
  const rad = (h * Math.PI) / 180;
  for (let chroma = c; ; chroma -= 0.004) {
    const lab: Lab = [L, Math.max(0, chroma) * Math.cos(rad), Math.max(0, chroma) * Math.sin(rad)];
    if (chroma <= 0 || labToLinear(lab).every((v) => v >= -0.0005 && v <= 1.0005)) return labToHex(lab);
  }
}

/** The same shades in another color: `to` takes the place of the first, and the rest are as much lighter, darker or duller than it as they were, but never brighter. */
export function shadesIn(to: string, [main, ...rest]: readonly string[]): string[] {
  const [was, is] = [hexToLch(main), hexToLch(to)];
  return [to, ...rest.map((hex) => { const { l, c } = hexToLch(hex); return lchToHex({ l: is.l + l - was.l, c: is.c * Math.min(1, c / was.c), h: is.h }); })];
}

/** How different two colors look: about 0.02 is just noticeable, 0.15 is plainly another color. */
export const distance = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Degrees between two hues, the short way round. */
export const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((v) => toLinear(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast, 1 to 21: 4.5 is the least for text, 3 for large text. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
