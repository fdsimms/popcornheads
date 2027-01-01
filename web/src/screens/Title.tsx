import { type ReactNode, useEffect, useState } from "react";
import { WhatAbout } from "../about.tsx";
import { api } from "../api.ts";
import { useApp } from "../app.tsx";
import { askPath, canAsk, questionPath, titleIn } from "../asking.tsx";
import { Decorates } from "../decorated.tsx";
import { Have, useMissing, useNamed } from "../have.tsx";
import { LoudEpisodes } from "../loud.tsx";
import { Closes, titlePath } from "../opening.tsx";
import { Mark, Prompt } from "../prompt.tsx";
import { A, DEMO, go } from "../route.tsx";
import { talkPath } from "../saying.tsx";
import { Does, Rows, Said } from "../settingsParts.tsx";
import { Speech } from "../speech.tsx";
import { Favorites, Line, Standing, Thoughts, type Writing } from "../thoughts.tsx";
import { AboutRow, CopyRow, Counts, Goes, Says, SeasonRow, SureRow, WhereRow } from "../titleRows.tsx";
import { Facts, Field, ICONS, Icon, Meter, Name, Page, Poster, Sure, kindText, lengthText, title } from "../ui.tsx";
import { closesText, didWin, dueOn, lockedText } from "../../../shared/questions.ts";
import { HowFar, Once } from "./Now.tsx";
import { backText, comingMonths, copiesText, dayText, dustyWeeks, hoursText, listText, monthText, nightFor, runtimeText } from "../../../shared/rules.ts";
import type { Loud, Past, ShowMore, Title as OneTitle } from "../../../shared/types.ts";

/**
 * `/title/:id`: everything about one show, game or movie, opened from its card. It's one page that fills in as they go: an idea, then what's on, then
 * what they've finished, with what everyone thought first (the owner's choice, 28 December 2026, over a ticket for each night and over how loud each
 * episode got first). `back` is where it goes back to, when that isn't the list it's on. It never says anything about how anyone voted.
 */
export function Title({ id, back }: { id: string; back: string | null }) {
  const { s } = useApp();
  const [writing, write] = useState<Writing>(null);
  const t = titleIn(s, id) ?? (s.round?.picked?.id === id ? s.round.picked : undefined);
  const past = s.history.find((p) => p.title.id === id), on = !!t && s.now?.id === t.id, aside = s.aside.some((x) => x.id === id);
  const home = back ?? (past ? "/history" : on || aside ? "/" : "/shelf");
  if (!t) {
    return (
      <Page>
        <header className="top"><div className="bar"><A href={back ?? "/"} className="link">Back</A></div><h1>This isn't here anymore</h1></header>
        <main><p>Somebody may have removed it.</p></main>
      </Page>
    );
  }
  // Whatever is opened from here comes back here, and then to where this was opened from.
  const here = titlePath(t, back ?? undefined);
  return (
    <Page of={t} lay="show">
      <Poster t={t} beside>
        <Closes t={t} to={home} className="btn round leaves" aria-label="Back"><Icon d={ICONS.back} /></Closes>
        <Decorates t={t} back={here} swaps={!!t.wide && !!t.art} />
      </Poster>
      <main className="titled">
        {past && <Standing p={past} change={() => write("rating")} />}
        <header className="tight">
          <Name as="h1" most={3} first>{t.name}</Name>
          {kindText(t) && <span className="b">{kindText(t)}</span>}
        </header>
        {past ? <Finished p={past} here={here} writing={writing} write={write} /> : on || aside ? <Going t={t} here={here} aside={aside} /> : <Waiting t={t} />}
      </main>
    </Page>
  );
}

