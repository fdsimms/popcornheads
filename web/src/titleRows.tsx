import { type ReactNode, useState } from "react";
import { WhatAbout } from "./about.tsx";
import { useApp } from "./app.tsx";
import { seasonText } from "./found.tsx";
import { WhereForm, useCopy, useMissing } from "./have.tsx";
import { Mark } from "./prompt.tsx";
import { A } from "./route.tsx";
import { Said, useTapped } from "./settingsParts.tsx";
import { ICONS, Icon } from "./ui.tsx";
import type { ShowMore, Title } from "../../shared/types.ts";

// The rows on the page for one show, game or movie: what there is to know about it and what can be changed, on cards like the ones in Settings (the
// owner's choice, 29 December 2026, over tiles with the answers in big letters, and over one card where every number waits for a tap). They go in `Rows`.

/** One that opens a page, with a mark before its words. */
export const Goes = ({ to, mark, head, now }: { to: string; mark: string; head: string; now?: string | string[] }) => (
  <div>
    <A href={to}>
      <Mark d={mark} />
      <Said head={head} now={now} />
      <Icon d={ICONS.next} size={20} />
    </A>
  </div>
);

/** One that only says something. */
export const Says = ({ head, now }: { head: string; now: string | string[] }) => <div><Said head={head} now={now} /></div>;

/** One that opens in place. With `keep`, what's in it stays there once it's been opened, so it isn't asked for again. */
export function Folds({ head, now, more, keep, children }: { head: string; now?: string; more?: ReactNode; keep?: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), [was, setWas] = useState(false);
  return (
    <>
      <div>
        <button type="button" aria-expanded={open} onClick={() => (setOpen(!open), setWas(true))}>
          <Said head={head} now={now}>{more}</Said>
          <Icon d={ICONS.down} size={20} />
        </button>
      </div>
      {(open || (keep && was)) && <div className="opened plain" hidden={!open}>{children(() => setOpen(false))}</div>}
    </>
  );
}

/** For what can't be undone, as `Sure` is outside a row: the first tap says what will happen, and the second does it. */
export const SureRow = ({ ask, warn, yes, no, onYes }: { ask: string; warn: string; yes: string; no: string; onYes: () => void }) => (
  <Folds head={ask}>
    {(close) => (
      <div className="stack">
        <span>{warn}</span>
        <div className="row">
          <button type="button" className="btn main" onClick={() => (close(), onYes())}>{yes}</button>
          <button type="button" className="btn" onClick={close}>{no}</button>
        </div>
      </div>
    )}
  </Folds>
);

/** One to pick from a list. The whole row is the list's button, which can't be seen, so it's as easy to tap as the others and opens the phone's own list. */
function Picks({ head, now, value, choices, onPick }: { head: string; now: string; value: string; choices: [value: string, label: string, off?: boolean][]; onPick: (value: string) => void }) {
  const { busy } = useApp();
  return (
    <div className="picks">
      <Said head={head} now={now} />
      <Icon d={ICONS.down} size={20} />
      <select value={value} disabled={busy} aria-label={head} onChange={(e) => onPick(e.target.value)}>
        {choices.map(([v, label, off]) => <option key={v} value={v} disabled={off}>{label}</option>)}
      </select>
    </div>
  );
}

/** One to count up or down. It's saved as it's tapped, and `body` is what to send. */
export function Counts({ head, value, from = 0, min, max, path, body }: { head: string; value: number | null; from?: number; min: number; max: number; path: string; body: (n: number) => unknown }) {
  // While nobody knows, it says so, and the first tap counts from `from`.
  const [known, tap] = useTapped<number | null>(value, path, (x) => body(x!)), n = known ?? from;
  return (
    <div className="counts" role="group" aria-label={head}>
      <Said head={head} />
      <span>
        <button type="button" aria-label="One less" disabled={n <= min} onClick={() => tap(n - 1)}><Icon d={ICONS.minus} size={18} /></button>
        <span className={known === null ? "b" : "h"} aria-live="polite">{known ?? "Not sure"}</span>
        <button type="button" aria-label="One more" disabled={n >= max} onClick={() => tap(n + 1)}><Icon d={ICONS.plus} size={18} /></button>
      </span>
    </div>
  );
}

// ===== What they're for =====

/** Where it is, and who can't get it there. */
export function WhereRow({ t }: { t: Title }) {
  const missing = useMissing()(t);
  return (
    <Folds head={t.whereOn ? "On" : t.kind === "other" ? "Where" : "Where to watch"} now={t.whereOn || "Not sure"} more={missing && <span className="b">{missing}</span>}>
      {(close) => <WhereForm t={t} close={close} />}
    </Folds>
  );
}
/** Whether you have a game, and on what. */
export function CopyRow({ t }: { t: Title }) {
  const { value, choices, pick } = useCopy(t);
  return <Picks head="Do you have a copy?" now={value === "?" ? "No answer" : choices.find(([v]) => v === value)![1]} value={value} choices={value === "?" ? [["?", "Pick one", true], ...choices] : choices} onPick={pick} />;
}
/** Behind a tap, for what's on. */
export const AboutRow = ({ t }: { t: Title }) => <Folds key={t.season} head="Description" keep>{() => <WhatAbout t={t} />}</Folds>;

/** Which season it is. One that was added by name has no list of seasons, so it's counted to. `idea` is for one on the shelf. */
export function SeasonRow({ t, more, idea }: { t: Title & { hasAbout: boolean }; more: ShowMore | null; idea: boolean }) {
  const { act } = useApp();
  const path = `/titles/${t.id}/which`;
  if (t.season === null) return null;
  if (!t.hasAbout) return <Counts head="Season" value={t.season} min={1} max={60} path={path} body={(season) => ({ season })} />;
  const mine = { number: t.season, episodes: t.episodes, out: !t.notOut, id: null }, now = seasonText(mine);
  // It holds its place until the others are here.
  if (!more) return <Says head="Season" now={now} />;
  // An idea can be for a season that's still to come.
  const all = [mine, ...more.seasons.filter((x) => x.out || idea)].sort((a, b) => a.number - b.number);
  return <Picks head="Season" now={now} value={`${t.season}`} choices={all.map((x) => [`${x.number}`, `${seasonText(x)}${x.id ? ", already added" : ""}`, !!x.id])} onPick={(v) => void act(path, { season: Number(v) })} />;
}
