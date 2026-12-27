import type { ReactNode } from "react";
import { A } from "./route.tsx";
import { ICONS, Icon } from "./ui.tsx";

/** A way to something that has a card of its own, mostly what's waiting for you. `text` can be a few facts, each on a line of its own. */
export function Prompt({ href, left, head, text }: { href: string; left?: ReactNode; head: string; text?: string | string[] }) {
  return (
    <A href={href} className="prompt">
      {left}
      <span className="tight">
        <span className="b">{head}</span>
        {(Array.isArray(text) ? text : text ? [text] : []).map((line) => <span key={line}>{line}</span>)}
      </span>
      <Icon d={ICONS.next} size={20} />
    </A>
  );
}
export const Mark = ({ d }: { d: string }) => (
  <span className="mark">
    <Icon d={d} size={22} />
  </span>
);
