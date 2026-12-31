import { type CSSProperties, memo } from "react";
import { flushSync } from "react-dom";
import { useAppIfIn } from "./app.tsx";
import { A, go } from "./route.tsx";
import { drawingOf } from "./stickers.ts";
import { ICONS, Icon } from "./ui.tsx";
import { type Stuck, pictureOf } from "../../shared/stickers.ts";
import type { Title } from "../../shared/types.ts";

// The stickers on a show's picture wherever the group sees it (`Poster`, ui.tsx), and the way to the screen where they're put there (screens/Decorate.tsx).

/** How many across the picture is, in the units its stickers are drawn in. */
const ACROSS = 1600;
const One = memo(function One({ s, down, lands }: { s: Stuck; down: number; lands: boolean }) {
  const d = drawingOf(s.sticker, s.color);
  if (!d) return null;
  const [x, y, w, h] = d.box, k = (s.wide * ACROSS) / w;
  return (
    <g transform={`translate(${s.x * ACROSS} ${s.y * down}) rotate(${s.turn}) scale(${s.flip ? -k : k} ${k}) translate(${-x - w / 2} ${-y - h / 2})`}>
      <g className={lands ? "deco-lands" : undefined} dangerouslySetInnerHTML={{ __html: d.svg }} />
    </g>
  );
});
/** All of them, for something in the picture's own shape. `fresh` is one that's just been put there. */
export function AllStickers({ list, shape, fresh = null }: { list: readonly Stuck[]; shape: number; fresh?: string | null }) {
  const down = ACROSS / shape;
  return <svg className="deco-all" viewBox={`0 0 ${ACROSS} ${down}`} aria-hidden="true">{list.map((s) => <One key={s.id} s={s} down={down} lands={s.id === fresh} />)}</svg>;
}
/** What's on a picture that's cut to fit a `Poster`, over the same parts of it. `at` is how far down it's cut from, when
 * the page's own styles don't say. `swaps` is for one with the tall picture there instead of the wide one when there's room, which has none. */
export function Decorated({ picture, shape, at, swaps }: { picture: string; shape: number | null; at: string | undefined; swaps: boolean }) {
  const list = useAppIfIn()?.s.stickers[picture];
  if (!list?.length || !shape) return null;
  return <div className={`deco-on${swaps ? " deco-swaps" : ""}`} style={{ "--shape": shape, "--at": at } as CSSProperties}><AllStickers list={list} shape={shape} /></div>;
}

/** Where on its page the picture was, so Done goes back to it. */
let left: { to: string; at: number } | null = null;
/** The pencil on a picture that can have stickers. `back` is the page it's on, and `swaps` is the same as for `Decorated`. */
export function Decorates({ t, back = "/", swaps = false }: { t: Title; back?: string; swaps?: boolean }) {
  if (!pictureOf(t)) return null;
  return (
    <A href={`/decorate/${t.id}${back === "/" ? "" : `?${new URLSearchParams({ back })}`}`} className={`arrange scene-menu deco-open${swaps ? " deco-swaps" : ""}`} aria-label="Put stickers on the picture" onClick={() => (left = { to: back, at: scrollY })}>
      <Icon d={ICONS.pencil} size={18} />
    </A>
  );
}
export function backToPicture(to: string) {
  // The page has to be there first, because this one is no longer than the window.
  flushSync(() => go(to));
  if (left?.to === to) scrollTo(0, left.at);
}
