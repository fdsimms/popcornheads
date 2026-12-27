import { useMemo, useState } from "react";
import { useApp } from "./app.tsx";
import { Box, NOBODY } from "./popcorn.tsx";
import { A, go } from "./route.tsx";
import { talkPath, thing } from "./saying.tsx";
import { type Talk, useTalk } from "./talk.ts";
import { Back, Choice, Field, Page, Sure } from "./ui.tsx";
import type { Title, Wanted } from "../../shared/types.ts";
import { cast, credits } from "../../shared/credits.ts";
import { listText } from "../../shared/rules.ts";
import { clockText } from "../../shared/together.ts";
import { MOST_WANTED_WORDS, PLACES, type WornAt, wantText } from "../../shared/wanted.ts";

// The end of an episode: somebody says they're done, the credits roll, and then everyone's asked what they'd like added from it.

export const creditsPath = (t: { id: string }, episode: number | null) => `/credits/${t.id}${episode ? `/${episode}` : ""}`;

/** How an episode ends. One tap speaks for a home, and it ends their chat, so it asks first: their TV may not be at the end yet. */
export function RollCredits({ t, episode }: { t: Title; episode: number | null }) {
  const { act } = useApp();
  const roll = async () => (await act("/talk/seen", { title: t.id, episode })) && go(creditsPath(t, episode));
  return <Sure main ask="Roll credits" warn={`Wait until your TV gets to the end. This ends the chat for your home, and shows everything anyone said and guessed during ${thing(t, episode)}.`} yes="Roll credits" no="Not yet" onYes={() => void roll()} />;
}

/** `/credits/:title/:episode` */
export function Credits({ id, episode }: { id: string; episode?: string }) {
  const n = episode === undefined ? null : Number(episode) || null;
  const talk = useTalk(id, n);
  const [over, setOver] = useState(false);
  if (talk === "gone") return <Page><Back title="Nothing to show here" /><main><p>These credits aren't here anymore.</p></main></Page>;
  if (!talk) return <Page><Back title="Credits" /><main><p className="wait">Loading</p></main></Page>;
  if (!talk.done) {
    return (
      <Page of={talk.title}>
        <Back title={`Finish ${thing(talk.title, n)} first`} />
        <main>
          <p>The credits roll once you've seen it.</p>
          <A href={talkPath(talk.title, n)} className="btn main">Go to {thing(talk.title, n)}</A>
        </main>
      </Page>
    );
  }
  return over ? <After talk={talk} /> : <Rolling talk={talk} done={() => setOver(true)} />;
}

function Rolling({ talk, done }: { talk: Talk; done: () => void }) {
  const { s, me, name, person } = useApp();
  const { title: t, episode } = talk;
  const who = useMemo(() => cast(talk.lines, me.id).flatMap((id) => person(id) ?? []), [talk.lines, me.id, person]);
  const awards = useMemo(() => credits(talk.lines, clockText), [talk.lines]);
  return (
    <Page of={t} bare>
      <div className="credits">
        <div className="sides" aria-hidden="true">
          {who.map((p, i) => (
            <span key={p.id} className={`side-${i % 2 ? "right" : "left"} at-${Math.min(i, 7)}`}><Box of={p} size="min(3.5rem, 17vw)" /></span>
          ))}
        </div>
        {/* It's over when the words have gone by, not when a box has faded in. */}
        <div className="roll" onAnimationEnd={(e) => e.target === e.currentTarget && done()}>
          <h1>{t.name}</h1>
          {episode && <h2>Episode {episode}</h2>}
          {awards.map((a) => (
            <p key={a.head}>
              <span>{a.head}</span>
              {a.who.length > 0 && <b>{listText(a.who.map(name))}</b>}
              <span className={a.who.length ? undefined : "b"}>{a.detail}</span>
            </p>
          ))}
          <p>
            <span>Starring</span>
            {who.map((p) => <b key={p.id}>{p.id === s.me.id ? "You" : p.name}</b>)}
          </p>
          <h2>The end</h2>
        </div>
        <button type="button" className="btn small skip" onClick={done}>Skip</button>
      </div>
    </Page>
  );
}

/** What's asked once they've rolled, while the show is the one that's on: there's nothing to add to anything else. */
function After({ talk }: { talk: Talk }) {
  const { s, person } = useApp();
  const { title: t, episode } = talk;
  const asking = !!episode && !!s.wants.drawer && s.wants.show === t.id && !s.visit;
  const ideas = s.wants.list.filter((x) => x.title === t.id && x.episode === episode);
  return (
    <Page of={t}>
      <Back title="The end" />
      <main>
        {asking && (
          <section className="stack">
            <h2>What cosmetics would you like to see added from episode {episode}?</h2>
            {ideas.map((x) => <Bubble key={x.id} x={x} by={person(x.by) ?? NOBODY} />)}
            <Suggest t={t} episode={episode} />
          </section>
        )}
        <A href={talkPath(t, episode)} className="btn">What everyone said</A>
        <A href="/" className="link">Back to Now</A>
      </main>
    </Page>
  );
}

/** A suggestion, said by whoever made it. Tapping it says you want it too, and your box joins the others in it. */
function Bubble({ x, by }: { x: Wanted; by: Parameters<typeof Box>[0]["of"] }) {
  const { me, act, busy, name, person } = useApp();
  const mine = x.by === me.id, wanted = x.too.includes(me.id);
  const others = x.too.flatMap((id) => person(id) ?? []);
  return (
    <div className="idea">
      <Box of={by} size="min(3.5rem, 17vw)" />
      <button type="button" className="bubble" aria-pressed={mine ? undefined : wanted} disabled={busy || mine} onClick={() => void act(`/wanted/${x.id}/too`, { want: !wanted })}>
        {/* The tail curves down to the mouth of whoever's saying it. */}
        <svg className="tail" viewBox="0 0 16 20" aria-hidden="true"><path d="M16 0C16 10 10 17 0 20C7 21 13 19 16 16Z" /></svg>
        <span>
          <span className="off">{name(x.by)} suggested </span>
          {x.words}
        </span>
        {others.length > 0 && (
          <span className="wanting" role="img" aria-label={wantText(x.too.map(name))}>
            {others.map((p) => <Box key={p.id} of={p} size="1.7rem" />)}
          </span>
        )}
      </button>
    </div>
  );
}

function Suggest({ t, episode }: { t: Title; episode: number }) {
  const { act, busy, say } = useApp();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState("");
  const [place, setPlace] = useState<WornAt | null>(null);
  if (!open) return <button type="button" className="btn main" onClick={() => setOpen(true)}>Suggest something</button>;
  const save = async () => {
    if (!(await act("/wanted", { words, place, title: t.id, episode }))) return;
    say("Suggested.");
    setOpen(false);
    setWords("");
    setPlace(null);
  };
  return (
    <div className="note stack">
      <Field label="What should it be?">{(id) => <textarea id={id} rows={2} maxLength={MOST_WANTED_WORDS} value={words} onChange={(e) => setWords(e.target.value)} placeholder="e.g. The captain's hat" />}</Field>
      <Choice small label="Where does it go?" value={place} options={PLACES.map(([id, label]) => [id, label])} onPick={setPlace} />
      <button type="button" className="btn main" disabled={busy || !words.trim() || !place} onClick={() => void save()}>Suggest it</button>
      <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}
