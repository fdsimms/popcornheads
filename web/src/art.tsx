import { type CSSProperties, useMemo } from "react";

/** Something from draw.ts or parts.ts. What's inside is only written again when it changes, so anything moving in it keeps going. */
export function Art({ svg, at, className, style }: { svg: string; at?: string; className?: string; style?: CSSProperties }) {
  const html = useMemo(() => ({ __html: svg }), [svg]);
  return svg ? <g className={className} style={style} transform={at} dangerouslySetInnerHTML={html} /> : null;
}
