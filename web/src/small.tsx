import { type CSSProperties, memo, useEffect, useState } from "react";
import type { Dressed } from "./parts.ts";
import { Box, Fronts, wholeView } from "./popcorn.tsx";
import { drawn } from "./raster.tsx";
import { num } from "./draw.ts";
import { raisedBy } from "../../shared/outfit.ts";

// Somebody's popcornhead beside something they said. Every one is about 200 shapes, and a long chat has hundreds of them, so an iPhone stopped for a moment at each new
// message. Here each outfit is drawn once and kept as a picture, which costs next to nothing to show again.

/** As wide as the picture is in pixels, for one that's about 16 wide on the page: sharp on the best screens, with large text too. */
const WIDE = 192;
/** The pictures there are so far, and the ones on their way. What can't be made stays a drawing. */
const made = new Map<string, string | Promise<string | null>>();
const MOST = 60;

const keyOf = ({ box, outfit, gray, left, spent, asleep }: Dressed) => JSON.stringify([box, outfit, gray, left, spent, asleep]);
function make(key: string, of: Dressed): Promise<string | null> {
  const view = wholeView(of.outfit);
  const work = drawn(<svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${WIDE} ${WIDE}`} width={WIDE} height={WIDE}><Fronts /><Box of={of} size="100%" view={view} /></svg>, WIDE, WIDE)
    .then((canvas) => canvas.toDataURL("image/png"))
    .then((png) => (made.set(key, png), png), () => null);
  // Somebody trying on a lot of outfits while it's open would fill the phone.
  if (made.size >= MOST) made.delete(made.keys().next().value!);
  made.set(key, work);
  return work;
}

/** `size` is how wide it is, as for `Box`. Its hat and what it holds go past that, as they do there. */
export const Small = memo(function Small({ of, size }: { of: Dressed; size: string }) {
  const key = keyOf(of), has = made.get(key);
  const [, show] = useState("");
  useEffect(() => {
    if (typeof has === "string") return;
    let here = true;
    void (has ?? make(key, of)).then((png) => here && png && show(png));
    return () => { here = false; };
  }, [key]);
  if (typeof has !== "string") return <Box of={of} size={size} />;
  const [x, y, w, h] = wholeView(of.outfit).split(" ").map(Number), at = (v: number, all: number) => `${num((v / all) * 100)}%`;
  // A `Box` is 124 wide and 156 tall, and starts at -2, and at -8 or as much lower as its shoes are high.
  return <span className="box small" style={{ width: size } as CSSProperties} aria-hidden="true"><img src={has} alt="" style={{ left: at(x + 2, 124), top: at(y - raisedBy(of.outfit) + 8, 156), width: at(w, 124), height: at(h, 156) }} /></span>;
});
