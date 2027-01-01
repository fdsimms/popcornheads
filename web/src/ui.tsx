import { sharp } from "../../shared/pictures.ts";
import { fadeOut } from "./comings.ts";
import { GroupSwitch } from "./groups.tsx";
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, type HTMLAttributes, useState } from "react";
import { DemoBar } from "./demo.tsx";
import { A, BASE, DEMO } from "./route.tsx";
import { useApp, useAppIfIn } from "./app.tsx";
import { MyFace } from "./face.tsx";
import { barsOn } from "./phone.ts";
import { Box, Corn, Edge, Floor, Flying } from "./popcorn.tsx";
import type { Mood } from "../../shared/boxes.ts";
import type { Person, Title } from "../../shared/types.ts";
import { type Colors, type Look, look, standIn } from "../../shared/look.ts";
import { fullName } from "../../shared/rules.ts";
import { Arriving } from "./arriving.tsx";
import { Decorated } from "./decorated.tsx";

type Named = { name: string; colors?: Colors | null };
const looks = new Map<string, Look>();
/** The colors a show's or a game's pages and cards are drawn in. */
export function lookOf(t: Named): Look {
  const colors = t.colors ?? standIn(t.name);
  const key = colors.join();
  let l = looks.get(key);
  if (!l) looks.set(key, (l = look(colors)));
  return l;
}
/** The same, as the names styles.css uses. Goes with the class `look`. */
export const inLook = (l: Look): CSSProperties =>
  ({ "--page": l.page, "--ink": l.ink, "--title": l.title, "--shade": l.shade, "--soft": l.soft, "--well": l.well, "--main": l.main, "--on-main": l.onMain }) as CSSProperties;

export function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
export const ICONS = {
  rain: "M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5 3.3 3.3 0 0 1-.5 6.5zM8 17l-1 3M13 17l-1 3M18 17l-1 3",
  now: "M4 6h16v10H4zM9 20h6",
  sun: "M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5",
  sunset: "M7 17a5 5 0 0 1 10 0M2 17h2M20 17h2M4.9 9.9l1.5 1.5M19.1 9.9l-1.5 1.5M6 21h12M12 3v5M9.5 5.7L12 8.2l2.5-2.5",
  shake: "M8.5 3.5h7v17h-7zM5 8v8M19 8v8M2 10v4M22 10v4",
  night: "M20 14.2A8.3 8.3 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2zM17 3.5v3M15.5 5h3",
  drop: "M3 9.5a9 6.5 0 0 1 18 0zM3 9.5l5.5 6.5M21 9.5l-5.5 6.5M12 9.5v6.5M8.5 16h7v5.5h-7z",
  more: "M4 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M18 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  expand: "M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5",
  again: "M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5",
  shrink: "M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5",
  shelf: "M4 19h16M6 5v14M10 5v14M14 5l4 14",
  history: "M5 20V11M10 20V5M15 20v-7M20 20V8",
  plus: "M12 5v14M5 12h14",
  check: "M4 12l5 5L20 6",
  pause: "M8.5 5.5v13M15.5 5.5v13",
  no: "M6 6l12 12M18 6L6 18",
  star: "M12 4l2.5 5.2 5.5.8-4 4 1 5.6-5-2.6-5 2.6 1-5.6-4-4 5.5-.8z",
  moon: "M5 7h14v13H5zM5 11h14M9 4v4M15 4v4",
  sliders: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6",
  next: "M9 5l7 7-7 7",
  back: "M15 5l-7 7 7 7",
  down: "M5 9l7 7 7-7",
  send: "M12 20V5M5 12l7-7 7 7",
  share: "M12 15V4M8 8l4-4 4 4M5 12v8h14v-8",
  undo: "M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3",
  tilt: "M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5",
  flip: "M12 3v18M9 7L3 17h6zM15 7l6 10h-6z",
  corner: "M8 4H4v4M4 4l16 16M20 16v4h-4",
  minus: "M5 12h14",
  photo: "M4 7h4l1.5-2h5L16 7h4v12H4zM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  talk: "M4 5h16v11h-9l-4 4v-4H4z",
  reply: "M10 5L4 11l6 6M4 11h9a7 7 0 0 1 7 7v1",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  react: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM9.2 9.6v.6M14.8 9.6v.6M8.4 14q3.6 3.4 7.2 0",
  ask: "M8.6 9.4a3.5 3.5 0 1 1 5.2 3.1Q12 13.5 12 15.4M12 19.2h.01",
  info: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5M12 8h.01",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  play: "M8 5l11 7-11 7z",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  pencil: "M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19zM14 6l4 4",
};