/** What isn't in what every phone has already, asked for when the page opens and again when any of `when` changes. Fine without: the page says less. */
function useAsked<T>(path: string | null, ...when: unknown[]): T | null {
  const [got, setGot] = useState<T | null>(null);
  useEffect(() => {
    if (!path) return;
    let current = true;
    api<T>("GET", path).then((x) => current && setGot(x), () => {});
    return () => {
      current = false;
    };
  }, [path, ...when]);
  return got;
}
/** What TVmaze has about it, and what to call an episode: only its number, unless you've seen it. */
function useMore(t: OneTitle) {
  const { s } = useApp();
  const seen = s.talked.filter((x) => x.title === t.id && x.done).length, others = [s.now, ...s.aside, ...s.shelf, ...s.history.map((p) => p.title)].map((x) => x?.id).join();
  const more = useAsked<ShowMore>(t.kind === "show" && t.hasAbout ? `/titles/${t.id}/more` : null, t.watched, t.season, seen, others);
  return { more, nameOf: (n: number) => more?.episodes.find((e) => e.number === n)?.name || `Episode ${n}` };
}

/** For a row of facts. */
const episodeLength = (more: ShowMore | null | undefined) => more?.minutes && `About ${runtimeText(more.minutes / 60)}`;

const Part = ({ head, children }: { head: string; children: ReactNode }) => <section className="stack"><h2>{head}</h2>{children}</section>;

/** Whose idea it was, for a row of facts. */
function useFrom() {
  const { s, name } = useApp();
  return (t: OneTitle) => (t.addedBy === s.me.id ? "You" : t.addedBy ? name(t.addedBy) : null);
}
/** Questions about it: how many are waiting for a guess, or how it went. Nothing when nobody has asked any. */
function useAboutQuestions(t: OneTitle, back: string) {
  const { s, me } = useApp();
  const all = s.questions.filter((q) => q.title === t.id), waiting = all.filter((q) => dueOn(q, me.id, t.watched, null) === "guess").length;
  const told = all.flatMap((q) => didWin(q, me.id) ?? []);
  if (!all.length && !s.later.some((x) => x.title === t.id)) return null;
  return { href: `/questions/${t.id}${back}`, head: "Questions and guesses", text: waiting ? `${waiting} to guess on` : told.length ? `You won ${told.filter(Boolean).length} of ${told.length}` : undefined };
}
function AboutQuestions({ t, back }: { t: OneTitle; back: string }) {
  const about = useAboutQuestions(t, back);
  return about && <Prompt {...about} left={<Mark d={ICONS.ask} />} />;
}

/**
 * A show's questions, as one list on a card. Each row's words say when everyone finds out. The one list is the owner's choice (30 December 2026, over a heading each for
 * every episode and the whole season, over those two under one heading, and over one row that opens the Questions page).
 */
function ShowQuestions({ t, back, here }: { t: OneTitle; back: string; here: string }) {
  const { s } = useApp();
  const all = s.questions.filter((q) => q.title === t.id), ask = canAsk(s, t), on = !!t.weekly?.asks.length, about = useAboutQuestions(t, back);
  const row = (q: (typeof all)[number]) => {
    const now = q.answered ? "See what happened" : q.locked ? lockedText(q) : closesText(t.kind, q.locks);
    return <Goes key={q.id} to={questionPath(q, here)} mark={q.prize ? ICONS.star : ICONS.ask} head={q.words} now={q.season ? ["The whole season", now] : now} />;
  };
  // The ones that ask themselves are all behind one row, or there'd be more of them every episode.
  const once = all.filter((q) => !q.season && !q.weekly && !q.answered), season = all.filter((q) => q.season);
  return (
    <Part head="Questions">
      <Rows>
        {about && <Goes to={about.href} mark={ICONS.ask} head={about.head} now={about.text} />}
        <Goes to={`/weekly/${t.id}${back}`} mark={ICONS.now} head="Episode questions" now={on ? "On" : "Ask before every episode"} />
        {once.map(row)}
        {season.map(row)}
        {ask && <Goes to={askPath(t, { back: here })} mark={ICONS.plus} head="Ask about one episode" />}
        {ask && <Goes to={askPath(t, { season: "", back: here })} mark={ICONS.plus} head="Ask about the season" />}
      </Rows>
    </Part>
  );
}

// ===== An idea =====

