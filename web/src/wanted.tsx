import { useComings } from "./comings.ts";
import { type ReactNode, useState } from "react";
import { useApp } from "./app.tsx";
import { CaughtUp, titleIn, waitingFor } from "./asking.tsx";
import { Box } from "./popcorn.tsx";
import { A, go } from "./route.tsx";
import { Back, Choice, Field, Page, Sure, title as called } from "./ui.tsx";
import { dayText } from "../../shared/rules.ts";
import type { State, Title, Wanted } from "../../shared/types.ts";
import { MOST_WANTED_WORDS, PLACES, type WornAt, placeName, wantText, wantedText } from "../../shared/wanted.ts";

// Suggesting something to wear for the show that's on, for whoever draws them (shared/wanted.ts). It's all at `/box`, on top of Make your box (screens/Dress.tsx), which stays
// as it was underneath. So the outfit somebody is in the middle of is still on when they come back.

/** What each tab of Make your box calls it, and where it most likely goes. A hat is suggested from Hat, and so on. */
const FROM: Record<string, { ask: string; at: WornAt | null }> = {
  shows: { ask: "Suggest something", at: null },
  box: { ask: "Suggest something for your popcornhead", at: "box" },
  corn: { ask: "Suggest hair", at: "corn" },
  eyes: { ask: "Suggest eyes or glasses", at: "face" },
  mouth: { ask: "Suggest something for your face", at: "face" },
  hat: { ask: "Suggest a hat", at: "hat" },
  hand: { ask: "Suggest something to hold", at: "hand" },
  // Not a place of its own, which a page that's been open since before there were shoes couldn't show.
  shoes: { ask: "Suggest shoes", at: "box" },
};
const LIST = "/box?wanted";

/** Whichever of these pages the address asks for: `/box?wanted` is the list, and `/box?suggest=hat` is for suggesting one, from a tab or from the list. */
export function wantedPage(s: State, address: URLSearchParams): ReactNode {
  if (!s.wants.drawer) return null;
  if (address.has("wanted")) return <List />;
  if (!address.has("suggest")) return null;
  const tab = FROM[address.get("suggest")!], t = s.wants.show && titleIn(s, s.wants.show);
  if (!t) return null;
  return <Suggest t={t} title={tab?.ask ?? "Suggest something"} at={tab?.at ?? null} back={tab ? "/box" : LIST} />;
}

/** At the end of a tab, for something from the show that's on. */
export function Wants({ tab }: { tab: string }) {
  const { s, me } = useApp();
  const { drawer, show, list, later } = s.wants;
  const t = show && titleIn(s, show), mine = drawer === me.id, some = list.length + later.length > 0;
  if (!drawer || !FROM[tab] || !(t || some)) return null;
  return (
    <section className="wants" aria-label="Suggestions">
      {!mine && t && <span className="b">Want something from {t.name}?</span>}
      {!mine && t && <A href={`/box?suggest=${tab}`} className="btn">{FROM[tab].ask}</A>}
      {(mine || some) && <A href={LIST} className={mine ? "btn" : "link"}>See what people have suggested</A>}
    </section>
  );
}

function Suggest({ t, title, at, back }: { t: Title; title: string; at: WornAt | null; back: string }) {
  const { s, me, act, busy, say, name } = useApp();
  const [words, setWords] = useState("");
  const [place, setPlace] = useState(at);
  const save = async () => {
    if (!(await act("/wanted", { words, place, title: t.id }))) return;
    say("Suggested.");
    go(back, true);
  };
  return (
    <Page of={t}>
      <Back title={title} to={back} label={back === LIST ? "Back to suggestions" : "Back to your popcornhead"} />
      <main>
        <span className="b">For {called(t)}</span>
        <p>{s.wants.drawer !== me.id && `${name(s.wants.drawer)} adds them. `}Everyone can see what you suggest once they've seen as far as you have.</p>
        <Field label="What would you like to see?">{(id) => <textarea id={id} rows={3} maxLength={MOST_WANTED_WORDS} value={words} onChange={(e) => setWords(e.target.value)} placeholder="e.g. The captain's hat" />}</Field>
        <Choice small label="Where does this go?" value={place} options={PLACES.map(([id, label]) => [id, label])} onPick={setPlace} />
        <button type="button" className="btn main tall" disabled={busy || !words.trim() || !place} onClick={() => void save()}>Suggest</button>
      </main>
    </Page>
  );
}

