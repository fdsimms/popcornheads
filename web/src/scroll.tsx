import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app.tsx";
import { Art } from "./art.tsx";
import { ROLL } from "./exileArt.ts";
import { Box } from "./popcorn.tsx";
import { useStage } from "./toss.tsx";

// The scroll, for whoever has it. A tap on it in their hand on Now rolls it out over the page, and there they pick who to vote off the island. What comes of
// that is exile.tsx, and who may is up to the server (server/src/exile.ts).

const less = matchMedia("(prefers-reduced-motion: reduce)");
/** How long it takes to cross somebody's name out, and to look at that, in milliseconds. */
const CROSSED = 950;

/** Opens it, while there's one that hasn't been used. */
export function Scroll() {
  const { s } = useApp(), me = s.people.find((p) => p.id === s.me.id), stage = useStage(), [open, setOpen] = useState(false);
  const mine = me?.left === "scroll" && !me.spent;
  useEffect(() => {
    if (!mine) return;
    stage.scroll = () => setOpen(true);
    return () => void (stage.scroll = null);
  }, [stage, mine]);
  return open ? createPortal(<Unrolled mine={mine} close={() => setOpen(false)} />, document.body) : null;
}

const Rod = () => <svg className="rod" viewBox="0 0 340 30" preserveAspectRatio="none" aria-hidden="true"><Art svg={ROLL} /></svg>;

function Unrolled({ mine, close }: { mine: boolean; close: () => void }) {
  const { s, act } = useApp(), [picked, pick] = useState<string | null>(null), [voted, setVoted] = useState(false);
  const root = useRef<HTMLDivElement>(null), head = useRef<HTMLHeadingElement>(null), closing = useRef(false);
  const others = s.people.filter((p) => p.id !== s.me.id), chosen = others.find((p) => p.id === picked && p.id !== s.exile?.who);
  /** Rolls it out from its middle, or back up. */
  const roll = (out: boolean) => {
    const el = root.current!, paper = el.querySelector<HTMLElement>(".parchment")!, [top, bottom] = el.querySelectorAll<SVGElement>(".rod"), half = paper.offsetHeight / 2;
    const how = { duration: less.matches ? 1 : out ? 520 : 320, easing: out ? "cubic-bezier(.25,1.25,.45,1)" : "cubic-bezier(.6,0,.8,.4)", fill: "both" as const }, way = (a: Keyframe, b: Keyframe) => (out ? [a, b] : [b, a]);
    top.animate(way({ transform: `translateY(${half}px)` }, { transform: "none" }), how);
    bottom.animate(way({ transform: `translateY(${-half}px)` }, { transform: "none" }), how);
    el.querySelector(".dim")!.animate(way({ opacity: 0 }, { opacity: 1 }), { ...how, easing: "linear" });
    return paper.animate(way({ clipPath: "inset(50% 0)" }, { clipPath: "inset(0 0)" }), how).finished;
  };
  const leave = async () => {
    if (closing.current) return;
    closing.current = true;
    await roll(false).catch(() => {});
    close();
  };
  const latest = useRef(leave);
  latest.current = leave;
  const busy = useRef(voted);
  busy.current = voted;
  useLayoutEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    void roll(true);
    head.current!.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && !busy.current && void latest.current();
    addEventListener("keydown", key);
    return () => (removeEventListener("keydown", key), was?.isConnected ? was.focus({ preventScroll: true }) : undefined);
  }, []);
  // It isn't theirs anymore, because what happened turned out to be something else, or they've used it on another device.
  useEffect(() => {
    if (!mine && !voted) void latest.current();
  }, [mine, voted]);
  const vote = async () => {
    if (!chosen) return;
    setVoted(true);
    const [done] = await Promise.all([act("/exile", { who: chosen.id }), new Promise((go) => setTimeout(go, less.matches ? 0 : CROSSED))]);
    // Why not has been said.
    if (!done) return setVoted(false);
    await leave();
    // It happens at the top of the page.
    scrollTo({ top: 0, behavior: less.matches ? "auto" : "smooth" });
  };
  return (
    <div className="unrolled" ref={root} role="dialog" aria-modal="true" aria-labelledby="scroll-head">
      <div className="dim" onClick={() => !voted && void leave()} />
      <div className="rolled">
        <Rod />
        <div className="parchment">
          <h2 id="scroll-head" ref={head} tabIndex={-1}>Vote someone off the island</h2>
          <div className="faces">
            {others.map((p) => {
              const gone = s.exile?.who === p.id && !voted;
              return (
                <button key={p.id} type="button" aria-pressed={picked === p.id} disabled={voted || gone} onClick={() => pick(p.id)}>
                  <Box of={p} size="100%" />
                  {voted && picked === p.id && <svg className="cross" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M14 18Q46 44 88 84" /><path pathLength="1" d="M86 14Q58 46 12 88" /></svg>}
                  <span>{p.name}</span>
                  {gone && <span className="small">On the island</span>}
                </button>
              );
            })}
          </div>
          <div className="tight">
            <span>They're gone until the next night starts.</span>
            <span>You can only use the scroll once.</span>
          </div>
          <button type="button" className="banish" disabled={!chosen || voted} onClick={() => void vote()}>{chosen || voted ? `Vote ${others.find((p) => p.id === picked)?.name} off` : "Pick someone"}</button>
          <button type="button" className="keeps" disabled={voted} onClick={() => void leave()}>Keep it for later</button>
        </div>
        <Rod />
      </div>
    </div>
  );
}
