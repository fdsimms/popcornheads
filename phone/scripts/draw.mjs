import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import UPNG from "upng-js";
import { createServer } from "vite";

// Draws everyone's popcorn box for the card, and the app's icons, with the site's own code, so they're the same drawings. Run it again
// (npm run draw) after a change to how a box looks, and when there's a new hat, which needs icons of its own. On the card everyone is in a plain one
// of their color: what they wear isn't on it yet.

const root = fileURLToPath(new URL("../..", import.meta.url));
const phone = `${root}/phone`;
// As wide as a box ever is on the card, for a screen with three pixels to a point. iOS may not show a card with bigger pictures than it needs.
const WIDE = 62 * 3;
/** All of the tallest popcorn and its outline, which the site lets stick out of the picture. BoxPicture (targets/card/TonightsCard.swift) has the same shape. */
const VIEW = "-2 -18 124 168";
const png = (svg, width) => new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();

globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const vite = await createServer({ root, configFile: false, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
/** With 256 colors, which look the same and take half the space. There are hundreds of these. */
const small = (svg, width) => {
  const { pixels } = new Resvg(svg, { fitTo: { mode: "width", value: width } }).render();
  return new Uint8Array(UPNG.encode([new Uint8Array(pixels).buffer], width, width, 256));
};
const load = (path) => vite.ssrLoadModule(path);
const { Box, Shared } = await load("/web/src/popcorn.tsx");
const { ICONS, iconName } = await load("/web/src/appIcons.ts");
const { HomeIcon } = await load("/web/src/icon.tsx");
const { BOXES, GUEST_BOX } = await load("/shared/boxes.ts");
const { plainOutfit } = await load("/shared/outfit.ts");
// The site's own React, not the app's.
const site = createRequire(`${root}/package.json`);
const { renderToStaticMarkup } = site("react-dom/server");
const { createElement: h } = site("react");

// React warns about every box that its effects don't run here, where there's no page for them to run on.
console.error = () => {};
const emptied = (dir) => {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) rmSync(`${dir}/${name}`);
  return dir;
};
const dir = emptied(`${phone}/targets/card/boxes`);
const defs = /<defs>.*<\/defs>/s.exec(renderToStaticMarkup(h(Shared)))[0];
for (const box of [GUEST_BOX, ...BOXES.keys()]) {
  for (const mood of ["in", "wait", "out"]) {
    const svg = renderToStaticMarkup(h(Box, { of: { box, outfit: plainOutfit(box) }, mood, view: VIEW })).replace(/^<svg([^>]*)>/, (_, rest) => `<svg xmlns="http://www.w3.org/2000/svg"${rest.replace(/ style="[^"]*"/, "")}>${defs}`);
    writeFileSync(`${dir}/box${box === GUEST_BOX ? "-guest" : box}-${mood}@3x.png`, png(svg, WIDE));
  }
}
const icons = emptied(`${phone}/icons`);
const drawn = createHash("sha256");
for (const of of ICONS) {
  const svg = renderToStaticMarkup(h(HomeIcon, { of }));
  drawn.update(svg);
  // An icon is 60 points wide.
  for (const scale of [2, 3]) writeFileSync(`${icons}/${iconName(of)}@${scale}x.png`, small(svg, 60 * scale));
}
// So a test can say when the drawings have changed since (server/test/appIcons.test.ts).
writeFileSync(`${phone}/icons.sha256`, `${drawn.digest("hex")}\n`);
// The usual one, the same as on the site's Home Screen icons. The site's favicon.svg won't do: it has no background, and Expo would make it white.
writeFileSync(`${phone}/assets/icon.png`, png(readFileSync(`${phone}/assets/icon.svg`, "utf8"), 1024));
await vite.close();