function List() {
  const { s, me, name, say } = useApp();
  const { drawer, show, list, later } = s.wants;
  const mine = drawer === me.id;
  // They stay in the order they were in when this opened, or one would move out from under a finger that just said "I want this too".
  const [order] = useState(() => list.map((x) => x.id));
  const comings = useComings();
  const all = [...list].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const from = (x: Wanted) => called(titleIn(s, x.title)!);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(wantedText(all.map((x) => ({ ...x, from: from(x) }))));
      say("Copied.");
    } catch {
      say("Couldn't copy them. Try again, or press and hold the words to copy them one at a time.");
    }
  };
  return (
    <Page>
      <Back title="Suggested so far" to="/box" label="Back to your popcornhead" />
      <main ref={comings} className="wanted">
        <p>{mine ? "What your group would like to see added." : `What people would like ${name(drawer)} to add.`}</p>
        {!mine && show && <A className="btn main" href="/box?suggest">Suggest something</A>}
        {mine && all.length > 0 && <button type="button" className="btn" onClick={() => void copy()}>Copy them all</button>}
        {!all.length && !later.length && <p>{mine ? "There aren't any yet. You'll get a message when somebody suggests something." : "Nobody has suggested anything yet."}</p>}
        {all.map((x) => <One key={x.id} x={x} from={from(x)} mine={mine} />)}
        {later.map((x) => {
          const t = titleIn(s, x.title);
          return t && <CaughtUp key={x.title} t={t} to={x.episode} text={waitingFor(t, x.episode)} />;
        })}
      </main>
    </Page>
  );
}

function One({ x, from, mine }: { x: Wanted; from: string; mine: boolean }) {
  const { s, me, act, busy, name, person } = useApp();
  const by = person(x.by), wanted = x.too.includes(me.id), others = [x.by, ...x.too].filter((id) => id && id !== me.id).length;
  const remove = (also: string) => <Sure ask="Remove" warn={`This takes it off the list for everyone.${also}`} yes="Remove" no="Keep" onYes={() => void act(`/wanted/${x.id}/remove`)} />;
  return (
    <article className="note stack">
      <div className="item">
        {by && <Box of={by} size="3rem" />}
        <div className="lines">
          <span className="what">{x.words}</span>
          <span>{placeName(x.at)}</span>
          <span>From {from}</span>
          {x.episode && <span>Episode {x.episode}</span>}
          <span>{name(x.by)} suggested it {x.on === s.today ? "today" : `on ${dayText(x.on, s.today)}`}</span>
        </div>
      </div>
      {x.too.length > 0 && (
        <div className="too">
          <span>{x.too.flatMap((id) => { const p = person(id); return p ? <Box key={id} of={p} size="1.7rem" /> : []; })}</span>
          <span>{wantText(x.too.map(name))}</span>
        </div>
      )}
      {mine ? (
        <div className="row fit">
          <Sure main ask="Mark as ready" warn={others ? "This takes it off the list, and everyone who wanted it gets a message that they can try it on." : "This takes it off the list."} yes="Mark as ready" no="Not yet" onYes={() => void act(`/wanted/${x.id}/ready`)} />
          {remove(x.by && x.by !== me.id ? ` ${name(x.by)} won't get a message about it.` : "")}
        </div>
      ) : x.by === me.id ? remove("") : (
        <button type="button" className="btn small" aria-pressed={wanted} disabled={busy} onClick={() => void act(`/wanted/${x.id}/too`, { want: !wanted })}>I want this too</button>
      )}
    </article>
  );
}