function Waiting({ t }: { t: OneTitle }) {
  const { s, act, busy, me, name, person } = useApp();
  const missing = useMissing()(t), from = useFrom()(t), { more } = useMore(t);
  const [open, setOpen] = useState(false), [saying, setSaying] = useState(false);
  const adder = person(t.addedBy), night = nightFor(s.coming, t.id), waiting = dustyWeeks(t, s.today), mine = t.addedBy === me.id;
  // Picked, and waiting for what's on to end. The vote decided that, so it isn't an idea anyone can take back.
  const idea = s.shelf.some((x) => x.id === t.id) && !night;
  const why = (words: string) => act(`/titles/${t.id}/why`, { why: words });
  return (
    <>
      {adder && (t.why || mine) && (
        <div className="tight">
          {t.why && !saying && <Speech who={adder}><span className="b">{mine ? "Your reason" : `${name(adder.id)}'s reason`}</span><span>{t.why}</span></Speech>}
          {mine && (saying
            ? <Line label="Why this one?" value={t.why ?? ""} example="e.g. It's only six episodes" save={why} close={() => setSaying(false)} />
            : <button className={t.why ? "link" : "btn"} onClick={() => setSaying(true)}>{t.why ? "Change what you said" : "Say why you added this"}</button>)}
        </div>
      )}
      {t.hasAbout && <Part head="Description"><WhatAbout key={t.season} t={t} /></Part>}
      {t.kind === "game" && <Part head="Who has a copy"><Have t={t} /></Part>}
      <Part head="Details">
        <Facts
          rows={[
            ["Out", t.notOut && <span className="b">{t.notOut.on ? dayText(t.notOut.on, s.today) : "No date"}</span>],
            ["Episodes", t.kind === "show" && t.episodes],
            ["Each one", episodeLength(more)],
            ["Length", lengthText(t)],
            ["To beat", t.hours !== null && `About ${hoursText(t.hours)}`],
            ["On", t.whereOn],
            ["Set for", night && <span className="b">{dayText(night.on, s.today)}</span>],
            ["Added", dayText(t.addedOn, s.today)],
            ["From", from],
            ["Waiting", waiting !== null && `${waiting} weeks`],
            ["", missing && <span className="b">{missing}</span>],
          ]}
        />
      </Part>
      {idea && (
        <div className="stack">
          {!t.notOut && <Sure ask="Start without a vote" warn={`${t.name} goes on Now, and nobody votes.${s.now ? ` ${s.now.name} stays on, further down Now.` : ""}`} yes="Start" no="Not now" onYes={() => void act(`/titles/${t.id}/start`)} />}
          <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Edit"}</button>
          {open && (
            <Rows>
              {t.kind === "show" && <SeasonRow t={t} more={more} idea={idea} />}
              {t.kind !== "game" && <WhereRow t={t} />}
              <Does head={t.notOut ? "Mark as out" : "Mark as not out"} icon={t.notOut ? ICONS.check : ICONS.moon} disabled={busy} onClick={() => void act(`/titles/${t.id}/out`, { out: !!t.notOut })} />
              {s.keeper && !DEMO && t.kind === "show" && <div><A href={`/drawings/${t.id}`}><Said head="See the art checklist" /><Icon d={ICONS.next} size={20} /></A></div>}
              {(mine || t.addedBy === null) && <SureRow ask="Remove" warn={`${t.name} comes off the shelf for everyone.`} yes="Remove" no="Keep" onYes={async () => { if (await act(`/titles/${t.id}/remove`)) go("/shelf"); }} />}
            </Rows>
          )}
        </div>
      )}
    </>
  );
}

// ===== What's on =====

