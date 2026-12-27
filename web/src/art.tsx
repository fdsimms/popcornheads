import { type CSSProperties, useLayoutEffect, useMemo, useRef } from "react";
import { outlineOf, scaleOf } from "./draw.ts";
import { useOutline } from "./outline.tsx";

/**
 * Something from draw.ts or parts.ts. What's inside is only written again when it changes, so anything moving in it keeps going. An `inner` one is
 * never near the edge of the whole drawing, so there's no outline to draw for it.
 */
export function Art({ svg, at, className, style, inner }: { svg: string; at?: string; className?: string; style?: CSSProperties; inner?: boolean }) {
  const outline = useOutline() / scaleOf(at);
  const html = useMemo(() => ({ __html: outline ? outlineOf(svg, outline) : svg }), [svg, outline]);
  return svg && !(inner && outline) ? <g className={className} style={style} transform={at} dangerouslySetInnerHTML={html} /> : null;
}

/** Something to hold or wear by itself, without a box, as big as fits. */
export function Alone({ svg, className }: { svg: string; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    // What only shows while it's being used would leave room for itself.
    for (const it of ref.current!.querySelectorAll('[opacity="0"]')) it.remove();
    // It doesn't count the line around it, which is half inside.
    const { x, y, width, height } = ref.current!.querySelector("g")!.getBBox();
    ref.current!.setAttribute("viewBox", `${x - 2} ${y - 2} ${width + 4} ${height + 4}`);
  }, [svg]);
  return <svg ref={ref} className={className} aria-hidden="true"><Art svg={svg} /></svg>;
}
