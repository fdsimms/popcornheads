import type { ReactNode } from "react";
import { Box } from "./popcorn.tsx";
import type { Mood } from "../../shared/boxes.ts";
import type { Person } from "../../shared/types.ts";

/** The end of a bubble, which curves down to the mouth of whoever's saying it. */
export const Tail = () => <svg className="tail" viewBox="0 0 16 20" aria-hidden="true"><path d="M16 0C16 10 10 17 0 20C7 21 13 19 16 16Z" /></svg>;

/** Somebody's popcornhead, saying something. Only to read: the bubbles in credits.tsx are buttons. */
export const Speech = ({ who, mood, size = "min(4rem, 17vw)", dim, children }: { who: Person; mood?: Mood; size?: string; dim?: boolean; children: ReactNode }) => (
  <div className={`idea${dim ? " dim" : ""}`}>
    <Box of={who} mood={mood} size={size} />
    <div className="bubble read">
      <Tail />
      {children}
    </div>
  </div>
);
