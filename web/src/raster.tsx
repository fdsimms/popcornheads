import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

/** One of our drawings as pixels, for what can't take a drawing: an icon (homeScreen.tsx), and what's drawn again every frame (sea.tsx). It has to be an `<svg>` with everything it needs in it. */
export async function drawn(svg: ReactElement, width: number, height: number): Promise<HTMLCanvasElement> {
  // React can't draw something else in the middle of drawing, which is where an effect calls this from.
  await Promise.resolve();
  const page = document.createElement("div"), root = createRoot(page);
  flushSync(() => root.render(svg));
  // styles.css hides some parts until they're needed, such as a claw that's pinching, and a picture doesn't know that. So it's looked up here, out of sight.
  page.className = "off-page";
  document.body.append(page);
  const hidden = [...page.querySelectorAll("[class]")].filter((el) => { const is = getComputedStyle(el); return is.display === "none" || is.visibility === "hidden" || is.opacity === "0"; });
  for (const el of hidden) el.remove();
  const drawing = new XMLSerializer().serializeToString(page.firstChild!);
  page.remove();
  root.unmount();
  const img = new Image();
  await new Promise((done, no) => {
    img.onload = done;
    img.onerror = no;
    img.src = `data:image/svg+xml,${encodeURIComponent(drawing)}`;
  });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
  return canvas;
}
