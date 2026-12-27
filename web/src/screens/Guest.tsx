import { type FormEvent, useCallback, useEffect, useState } from "react";
import { api, messageOf } from "../api.ts";
import { useApp } from "../app.tsx";
import type { Dressed } from "../parts.ts";
import { Box } from "../popcorn.tsx";
import { A, go } from "../route.tsx";
import { talkPath } from "../saying.tsx";
import { Facts, Field, ICONS, LOGO, Name, Page, Poster, Sure, Thumb, Ticket, kindText, title } from "../ui.tsx";
import { PickWith } from "../you.tsx";
import { Carton, Out } from "./Join.tsx";
import { Mark, Prompt } from "../prompt.tsx";
import { moodFor } from "./Now.tsx";
import { togetherText } from "./Together.tsx";
import type { GuestView, Person, Visit } from "../../../shared/types.ts";
import { addDays, dayText, timeText } from "../../../shared/rules.ts";

// What someone sees who comes for one night without being in the group: the link they were sent, and then that night. Everything else in the app
// is for the group (server/src/guests.ts).

const when = ({ night: { on, at } }: Visit, today: string) => `${dayText(on, today)} at ${timeText(at)}`;
/** The same moment on this phone's clock, when it's in another time zone than the group. */
function whenHere({ night, startsAt }: Visit): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const d = new Date(startsAt);
  const on = dayOf(d), at = `${two(d.getHours())}:${two(d.getMinutes())}`;
  if (on === night.on) return at === night.at ? "" : `${timeText(at)} where you are`;
  return `${dayText(on, dayOf(new Date()))} at ${timeText(at)} where you are`;
}
const SignIn = () => <A href="/" className="btn">Sign in, if you're in the group</A>;

/** `/guest/<code>`, the link to a night. A name is all it takes, and a phone that's been a guest before is asked if it's the same person. */
export function Invited({ code }: { code: string }) {
  const at = `/guest/${encodeURIComponent(code)}`;
  const [view, setView] = useState<GuestView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [beside, setBeside] = useState<string | null>();
  const [other, setOther] = useState(false);
  const load = useCallback(async () => {
    const v = await api<GuestView>("GET", at);
    // In already, or in the group.
    if (v.state === "in") go("/", true);
    else setView(v);
  }, [at]);
  useEffect(() => void load().catch((e) => setError(messageOf(e))), [load]);
  if (!view) {
    if (!error) return <Page><main><p className="wait">Loading</p></main></Page>;
    return <Carton name="Popcornheads" sub={ONE}><p className="bad" role="alert">{error}</p><SignIn /></Carton>;
  }
  if (view.state !== "open") {
    return (
      <Carton name={view.group} sub={ONE}>
        <h2>That night is over</h2>
        <p>This link only worked for the night it was for. To watch together again, ask someone in the group for a new one.</p>
        <SignIn />
      </Carton>
    );
  }
  const { visit, today, people } = view;
  const { title: t, night } = visit;
  const back = other ? null : view.back;
  const join = async (e: FormEvent) => {
    e.preventDefault();
    // Not guessed, for the same reason as when joining the group (Join.tsx): it decides whose TV theirs is.
    if (beside === undefined) return setError("Say who watches on your TV first.");
    setBusy(true);
    setError("");
    try {
      await api("POST", at, { with: beside, ...(back ? { again: true } : { name }) });
      return go(back ? "/" : "/box?new", true);
    } catch (x) {
      setError(messageOf(x));
      await load().catch(() => {});
    }
    setBusy(false);
  };
  const isGuest = (p: { id: string }) => night.guests.some((g) => g.id === p.id);
  const coming = people.filter((p) => night.answers[p.id] !== false);
  return (
    <Carton name={view.group} sub="You're invited for one night.">
      <div className="guest">
        <Thumb t={t} size="s" />
        <div className="tight"><h2>{t.name}</h2>{kindText(t) && <span className="b">{kindText(t)}</span>}</div>
      </div>
      <Facts rows={[["When", <span className="lines"><span>{when(visit, today)}</span>{whenHere(visit) && <span>{whenHere(visit)}</span>}</span>], ["What", night.what], ["Where", t.whereOn && `On ${t.whereOn}`]]} />
      <div className="stack" style={{ gap: "0.5rem" }}>
        <span className="b">Who's coming</span>
        <Coming people={coming} can={(p) => isGuest(p) || night.answers[p.id]} size="3.25rem" />
      </div>
      <form className="stack" style={{ gap: "1.75rem" }} onSubmit={join}>
        {!back && <Field label="Your name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" maxLength={30} autoComplete="given-name" required />}</Field>}
        <PickWith value={beside} others={people} onPick={setBeside} hint="Pick anyone who will be watching on the same TV." />
        <div className="stack">
          {error && <p className="bad" role="alert">{error}</p>}
          {back ? (
            <>
              <button className="btn main tall" disabled={busy} style={{ gap: "0.75rem" }}><Box of={back} size="2rem" />Join as {back.name}</button>
              <button type="button" className="link" style={{ alignSelf: "center" }} onClick={() => (setOther(true), setError(""))}>I'm not {back.name}</button>
            </>
          ) : (
            <>
              <button className="btn main tall" disabled={busy}>Join for the night</button>
              <p style={{ textAlign: "center" }}>You don't need an account or an email.</p>
            </>
          )}
        </div>
      </form>
    </Carton>
  );
}
const ONE = "Guests are invited for one night at a time.";

