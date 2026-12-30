import { useComings } from "./comings.ts";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { Box } from "./popcorn.tsx";
import { A } from "./route.tsx";
import { Back, ICONS, Icon, Page } from "./ui.tsx";
import type { Person } from "../../shared/types.ts";

// What Settings and the pages behind it (screens/Settings.tsx, screens/SettingsPages.tsx) are made of: rows on a card, under whoever they're for.
// The page for one show, game or movie has rows of its own (titleRows.tsx).

/** How far down the list was when a row was tapped, for coming back to the same place. */
let was = 0;
const leaving = () => void (was = scrollY);
/** For the list: goes back to where it was, once. */
export const useSamePlace = () =>
  useLayoutEffect(() => {
    if (was) scrollTo(0, was);
    was = 0;
  }, []);

/** One part of the list, with whoever a change in it is for standing on its card. `more` goes under its name. */
export function Part({ name, whose, says, more, children }: { name: string; whose: ReactNode; says?: string; more?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="whom">
        <div className="tight">
          <h2 className="big">{name}</h2>
          {says && <span>{says}</span>}
          {more}
        </div>
        {whose}
      </div>
      <Rows>{children}</Rows>
    </section>
  );
}
/** Everyone's box in a row. They get smaller when there are a lot of them, and go under the name when there still isn't room. */
export const Standing = ({ people }: { people: Person[] }) => (
  <div className="standing" style={{ "--n": people.length } as React.CSSProperties}>
    {people.map((p) => <span key={p.id}><Box of={p} size="100%" /></span>)}
  </div>
);
export const Rows = ({ children }: { children: ReactNode }) => <div ref={useComings()} className="rows">{children}</div>;

/** What a row says: what it is, and how it is now, each on a line of its own. */
export const Said = ({ head, now, children }: { head: string; now?: string | string[]; children?: ReactNode }) => (
  <span className="lines">
    <span className="b">{head}</span>
    {(Array.isArray(now) ? now : now === undefined ? [] : [now]).map((x) => <span key={x} className="g">{x || "\u00a0"}</span>)}
    {children}
  </span>
);
/** A row that opens a page. An empty `now` holds the line until there's something to say. `fix` is a button beside it, for something that needs doing. */
export const Row = ({ to, head, now, fix }: { to: string; head: string; now?: string | string[]; fix?: ReactNode }) => (
  <div>
    <A href={to} onClick={leaving}>
      <Said head={head} now={now} />
      {!fix && <Icon d={ICONS.next} size={20} />}
    </A>
    {fix}
  </div>
);
/** One that does something right there. */
export const Does = ({ head, now, icon, disabled, onClick }: { head: string; now?: string; icon: string; disabled?: boolean; onClick: () => void }) => (
  <div>
    <button type="button" disabled={disabled} onClick={onClick}>
      <Said head={head} now={now} />
      <Icon d={icon} size={20} />
    </button>
  </div>
);

/** A page behind a row. */
export function Behind({ title, children }: { title: string; children: ReactNode }) {
  // Anywhere but back to the list, and the place in it is forgotten.
  useLayoutEffect(() => () => {
    if (!location.pathname.startsWith("/settings")) was = 0;
  }, []);
  return (
    <Page tab="/settings">
      <Back title={title} to="/settings" label="Settings" />
      <main className="loose">{children}</main>
    </Page>
  );
}

/**
 * Something that's saved as it's tapped. It shows what was tapped right away, and goes back to what's saved when that's refused. Every tap is sent
 * whole, and `act` sends them one at a time, so tapping fast can't lose one.
 */
export function useTapped<T>(saved: T, path: string, body: (value: T) => unknown): [T, (value: T) => void] {
  const { act } = useApp();
  const [tapped, setTapped] = useState<{ value: T } | null>(null);
  const last = useRef(0);
  const tap = (value: T) => {
    const n = ++last.current;
    setTapped({ value });
    void act(path, body(value)).then(() => { if (n === last.current) setTapped(null); });
  };
  return [tapped ? tapped.value : saved, tap];
}