/** For when a season's length is unknown or wrong, or they watch more or fewer at a time, or stop. */
function Going({ t, here, aside }: { t: OneTitle; here: string; aside: boolean }) {
  const { s, act } = useApp();
  const { more, nameOf } = useMore(t), from = useFrom()(t), people = useNamed();
  const back = `?${new URLSearchParams({ back: here })}`, game = t.kind === "game";
  // A movie or anything else that's one night is stopped from Now, where it's also finished.
  const once = t.kind === "movie" || t.kind === "other";
  const copies = game ? copiesText(t.copies, people) : [];
  const asked = s.questions.some((q) => q.title === t.id) || s.later.some((x) => x.title === t.id), ask = canAsk(s, t);
  const stop = <SureRow {...stopping(t)} onYes={async () => { if (await act(aside ? `/titles/${t.id}/stop` : "/finish", aside ? {} : { quit: true, title: t.id })) go("/"); }} />;
  return (
    <>
      {aside && <Aside t={t} />}
      {!once && (
        <div className="stack" style={{ gap: "0.5rem" }}>
          <span className="b">{game ? (t.watched === 1 ? "1 session so far" : `${t.watched} sessions so far`) : t.episodes ? `${t.watched} of ${t.episodes} episodes` : t.watched === 1 ? "1 episode so far" : `${t.watched} episodes so far`}</span>
          {t.episodes ? <Meter done={t.watched} of={t.episodes} aria-hidden /> : null}
        </div>
      )}
      {t.kind === "show" && <Episodes key={t.watched} t={t} nameOf={nameOf} back={back} aside={aside} />}
      {t.kind !== "show" && s.talked.some((x) => x.title === t.id) && <Prompt href={`/talk/${t.id}${back}`} left={<Mark d={ICONS.talk} />} head="What everyone said" />}
      {t.kind === "show" ? <ShowQuestions t={t} back={back} here={here} /> : (asked || ask) && (
        <Part head="Questions">
          <div className="prompts">
            <AboutQuestions t={t} back={back} />
            {!asked && ask && <Prompt href={askPath(t, { prize: "", back: here })} left={<Mark d={ICONS.plus} />} head="Ask everyone a question" />}
          </div>
        </Part>
      )}
      <Part head="Details">
        <Rows>
          {game ? <CopyRow t={t} /> : <WhereRow t={t} />}
          {copies.length > 0 && <Says head="Copies" now={copies} />}
          {episodeLength(more) && <Says head="Episodes" now={`${episodeLength(more)} each`} />}
          {t.hours !== null && <Says head="To beat" now={`About ${hoursText(t.hours)}`} />}
          {from && <Says head="Idea from" now={from} />}
          {t.hasAbout && <AboutRow t={t} />}
        </Rows>
      </Part>
      {!once && (
        <Part head="Settings">
          {t.kind === "show" && (
            <Rows>
              <SeasonRow t={t} more={more} idea={false} />
              <Counts head="Episodes each time" value={t.perNight} min={1} max={10} path={`/titles/${t.id}/edit`} body={(perNight) => ({ perNight })} />
              <Counts head="Episodes in the season" value={t.episodes} from={t.watched} min={Math.max(1, t.watched)} max={200} path={`/titles/${t.id}/edit`} body={(episodes) => ({ episodes })} />
            </Rows>
          )}
          <Rows>
            {!t.hiatus && <SureRow ask="Take a break" warn={`For when there are no new episodes for a while. ${t.name} moves to On hiatus${s.coming.some((n) => n.of.id === t.id && !n.instead) ? ", and its dates are called off" : ""}.`} yes="Take a break" no="Keep going" onYes={() => void act("/break", { title: t.id })} />}
            {stop}
          </Rows>
        </Part>
      )}
      {once && aside && <Rows>{stop}</Rows>}
    </>
  );
}