type Shown = Dressed & Pick<Person, "id" | "name">;
/** Everyone's answers, like the ones on a ticket, with `you` as "You". A guest has no answer to give: they're in, or they aren't here. */
const Coming = ({ people, can, size, you }: { people: Shown[]; can: (p: Shown) => boolean | undefined; size: string; you?: string }) => (
  <div className="people">
    {people.map((p) => (
      <div key={p.id}>
        <Box of={p} mood={moodFor(can(p))} size={`min(100%, ${size})`} />
        <span className="b">{p.id === you ? "You" : p.name}</span>
        <span className="w">{can(p) === undefined ? "No answer" : can(p) ? "In" : "Can't"}</span>
      </div>
    ))}
  </div>
);

/** The first screen for a guest, in place of Now: their night, and what was said during it once it's over. */
export function Guest() {
  const { s, name, say, refresh } = useApp();
  const visit = s.visit!;
  const { title: t, night: n } = visit;
  const there = [...s.people, ...s.guests];
  const isGuest = (p: { id: string }) => s.guests.some((g) => g.id === p.id);
  const can = (p: { id: string }) => isGuest(p) || n.answers[p.id];
  const over = n.begun && !s.together;
  const cantCome = async () => {
    try {
      await api("POST", "/cant-come");
      say("Everyone in the group has been told. If you can make it after all, open the same link again.");
    } catch (e) {
      say(messageOf(e));
    }
    await refresh();
  };
  return (
    <Page lay="now" of={t}>
      <header className="home">
        <img className="logo" src={LOGO} alt="" />
        <Name as="h1" most={1.9}>{s.group.name}</Name>
      </header>
      <Poster t={t}>
        <div className="seats">{there.map((p) => <span key={p.id}><Box of={p} mood={moodFor(can(p))} size="100%" /></span>)}</div>
      </Poster>
      <main>
        <div className="stack">
          <div className="tight">
            <span className="b">{over ? "You were a guest for" : "You're a guest for"}</span>
            <Name most={2.2} first>{t.name}</Name>
          </div>
          <div className="lines">
            {kindText(t) && <span className="b">{kindText(t)}</span>}
            {t.whereOn && <span>On {t.whereOn}</span>}
          </div>
        </div>
        <div className="rest">
          {s.together && <Prompt href="/together" left={<Mark d={ICONS.play} />} {...togetherText(s.together, name)} />}
          {s.talked.map((x) => (
            <Prompt key={x.episode} href={talkPath(t, x.episode)} left={<Mark d={ICONS.talk} />} head={`What everyone said${x.episode ? ` in episode ${x.episode}` : ""}`} text={x.done ? undefined : "It shows up at the right minute as you watch"} />
          ))}
          <Ticket
            stub={
              <div className="tight">
                <span className="b">{over ? "You were in for" : "You're in for"}</span>
                <h2 className="huge">{n.on === s.today ? "Tonight" : dayText(n.on, s.today)}</h2>
                <div className="split">
                  <span className="h" style={{ fontSize: "1.45rem" }}>{timeText(n.at)}</span>
                  {n.what && <span>{n.what}</span>}
                </div>
                {whenHere(visit) && <span>{whenHere(visit)}</span>}
              </div>
            }
          >
            <Coming people={there} can={can} size="4rem" you={s.me.id} />
            {over ? <p>You can open this through {dayText(addDays(n.on, 1), s.today)}.</p> : !s.together && <p>{t.kind === "game" ? "This link only works for that night." : "On the night, open the same link again. You'll press play when everyone else does, and you can talk while it's on."}</p>}
          </Ticket>
          <div className="stack">
            <A href="/box" className="link">Change your box</A>
            {!n.begun && <Sure ask="I can't make it" warn={`Everyone in the group gets a message that you can't make ${title(t)}.`} yes="I can't make it" no="I'm still coming" onYes={() => void cantCome()} />}
          </div>
        </div>
      </main>
    </Page>
  );
}

/** For a guest whose night is over, or who isn't coming to it anymore. Their phone is still known, for the next link. */
export function NoNight({ onIn }: { onIn: () => unknown }) {
  const [signing, setSigning] = useState(false);
  if (signing) return <Out onIn={onIn} />;
  return (
    <Carton name="Popcornheads" sub={ONE}>
      <h2>You don't have a night coming up</h2>
      <p>To watch together again, ask someone in the group for a new link.</p>
      <button className="btn" onClick={() => setSigning(true)}>Sign in, if you're in the group</button>
    </Carton>
  );
}