/** The app's own icon, the one on a phone's Home Screen. */
export const LOGO = "/favicon.svg";

const TABS = [
  ["/", "Now", ICONS.now],
  ["/shelf", "Shelf", ICONS.shelf],
  ["/history", "History", ICONS.history],
] as const;
type Tab = (typeof TABS)[number][0];
/** The phone's own bars, and what shows past the ends of the page, go with what's on it. Without a color, they're the app's own. */
export function useBack(back: string) {
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--back", back || "var(--page)");
    for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = back || (m.media.includes("dark") ? "#1f0c18" : "#ffe9a8");
    barsOn(back);
  }, [back]);
}
/** The page whose heading was last gone to, and that heading. */
let arrived = location.pathname, heading: HTMLElement | null = null;
/**
 * Names the page after its heading, and goes there when it's another page than before. That's what a browser does by itself when it loads one: without
 * it a screen reader says nothing, and is left where the link was. Whatever a page puts the cursor in itself stays there.
 */
function useHeading(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const h = root.current!.querySelector("h1"), words = h?.textContent?.trim();
    document.title = words && location.pathname !== (BASE || "/") ? `${words} - ${APP}` : APP;
    // Its shape while it loads had a heading of its own.
    const moved = arrived !== location.pathname || (!!heading && !heading.isConnected);
    arrived = location.pathname;
    if (!moved || !h || document.activeElement !== document.body) return;
    heading = h;
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  });
}
const APP = "Popcornheads";
/** A screen. With `of`, it's in the colors of what it's about, the same in light and dark. A phone has one column whatever it is. With room for
 * more, `lay` says how: its name beside the rest, its name over rows of cards, a poster beside the rest, everyone talking beside the rest, or Now's, a scene from History's, the Join page's and Make your box's own. */
export function Page({ children, tab, of, lay = "side", bare = false }: { children: ReactNode; tab?: Tab | "/settings"; of?: Named; lay?: "side" | "cards" | "show" | "talk" | "now" | "scene" | "deco" | "dress" | "out"; bare?: boolean }) {
  const app = useAppIfIn();
  // Who has nowhere else to go.
  const guest = !!app?.s.visit;
  const l = of && lookOf(of), root = useRef<HTMLDivElement>(null);
  useBack(l?.page ?? "");
  useHeading(root);
  return (
    <div ref={root} className={`sheet${l ? " look" : ""}${DEMO ? " demo" : ""}`} style={l && inLook(l)}>
      {DEMO && <DemoBar />}
      {/* Along the bottom of a phone, on the three main screens. Along the top of a wide window, on all of them. */}
      {app && (
        <nav className={`nav${tab && tab !== "/settings" ? "" : " roomy"}`} aria-label="Main">
          <A href="/" className="roomy brand">
            <img className="logo" src={LOGO} alt="" />
            <span className="h">{app.s.group.name}</span>
          </A>
          <GroupSwitch className="roomy group-arrow" label="Switch groups"><Icon d={ICONS.down} size={20} /></GroupSwitch>
          {!guest && TABS.map(([to, label, d]) => (
            <A key={to} href={to} aria-current={to === tab ? "page" : undefined}>
              <span><Icon d={d} size={22} /></span>
              <span>{label}</span>
            </A>
          ))}
          {!DEMO && !guest && (
            <A href="/settings" className="roomy" aria-current={tab === "/settings" ? "page" : undefined}>
              <span><MyFace /></span>
              <span>Settings</span>
            </A>
          )}
        </nav>
      )}
      <div className={`page ${lay}`}>{children}</div>
      {!l && !bare && <Floor />}
    </div>
  );
}