/** For one that's on and isn't pinned to the top. */
function Aside({ t }: { t: OneTitle }) {
  const { s, act, busy } = useApp();
  const [open, setOpen] = useState(false);
  const once = t.kind === "movie" || t.kind === "other";
  return (
    <div className="stack">
      <button className="btn main" disabled={busy} onClick={async () => { if (await act(`/titles/${t.id}/start`)) go("/"); }}>Pin to top</button>
      <A href={`/nights?for=${t.id}`} className="btn">Pick dates</A>
      {open ? (once ? <Once t={t} asking={false} close={() => setOpen(false)} /> : <HowFar key={t.watched} t={t} asking={false} close={() => setOpen(false)} />)
        : <button className="btn" onClick={() => setOpen(true)}>{once ? "Finish" : "Update progress"}</button>}
      {t.back?.length === 10 ? <span className="b">{backText(t.back, s.today)}</span> : <Field label={`When does ${t.name} come back?`} optional>
        {(id) => (
          <select id={id} value={t.back ?? ""} onChange={(e) => void act(`/titles/${t.id}/back`, { month: e.target.value || null })}>
            <option value="">Pick a month</option>
            {comingMonths(s.today).map((m) => <option key={m} value={m}>{monthText(m)}</option>)}
          </select>
        )}
      </Field>}
    </div>
  );
}

/** Which episodes there are, how each one can be read back, and which are next. A long season is cut to around where they are. */
const LONG = 12;
function Episodes({ t, nameOf, back, aside }: { t: OneTitle; nameOf: (n: number) => string; back: string; aside: boolean }) {
  const { s } = useApp();
  const last = t.episodes ?? t.watched + t.perNight, night = s.coming.find((n) => n.of.id === t.id && !n.instead && n.on >= s.today), next = night ? dayText(night.on, s.today) : null;
  const [all, setAll] = useState(last <= LONG);
  if (last < 1) return null;
  const from = all ? 1 : Math.max(1, t.watched - 4), to = all ? last : Math.min(last, t.watched + 4);
  const list = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <Part head="Episodes">
      <ol className="eps">
        {list.map((n) => {
          const talk = s.talked.find((x) => x.title === t.id && x.episode === n), called = nameOf(n), behind = n <= t.watched && talk && !talk.done;
          return (
            <li key={n}>
              <div className={n > t.watched ? "ahead" : ""}>
                <b className="h">{n}</b>
                <span className="b">{called}</span>
                {behind ? <A href={`${talkPath(t, n)}${back}`} className="link">Catch up</A>
                  : talk ? <A href={`${talkPath(t, n)}${back}`} className="btn round" aria-label={`Read back episode ${n}`}><Icon d={ICONS.talk} size={22} /></A>
                  : next && n > t.watched && n <= t.watched + t.perNight && <span>{next}</span>}
              </div>
            </li>
          );
        })}
      </ol>
      {!all && <button className="link" onClick={() => setAll(true)}>Show all {last} episodes</button>}
      {t.hasAbout && t.watched < last && <span>You see an episode's name once you've watched it.</span>}
    </Part>
  );
}

/** What stopping it says, here and on Now. */
export const stopping = (t: OneTitle) => ({
  ask: t.kind === "game" ? "Stop playing this" : t.kind === "show" ? "Stop watching this" : "Stop this",
  warn: `${t.name} moves to History as something you stopped partway through.`, yes: "Stop", no: "Keep going",
});

// ===== Finished =====

