import { type ReactNode, useId, useState } from "react";
import { A } from "./route.tsx";
import { useApp } from "./app.tsx";
import type { Person, Title } from "../../shared/types.ts";
import { fullName } from "../../shared/rules.ts";

export const COLORS = ["#f5c518", "#17a398", "#d9377e", "#4c6fff", "#f08a24", "#7bb52e", "#a067e0", "#8c8798"];
const color = (p: Person | undefined) => COLORS[(p?.color ?? 7) % COLORS.length];

export function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
export const ICONS = {
  now: "M4 6h16v10H4zM9 20h6",
  shelf: "M4 19h16M6 5v14M10 5v14M14 5l4 14",
  history: "M5 20V11M10 20V5M15 20v-7M20 20V8",
  plus: "M12 5v14M5 12h14",
  check: "M4 12l5 5L20 6",
  star: "M12 4l2.5 5.2 5.5.8-4 4 1 5.6-5-2.6-5 2.6 1-5.6-4-4 5.5-.8z",
  moon: "M5 7h14v13H5zM5 11h14M9 4v4M15 4v4",
  next: "M9 5l7 7-7 7",
};

const TABS = [
  ["/", "Now", ICONS.now],
  ["/shelf", "Shelf", ICONS.shelf],
  ["/history", "History", ICONS.history],
] as const;
export function Page({ children, tab, className = "" }: { children: ReactNode; tab?: "/" | "/shelf" | "/history"; className?: string }) {
  return (
    <div className={className} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <div className="page">{children}</div>
      {tab && (
        <nav className="nav" aria-label="Main">
          {TABS.map(([to, label, d]) => (
            <A key={to} href={to} aria-current={to === tab ? "page" : undefined}>
              <Icon d={d} />
              <span>{label}</span>
            </A>
          ))}
        </nav>
      )}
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

type Pictured = Pick<Title, "name" | "art" | "wide"> & { addedBy?: string | null };
/** `size` is a class from styles.css. The big ones use the wide picture, and the sharp version of a tall one. */
export function Art({ t, size }: { t: Pictured; size: "hero" | "hero more" | "thumb" | "thumb s" | "thumb xs" }) {
  const { person } = useApp();
  const big = size.startsWith("hero");
  const [broken, setBroken] = useState<string | null>(null);
  const src = big ? (t.wide ?? t.art?.replace("/medium_portrait/", "/original_untouched/") ?? null) : t.art;
  if (src && broken !== src) return <img className={`art ${size}`} src={src} alt="" style={big && !t.wide ? { objectPosition: "50% 25%" } : undefined} onError={() => setBroken(src)} loading={big ? "eager" : "lazy"} />;
  return (
    <span className={`letter ${size}`} style={{ background: color(person(t.addedBy ?? null)) }} aria-hidden="true">
      {t.name.replace(/^(the|a|an) /i, "")[0]?.toUpperCase()}
    </span>
  );
}

/** Everyone in their own color, with a word under each. The color stays gray until `lit`. */
export function People({ word, lit }: { word: (p: Person) => string; lit: (p: Person) => boolean }) {
  const { s, name } = useApp();
  return (
    <div className="people">
      {s.people.map((p) => (
        <div key={p.id}>
          <span className="c" style={{ background: lit(p) ? color(p) : "var(--line)" }} />
          <span className="b">{name(p.id)}</span>
          <span className="w">{word(p)}</span>
        </div>
      ))}
    </div>
  );
}

/** Ratings, or a dash for whoever hasn't given one. `tall` is how high a 5 goes. */
export function Bars({ ratings, unit }: { ratings: Record<string, number>; unit: number }) {
  const { s, name } = useApp();
  return (
    <div className="bars" role="img" aria-label={s.people.map((p) => `${name(p.id)}: ${ratings[p.id] ?? "not rated"}`).join(", ")}>
      {s.people.map((p) => (
        <div key={p.id}>
          <span>{ratings[p.id] ?? ""}</span>
          <i style={{ height: `${(ratings[p.id] ?? 0) * unit || 2}rem`, background: ratings[p.id] ? color(p) : "var(--line)", ...(ratings[p.id] ? {} : { height: 2 }) }} />
        </div>
      ))}
    </div>
  );
}
export const colorOf = color;

/** Nothing for a one-off that's neither a movie nor a game: its name says what it is. */
export const kindText = (t: Title) => (t.kind === "game" ? "Game" : t.kind === "movie" ? "Movie" : t.kind === "other" ? "" : t.season ? `Season ${t.season}` : "Show");
export const lengthText = (t: Title) => (t.nights ? `About ${t.nights} ${t.nights === 1 ? "night" : "nights"}` : "");
export function useByText() {
  const { name, s } = useApp();
  return (t: Title) => (t.addedBy === s.me.id ? "Your idea" : t.addedBy ? `${name(t.addedBy)}'s idea` : t.kind === "game" ? "Sequel" : "New season");
}
export const title = fullName;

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
      <span id={id} className={small ? "g" : "b"}>
        {label}
      </span>
      <div className="row">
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
    <div className="split" style={{ alignItems: "center" }} role="group" aria-labelledby={id}>
      <span id={id} className="b" style={{ flex: "1 1 8rem" }}>
        {label}
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <button type="button" className="btn" aria-label="One less" disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Icon d="M5 12h14" size={20} />
        </button>
        <span className="h big" style={{ minWidth: "2.5rem", textAlign: "center" }} aria-live="polite">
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
export function Sure({ ask, warn, yes, no, onYes }: { ask: string; warn: string; yes: string; no: string; onYes: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="link" onClick={() => setOpen(true)}>{ask}</button>;
  return (
    <div className="note stack">
      <span>{warn}</span>
      <div className="row">
        <button className="btn main" onClick={() => (setOpen(false), onYes())}>{yes}</button>
        <button className="btn" onClick={() => setOpen(false)}>{no}</button>
      </div>
    </div>
  );
}

/** Opens the phone's share sheet, or copies where there isn't one. */
export function Send({ text, path, label = "Send this to the group chat", main }: { text: string; path: string; label?: string; main?: boolean }) {
  const { say } = useApp();
  const url = path.startsWith("http") ? path : location.origin + path;
  const send = async () => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ text: `${text} ${url}`.trim() });
      await navigator.clipboard.writeText(`${text} ${url}`.trim());
      say("Copied. Paste it into your group chat.");
    } catch (e) {
      // They closed the share sheet.
      if ((e as Error).name !== "AbortError") say(`Couldn't copy it. Here it is: ${url}`);
    }
  };
  return (
    <button className={`btn${main ? " main" : ""}`} onClick={send}>
      {label}
    </button>
  );
}
