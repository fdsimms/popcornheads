import type { CSSProperties, ReactNode } from "react";
import { useApp } from "./app.tsx";
import { titleIn } from "./asking.tsx";
import { Corn } from "./popcorn.tsx";
import { A } from "./route.tsx";
import { Carton } from "./screens/Join.tsx";
import { ICONS, Icon, LOGO, Name, Page } from "./ui.tsx";

// What's on the screen while something is on its way: the shape of what's coming, with whatever is already known drawn for real, and kernels popping
// (the owner's choice, 30 December 2026, over only kernels in the middle of the page, and over popcorn filling a bucket).

/** Three kernels that pop one after another. */
export const Kernels = ({ small }: { small?: boolean }) => (
  <span className={small ? "wait-corn small" : "wait-corn"} aria-hidden="true">
    {[0, 1, 2].map((v) => (
      <span key={v} style={{ "--late": `${v * 0.28}s` } as CSSProperties}>
        <Corn popped={false} outlined />
        <Corn popped v={v} outlined />
      </span>
    ))}
  </span>
);

/** A small wait inside a page that's already there. */
export const Waiting = ({ children = "Loading" }: { children?: ReactNode }) => (
  <p className="wait wait-line" role="status"><Kernels small />{children}</p>
);

const Top = ({ to = "/" }: { to?: string }) => <header className="top"><div className="bar"><A href={to} className="link">Back</A></div></header>;
const Said = () => <p className="off" role="status">Loading</p>;
/** Where words, a picture or a button will be. */
const Gray = ({ is = "words", wide }: { is?: "words" | "head" | "button" | "poster" | "row"; wide?: string }) => <span className={`wait-gray ${is}`} style={{ width: wide }} />;

const Messages = () => (
  <div className="wait wait-talk" aria-hidden="true">
    {[["62%"], ["46%", "mine"], ["74%"]].map(([wide, mine]) => (
      <div key={wide} className={mine}><i /><Gray is="button" wide={wide} /></div>
    ))}
    <Kernels />
  </div>
);

/**
 * A chat, or what was said in one, before it's here. The show's name and colors are there right away when the app knows them. `corner` is for the
 * chat that has its way back as an arrow beside the name.
 */
export function TalkWait({ id, episode, back, corner }: { id: string; episode: number | null; back: string; corner?: boolean }) {
  const { s } = useApp();
  const t = titleIn(s, id) ?? (s.together?.title.id === id ? s.together.title : undefined);
  const name = (
    <div className="tight">
      {t ? <Name as="h1" most={corner ? 1.5 : 2.2}>{t.name}</Name> : <Gray is="head" wide="70%" />}
      {episode && <span className="b">Episode {episode}</span>}
    </div>
  );
  return (
    <Page of={t} bare>
      {!corner && <header className="top"><div className="bar"><A href={back} className="link">Back</A></div>{name}</header>}
      <main>
        {corner && <header className="on"><A href={back} className="corner" aria-label="Back"><Icon d={ICONS.back} size={26} /></A>{name}</header>}
        <Messages />
        <Said />
      </main>
    </Page>
  );
}

/** The first load, before anything is known but the address: `first` is its first part. */
export function FirstWait({ first }: { first: string }) {
  if (first === "talk" || first === "after" || first === "together") {
    return (
      <Page bare>
        <Top />
        <main><Gray is="head" wide="70%" /><Messages /><Said /></main>
      </Page>
    );
  }
  if (first) {
    return (
      <Page bare>
        <Top />
        <main>
          <div className="wait wait-rows" aria-hidden="true">
            <Gray is="head" wide="70%" />
            {["a", "b", "c"].map((k) => <Gray key={k} is="row" />)}
            <Kernels />
          </div>
          <Said />
        </main>
      </Page>
    );
  }
  // Now: the group's name, the picture, then what's on.
  return (
    <Page bare>
      <header className="home"><img className="logo" src={LOGO} alt="" /><span className="wait"><Gray is="head" wide="11rem" /></span></header>
      <div className="wait" aria-hidden="true"><Gray is="poster" /></div>
      <main>
        <div className="wait wait-rows" aria-hidden="true">
          <Gray is="head" wide="65%" />
          <Gray wide="40%" />
          <Gray is="row" />
          <Gray is="button" />
          <Kernels />
        </div>
        <Said />
      </main>
    </Page>
  );
}

/** The page someone joins on, or comes to for one night. */
export const CartonWait = () => (
  <Carton name="Popcornheads">
    <div className="wait wait-rows" aria-hidden="true">
      <Gray is="head" wide="60%" />
      <Gray wide="85%" />
      <Gray is="button" />
      <Gray is="button" />
      <Kernels />
    </div>
    <Said />
  </Carton>
);
