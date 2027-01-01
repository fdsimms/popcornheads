import { type ReactNode, useCallback, useRef } from "react";
import { useApp } from "./app.tsx";
import { buzz } from "./buzz.ts";
import { startTyping } from "./keyboard.ts";
import { Box, NOBODY } from "./popcorn.tsx";
import { Small } from "./small.tsx";
import type { About, Talk } from "./talk.ts";
import { ICONS, Icon } from "./ui.tsx";
import { HELD } from "../../shared/buzz.ts";
import { picName, picText } from "../../shared/pics.ts";
import type { Line } from "../../shared/talk.ts";

// Answering what somebody said, and changing or taking back what you said. Holding it opens what there is to do (`Picker`, reactions.tsx), and swiping
// it to the right starts a reply.
//
// What a reply is to is inside its bubble, on one line (the owner's choice, 27 December 2026, over an outline above it with a line between the two, as in
// iMessage).

/** What was said, in a few words. */
export const inWords = (l: Line) => (l.pic ? picText(l.pic) : l.words);

/** What a reply is to. `go` is for a tap on it. */
export function Quote({ line, go }: { line: Line; go?: () => void }) {
  const { name, person } = useApp();
  const inside = <><Small of={person(line.by) ?? NOBODY} size="1rem" /><span><b>{name(line.by)}</b> {inWords(line)}</span></>;
  return go ? <button type="button" className="quote" aria-label={`A reply to ${name(line.by)}: ${inWords(line)}`} onClick={go}>{inside}</button> : <span className="quote">{inside}</span>;
}

/** Over what you're typing, while it's a reply or an edit. */
export function Replying({ about: { how, line }, stop }: { about: About; stop: () => void }) {
  const { me, name, person } = useApp();
  const head = how === "edit" ? "Editing your message" : `Replying to ${line.by === me.id ? "yourself" : name(line.by)}`;
  return (
    <div className="replying">
      <Box of={person(line.by) ?? NOBODY} size="1.6rem" />
      <span role="status"><b>{head}</b><span>{inWords(line)}</span></span>
      <button type="button" aria-label={how === "edit" ? "Stop editing" : "Don't make it a reply"} onClick={stop}><Icon d={ICONS.no} size={20} /></button>
    </div>
  );
}

/** One thing to do with something that was said. */
export interface Do {
  label: string;
  icon: string;
  run: () => void;
  red?: boolean;
}
/** What there is to do with a line. `types` is whether there's somewhere to type here. */
export function useDoing(talk: Talk, types: boolean): (l: Line) => Do[] {
  const { me, say } = useApp();
  const start = (about: About) => (talk.setAbout(about), startTyping());
  const copy = (words: string) => navigator.clipboard.writeText(words).then(() => say("Copied."), () => say("Couldn't copy it. You can copy it from What everyone said."));
  return (line) => {
    const mine = line.by === me.id;
    return [
      ...(types ? [{ label: "Reply", icon: ICONS.reply, run: () => start({ how: "reply", line }) }] : []),
      ...(types && mine && line.words ? [{ label: "Edit", icon: ICONS.pencil, run: () => start({ how: "edit", line }) }] : []),
      ...(line.words ? [{ label: "Copy", icon: ICONS.copy, run: () => void copy(line.words) }] : []),
      ...(mine ? [{ label: "Delete", icon: ICONS.trash, run: () => talk.unsay(line.id), red: true }] : []),
    ];
  };
}
export const Doing = ({ all }: { all: Do[] }): ReactNode => all.length > 0 && (
  <div className="do" role="group" aria-label={`More for this message`}>
    {all.map((x) => <button key={x.label} type="button" className={x.red ? "red" : undefined} onClick={x.run}>{x.label}<Icon d={x.icon} size={22} /></button>)}
  </div>
);

/** How far something has to be swiped to answer it, and where it starts to pull back, in pixels. */
const FAR = 48, PULLS = 60;
/** For a finger that goes sideways on something that was said. `answer` is what letting go of it does, once it has gone far enough. */
export function useSwipe(answer?: (id: string) => void) {
  const now = useRef<{ li: HTMLElement; far: boolean } | null>(null);
  const move = useCallback((li: HTMLElement, by: number) => {
    const at = Math.max(0, by), far = at >= FAR;
    if (far && !now.current?.far) buzz(HELD);
    now.current = { li, far };
    li.dataset.swiped = far ? "far" : "";
    li.style.translate = `${Math.min(at, PULLS + (at - PULLS) * 0.2)}px`;
    li.style.setProperty("--swiped", String(Math.min(1, at / FAR)));
  }, []);
  /** Lets go of it. It only counts when the finger was lifted, and not when something else took over. */
  const end = useCallback((lifted: boolean) => {
    const { li, far } = now.current ?? {};
    now.current = null;
    if (!li) return;
    const from = li.style.translate;
    li.style.translate = "";
    li.style.removeProperty("--swiped");
    delete li.dataset.swiped;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) li.animate([{ translate: from }, { translate: "0px" }], { duration: 260, easing: "cubic-bezier(0.3, 1.45, 0.6, 1)" });
    if (lifted && far) answer?.(li.dataset.line!);
  }, [answer]);
  return answer ? { move, end } : null;
}
