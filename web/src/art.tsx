import { type CSSProperties, useMemo } from "react";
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