function Finished({ p, here, writing, write }: { p: Past; here: string; writing: Writing; write: (w: Writing) => void }) {
  const { s, act, me, name } = useApp();
  const t = p.title, back = `?${new URLSearchParams({ back: here })}`, from = useFrom()(t);
  const { more, nameOf } = useMore(t);
  const talks = s.talked.filter((x) => x.title === t.id), asked = s.questions.filter((q) => q.title === t.id), seen = talks.filter((x) => x.done && x.episode !== null).length;
  const loud = useAsked<Loud[]>(seen > 2 ? `/titles/${t.id}/loud` : null, seen);
  const lost = [title(t), "everyone's ratings of it", ...(Object.keys(p.lines ?? {}).length ? ["what they thought of it"] : []), ...(talks.length ? ["what everyone said during it"] : []), ...(asked.length ? ["everyone's guesses about it"] : []), ...(p.scene ? ["the scene saved with it"] : []), ...([...s.wants.list, ...s.wants.later].some((x) => x.title === t.id) ? ["what people suggested to wear from it"] : [])];
  return (
    <>
      <Thoughts p={p} writing={writing} write={write} />
      <Favorites key={`${me.id in p.ratings}`} p={p} nameOf={nameOf} />
      {loud && <LoudEpisodes p={p} loud={loud} nameOf={nameOf} back={here} />}
      {(talks.length > 0 || asked.length > 0 || p.scene || s.later.some((x) => x.title === t.id)) && (
        <Part head={t.kind === "game" ? "While you played" : "While you watched"}>
          <div className="prompts">
            {talks.length > 0 && <Prompt href={`/talk/${t.id}${back}`} left={<Mark d={ICONS.talk} />} head="What everyone said" text={talks[0].episode === null ? undefined : talks.length === 1 ? "1 episode" : `${talks.length} episodes`} />}
            <AboutQuestions t={t} back={back} />
            {p.scene && <Prompt href={`/scene/${t.id}${back}`} left={<Mark d={ICONS.play} />} head="Visit the scene" />}
          </div>
        </Part>
      )}
      {!!more?.seasons.length && <Part head="More seasons">{more.seasons.map((x) => <Season key={x.number} t={t} x={x} here={here} />)}</Part>}
      <Part head="Details">
        {t.hasAbout && <WhatAbout t={t} />}
        <Facts
          rows={[
            [p.quit ? "Stopped" : "Finished", p.finishedOn && dayText(p.finishedOn, s.today)],
            ["On", t.whereOn],
            ["Episodes", t.kind === "show" && (p.quit && t.episodes ? `${t.watched} of ${t.episodes}` : t.episodes)],
            ["Each one", episodeLength(more)],
            ["Came out", more?.startOn && dayText(more.startOn.slice(0, 7), s.today)],
            // What was only put in History was never an idea.
            ["Idea from", p.finishedOn && from],
            ["Without", p.missed.length > 0 && listText(p.missed.map((id) => (id === me.id ? "you" : name(id))))],
          ]}
        />
      </Part>
      {p.putBack && (
        <Sure
          ask="Put back on Now" yes="Put back" no="Keep in History"
          warn={`${t.name} goes back on Now${t.kind === "show" ? `, at episode ${p.putBack.watched + 1}` : ""}. Ratings are kept. You'll have to set the next date again.${p.putBack.next ? ` ${p.putBack.next} waits until you've finished this.` : ""}`}
          onYes={async () => { if (await act(`/past/${t.id}/back`)) go("/"); }}
        />
      )}
      <Sure
        ask="Remove from History" yes="Remove" no="Keep"
        warn={`This deletes ${listText(lost)}.${asked.some((q) => q.prize) ? " Prizes people have won stay theirs." : ""} It can't be undone.`}
        onYes={async () => { if (await act(`/past/${t.id}/remove`)) go("/history"); }}
      />
    </>
  );
}

/** Another season of the same show. What happens in it isn't here, only what to call it and how long it is. */
function Season({ t, x, here }: { t: OneTitle; x: ShowMore["seasons"][number]; here: string }) {
  const { s, act, busy } = useApp();
  const add = (watched: boolean) => void act(`/titles/${t.id}/season`, { season: x.number, watched });
  const shelved = s.shelf.some((y) => y.id === x.id), at = s.now?.id === x.id ? "On now" : s.aside.some((y) => y.id === x.id) ? "Also on Now" : shelved ? "On the Shelf" : "In History";
  return (
    <div className="season-row">
      <span className="tight">
        <span className="b">Season {x.number}</span>
        {x.episodes && <span>{x.episodes === 1 ? "1 episode" : `${x.episodes} episodes`}</span>}
        <span>{x.out ? x.year : x.year ? `Out in ${x.year}` : "Not out"}</span>
      </span>
      {x.id ? <A href={titlePath({ id: x.id }, here)} className="btn">{at}</A> : (
        <span className="season-add">
          <button className="btn main" disabled={busy} onClick={() => add(false)}>Add to the shelf</button>
          {x.out && <button className="link" disabled={busy} onClick={() => add(true)} aria-label={`Already watched season ${x.number}`}>Already watched this</button>}
        </span>
      )}
    </div>
  );
}
