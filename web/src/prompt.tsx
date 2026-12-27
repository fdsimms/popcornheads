import type { ReactNode } from "react";
import { Box } from "./popcorn.tsx";
import { A } from "./route.tsx";
import { ICONS, Icon } from "./ui.tsx";
import type { Mood } from "../../shared/boxes.ts";
import type { Person } from "../../shared/types.ts";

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
/** The boxes of whoever a prompt is about. Past three there's no room, and the words say the rest. */
export const Who = ({ people, mood = "in" }: { people: Person[]; mood?: Mood }) => (
  <span className="who">{people.slice(0, 3).map((p) => <Box key={p.id} of={p} mood={mood} size={people.length > 1 ? "2rem" : "2.6rem"} />)}</span>
);