/** A screen reached from another: its name, and the way back. */
export function Back({ title, to = "/", label = "Back" }: { title: string; to?: string; label?: string }) {
  return (
    <header className="top">
      <div className="bar">
        <A href={to} className="link">
          {label}
        </A>
      </div>
      <h1>{title}</h1>
    </header>
  );
}

/** Roughly how wide a word is in the heading font, in ems. An emoji, or a character from Chinese, Japanese or Korean, is as wide as it's tall. */
export const wideness = (word: string) => [...word].reduce((n, x) => n + (/[\u1100-\u11ff\u2e80-\ud7ff\uff00-\uff60]|\p{Extended_Pictographic}/u.test(x) ? 1 : /[ijl.,:;'!|]/.test(x) ? 0.36 : /[mwMW&@]/.test(x) ? 0.94 : /[A-Z]/.test(x) ? 0.72 : 0.62), 0);
/** A show's or a game's name in the big letters, sized so its longest word fits on a line. `most` is the biggest it gets, in rem. */
export function Name({ children: text, as: As = "h2", most = 1.85, first, tail = 0, show = text }: { children: string; as?: "h1" | "h2" | "h3" | "span"; most?: number; first?: boolean; tail?: number; show?: ReactNode }) {
  // A long name at full size would push everything else off the screen.
  const size = text.length > 44 ? most * 0.62 : text.length > 24 ? most * 0.78 : most;
  // `show` is what's drawn when it's more than the words, and `tail` is how much wider that makes the last one.
  const words = text.split(/[\s-]+/);
  const letters = Math.max(...words.map((w, i) => wideness(w) + (i === words.length - 1 ? tail : 0)), 1);
  return (
    <div className={`name${first ? " first" : ""}`} style={{ "--most": `${size}rem`, "--letters": letters } as CSSProperties}>
      <As className={As === "span" ? "h" : undefined} style={As === "span" ? { display: "block" } : undefined}>{show}</As>
    </div>
  );
}

/** A window with room for more than one column: the same as in styles.css. */
const ROOMY = "(min-width: 56rem)";
/** How far down a tall picture that's cut to fit across the top is shown from, so faces aren't cut off. */
const TALL_AT = "25%";
type Pictured = Named & Pick<Title, "art"> & { wide?: string | null };
export const initial = (name: string) => name.replace(/^(the|a|an) /i, "")[0]?.toUpperCase();
function usePicture(src: string | null): [string | null, () => void] {
  const [broken, setBroken] = useState<string | null>(null);
  return [src && broken !== src ? src : null, () => setBroken(src)];
}
/** The picture across the top of a page: the wide one, or the sharp version of a tall one. `beside` is for a page with it at the side when
 * there's room, where the tall one fits better. `back` is something else to have there instead of it, and all there is when nothing is on. */
export function Poster({ t, more, beside, back, children }: { t: Pictured | null; more?: boolean; beside?: boolean; back?: ReactNode; children?: ReactNode }) {
  const tall = sharp(t?.art);
  const [src, broke] = usePicture(t?.wide ?? tall), [shape, setShape] = useState<number | null>(null);
  return (
    <div className={`poster${more ? " more" : ""}`}>
      {back || (src ? (
        <>
          <picture>
            {beside && tall && <source media={ROOMY} srcSet={tall} />}
            <Arriving src={src} alt="" style={t?.wide ? undefined : { objectPosition: `50% ${TALL_AT}` }} onError={broke} onShape={setShape} />
          </picture>
          <Decorated picture={src} shape={shape} at={t?.wide ? undefined : TALL_AT} swaps={!!beside && !!t?.wide && !!tall} />
        </>
      ) : t && (
        <>
          <Flying few />
          <span className="letter h" aria-hidden="true">{initial(t.name)}</span>
        </>
      ))}
      {children}
      <Edge />
    </div>
  );
}
export function Thumb({ t, size = "" }: { t: Pictured; size?: "" | "s" }) {
  const [src, broke] = usePicture(t.art);
  if (src) return <Arriving className={`thumb ${size}`} src={src} alt="" onError={broke} loading="lazy" />;
  const l = lookOf(t);
  return <span className={`thumb h ${size}`} style={{ "--tile": l.soft, "--title": l.title } as CSSProperties} aria-hidden="true">{initial(t.name)}</span>;
}

/** Everyone's box, side by side. It pops when it changes. With no `word`, what the box says is said to anyone who can't see it. `draw` is for boxes that do more (toss.tsx). */
export function People({ mood, word, said, size = "4rem", draw }: { mood: (p: Person) => Mood; word?: (p: Person) => string; said?: (p: Person) => string; size?: string; draw?: (p: Person, mood: Mood) => ReactNode }) {
  const { s, name } = useApp();
  return (
    <div className="people">
      {s.people.map((p) => {
        const m = mood(p);
        return (
          <div key={p.id}>
            {draw ? draw(p, m) : <Box key={m} of={p} mood={m} size={`min(100%, ${size})`} label={said ? said(p) : undefined} pop={p.id === s.me.id} />}
            <span className="b">{name(p.id)}</span>
            {word && <span className="w">{word(p)}</span>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * How far along something is. Always a bar: pieces of popcorn mean what someone thinks of something, never a count
 * (the owner's choice, 26 December 2026, over popcorn pieces and ticket stubs).
 */
export function Meter({ done, of, ...said }: { done: number; of: number } & HTMLAttributes<HTMLDivElement>) {
  return <div className="meter" {...said}><i style={{ width: `${Math.min(1, done / of) * 100}%` }} /></div>;
}

/** What a box looks like for a rating: full for one they liked, shut for one they didn't. */
export const moodOf = (stars: number): Mood => (stars >= 4 ? "in" : stars >= 2 ? "wait" : "out");
/** Rating something, as pieces of popcorn. */
export function Rate({ label, value, disabled, onPick }: { label: string; value: number | undefined; disabled: boolean; onPick: (n: number) => void }) {
  return (
    <div role="group" aria-label={label}>
      <div className="rate">
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n <= (value ?? 0);
          return <button key={n} aria-label={`${n} of 5`} aria-pressed={n === value} disabled={disabled} onClick={() => onPick(n)}><Corn key={`${on}`} popped={on} v={n} pop={on} /></button>;
        })}
      </div>
      <div className="bar" style={{ flexWrap: "nowrap" }}><span>Didn't like it</span><span>Loved it</span></div>
    </div>
  );
}

/** A night, as a ticket. */
export const Ticket = ({ stub, children }: { stub: ReactNode; children: ReactNode }) => (
  <section className="ticket">
    <div className="stub">{stub}</div>
    <div className="rest">{children}</div>
  </section>
);

/** Nothing for something that's neither a show, a game nor a movie: its name says what it is. */
export const kindText = (t: Title) => (t.kind === "game" ? "Game" : t.kind === "movie" ? "Movie" : t.kind === "other" ? "" : t.season ? `Season ${t.season}` : "Show");
export const lengthText = (t: Title) => (t.kind === "movie" || t.kind === "other" ? "One session" : t.nights ? `About ${t.nights} ${t.nights === 1 ? "session" : "sessions"}` : "");
export function useByText() {
  const { name, s } = useApp();
  // Nothing for an idea from someone who isn't in the group anymore.
  return (t: Title) => (t.addedBy === s.me.id ? "Your idea" : t.addedBy ? `${name(t.addedBy)}'s idea` : !t.fromApp ? "" : t.kind === "game" ? "Sequel" : "New season");
}
export const title = fullName;

/** Facts as a small table, a label beside each. A row with nothing to say is left out, and one with no label runs the whole width. */
export function Facts({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="facts">
      {rows.filter(([, v]) => v).map(([label, v], i) => (
        <div key={label || i}>
          {label && <dt className="g">{label}</dt>}
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Field({ label, optional, children, hint }: { label: string; optional?: boolean; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="g"> (optional)</span>}
      </label>
      {hint && <span className="g">{hint}</span>}
      {children(id)}
    </div>
  );
}

/** A choice between a few things, as buttons. */
export function Choice<T extends string | number>({ label, value, options, onPick, small }: { label: string; value: T | null; options: [T, string][]; onPick: (v: T) => void; small?: boolean }) {
  const id = useId();
  return (
    <div className="field" role="group" aria-labelledby={id}>
      <span id={id} className={small ? "" : "b"}>
        {label}
      </span>
      <div className="row fit">
        {options.map(([v, text]) => (
          <button key={v} type="button" className={`btn${small ? " small" : ""}`} aria-pressed={v === value} onClick={() => onPick(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <div className="split" style={{ alignItems: "center", gap: "0.5rem 0.75rem" }} role="group" aria-labelledby={id}>
      <span id={id} className="b" style={{ flex: "1 1 8rem" }}>
        {label}
      </span>
      <span className="stepper" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <button type="button" className="btn" aria-label="One less" disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Icon d="M5 12h14" size={20} />
        </button>
        <span className="h big" style={{ minWidth: "2.75rem", textAlign: "center" }} aria-live="polite">
          {value}
        </span>
        <button type="button" className="btn" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Icon d={ICONS.plus} size={20} />
        </button>
      </span>
    </div>
  );
}

/** For what can't be undone: the first tap says what will happen, and the second does it. */
export function Sure({ ask, warn, yes, no, onYes, main }: { ask: string; warn: string; yes: string; no: string; onYes: () => void; /** It's the main button, "tall" when it's the page's own. */ main?: boolean | "tall" }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className={main ? `btn main ${main === "tall" ? "tall" : "small"}` : "link"} onClick={() => setOpen(true)}>{ask}</button>;
  return (
    <div className="note stack opens">
      <span>{warn}</span>
      <div className="row">
        <button className="btn main" onClick={() => (setOpen(false), onYes())}>{yes}</button>
        <button className="btn" onClick={(e) => fadeOut(e.currentTarget.closest(".note"), () => setOpen(false))}>{no}</button>
      </div>
    </div>
  );
}

/** An iPhone can come back from the share sheet with the tabs partway up the screen, until it's touched. A scroll there and back should make
 * it measure the screen again. Twice, in case the sheet's keyboard is still on its way down. */
function measureAgain() {
  const nudge = () => {
    const at = scrollY;
    // One of the two moves, even at the top or the bottom of the page.
    scrollTo(0, at + 1);
    scrollTo(0, at - 1);
    scrollTo(0, at);
  };
  nudge();
  setTimeout(nudge, 500);
}
interface Sent { text: string; path?: string; copied?: string }
/** Opens the phone's share sheet, or copies where there isn't one. With no `path`, the text is all there is to send. */
export function useSend({ text, path, copied = "Copied. Paste it into your group chat." }: Sent) {
  const { say } = useApp();
  const url = path === undefined ? "" : path.startsWith("http") ? path : location.origin + path;
  const all = `${text} ${url}`.trim();
  return async () => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ text: all }).finally(measureAgain);
      await navigator.clipboard.writeText(all);
      say(copied);
    } catch (e) {
      // They closed the share sheet.
      if ((e as Error).name !== "AbortError") say(`Couldn't copy it. Here it is: ${url || text}`);
    }
  };
}
/** The same as a button. Pretend people have no group chat to send anything to. */
export function Send({ label = "Send this to the group chat", main, ...what }: Sent & { label?: string; main?: boolean }) {
  const send = useSend(what);
  if (DEMO) return null;
  return (
    <button type="button" className={`btn${main ? " main" : ""}`} onClick={() => void send()}>
      {label}
    </button>
  );
}

/** A circle with a line through it, where a choice is to have nothing. */
export const NOTHING = <svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M11 0A11 11 0 1 1 -11 0A11 11 0 1 1 11 0ZM-7.8 7.8L7.8 -7.8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>;
