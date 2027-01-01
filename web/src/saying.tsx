import { useComings } from "./comings.ts";
import { useAttach } from "./attach.tsx";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Replying } from "./answers.tsx";
import { useApp } from "./app.tsx";
import { keepTyping, stopTyping, useKeyboard } from "./keyboard.ts";
import { useAwake, useNow } from "./live.ts";
import { A } from "./route.tsx";
import { HOW, Stage, toEnd } from "./stage.tsx";
import type { Talk } from "./talk.ts";
import type { Mood } from "../../shared/boxes.ts";
import { Field, ICONS, Icon, Name, Page } from "./ui.tsx";
import type { Person, Title } from "../../shared/types.ts";
import { MOST_SENT, tooLong } from "../../shared/links.ts";
import { AFTER, MOST_GUESS, mostWords } from "../../shared/talk.ts";
import { clockText, positionAt, readTime, typing } from "../../shared/together.ts";
import { listText } from "../../shared/rules.ts";

// Talking while something is on: the pieces that a night (Together.tsx) and watching it later by yourself (Talk.tsx) share.

/** What to call the thing in a sentence: "episode 6", or its name. */
export const thing = (t: Title, episode: number | null) => (episode ? `episode ${episode}` : t.name);
export { afterPath, talkPath } from "../../shared/talk.ts";
/** What going on to another episode does to everyone, for whoever is about to. */
export const movesAll = (next: number, ownCountdown: boolean) => `Everyone's screen moves to the start of episode ${next}. ${ownCountdown ? "Count down when everyone is ready." : "The countdown starts when everyone is ready."}`;

/** What you type to say something. Sending it leaves the keyboard up, like any chat, and so does everything else that's used while typing. */
export function Say({ talk, onFocus }: { talk: Talk; onFocus?: () => void }) {
  const [text, setText] = useState(talk.draft.current);
  const write = (words: string) => {
    talk.draft.current = words;
    setText(words);
  };
  const { about } = talk, editing = about?.how === "edit" ? about.line : null;
  const field = useRef<HTMLTextAreaElement>(null);
  // Picking something to change puts its words in here, and whatever was here before comes back after it.
  useLayoutEffect(() => {
    if (text === talk.draft.current) return;
    setText(talk.draft.current);
    requestAnimationFrame(() => field.current?.setSelectionRange(MOST_SENT, MOST_SENT));
  }, [about?.how, about?.line.id]);
  const stop = () => talk.setAbout(null);
  const sending = text.replace(/\s+/g, " ").trim();
  const long = tooLong(sending, mostWords(editing ? editing.at === AFTER : talk.done));
  const say = () => {
    if (!text.trim() || long) return;
    if (editing) {
      if (sending !== editing.words) talk.edit(editing.id, sending);
      return stop();
    }
    talk.speak(sending);
    write("");
  };
  const attach = useAttach(talk);
  const comings = useComings();
  return (
    <div ref={comings} className="say" onMouseDown={keepTyping}>
      {!editing && attach.panel}
      {about && <Replying about={about} stop={stop} />}
      <form onSubmit={(e) => (e.preventDefault(), say())}>
        {!editing && attach.buttons}
        <div className="grows" data-text={text}>
          <textarea
            ref={field} rows={1} aria-label={editing ? "Your message" : "Say something"} placeholder="Say something" autoComplete="off" enterKeyHint="send" maxLength={MOST_SENT} value={text} onFocus={onFocus} onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && about) return stop();
              // While a word is still being picked from a list, as in Japanese, Enter picks it. Safari only says so with 229.
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              say();
            }}
          />
        </div>
        {/* Never `disabled`: a second tap on it would put the keyboard away. */}
        <button className="btn main send" aria-label={editing ? "Save the change" : "Send"} aria-disabled={!text.trim() || long}><Icon d={editing ? ICONS.check : ICONS.send} size={22} /></button>
      </form>
      {long && <p className="wait" role="status">That's too long to send. Shorten it.</p>}
    </div>
  );
}

/** What's typed as a guess and not sealed, and what it's for. */
let typed = { of: "", words: "" };
const guessOn = (t: Title, episode: number | null) => `${t.id} ${episode}`;
/** The countdown takes the place of the form, so what's typed in it is sealed then. */
export function useSealTyped(t: Title, episode: number | null, talk: Talk, counting: boolean) {
  const { say } = useApp(), of = guessOn(t, episode);
  useEffect(() => {
    if (!counting || typed.of !== of || !typed.words.trim()) return;
    const { words } = typed;
    typed = { of: "", words: "" };
    void talk.send("guess", { words }).then((ok) => ok && say("Your guess is sealed."));
  }, [counting, of]);
}
/** Before it starts. Nobody sees what anyone guessed until they've seen it themselves. */
export function Guess({ t, episode, talk }: { t: Title; episode: number | null; talk: Talk }) {
  const { s, name, person } = useApp();
  const mine = talk.guesses[s.me.id], of = guessOn(t, episode);
  const [text, write] = useState(typed.of === of ? typed.words : "");
  const [open, setOpen] = useState(!!text);
  const setText = (words: string) => (write(words), void (typed = { of, words }));
  const others = talk.sealed.filter((id) => id !== s.me.id && person(id));
  const already = others.length > 0 && <p>{listText(others.map(name))} {others.length === 1 ? "has" : "have"} sealed one.</p>;
  if (mine && !open) {
    return (
      <div className="note tight">
        <span className="b">Your guess is sealed</span>
        <span>{mine}</span>
        <p>Everyone's guesses open once you've seen {thing(t, episode)}.</p>
        {already}
        <button className="link" onClick={() => (setText(mine), setOpen(true))}>Change</button>
      </div>
    );
  }
  const seal = async () => {
    if (!text.trim() || !(await talk.send("guess", { words: text }))) return;
    setOpen(false);
    setText("");
  };
  return (
    <form className="note stack" onSubmit={(e) => (e.preventDefault(), void seal())}>
      <Field label="Guess what happens" optional hint={`Nobody sees it until they've seen ${thing(t, episode)}.`}>
        {(id) => <input id={id} autoComplete="off" placeholder="e.g. The clerk did it" maxLength={MOST_GUESS} value={text} onChange={(e) => setText(e.target.value)} />}
      </Field>
      {already}
      <button className="btn" disabled={!text.trim()}>Seal</button>
    </form>
  );
}

/** For typing the time a TV shows. */
export function TimeForm({ label, hint, button, disabled, onTime, children }: { label: string; hint?: string; button: string; disabled?: boolean; onTime: (position: number) => void; children?: ReactNode }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const save = () => {
    const position = readTime(text);
    setWrong(position === null);
    if (position !== null) onTime(position);
  };
  return (
    <form className="stack" onSubmit={(e) => (e.preventDefault(), save())}>
      <Field label={label} hint={hint}>
        {(id) => <input id={id} inputMode="numeric" autoComplete="off" placeholder="e.g. 12:41" value={text} onChange={(e) => (setText(typing(e.target.value)), setWrong(false))} />}
      </Field>
      {wrong && <span className="bad" role="alert">Type the time your TV shows, e.g. 12:41.</span>}
      <div className="row">
        <button className="btn main" disabled={disabled || !text}>{button}</button>
        {children}
      </div>
    </form>
  );
}

/** Your own TV's time, which is what decides when you hear things. */
function YourTime({ talk, at, close }: { talk: Talk; at: number; close: () => void }) {
  const { me, crowd } = useApp();
  const home = talk.place!.alone ? [] : crowd.filter((p) => p.id !== me.id && p.household === me.household && p.id in talk.tvs);
  const move = (by: number) => void talk.send("place", { by });
  return (
    <div className="note stack">
      <div className="split">
        <span className="b">What does your TV say?</span>
        <span className="nudge">
          <button className="btn small" aria-label="5 seconds earlier" onClick={() => move(-5000)}>&minus;5</button>
          <span className="b">{clockText(at)}</span>
          <button className="btn small" aria-label="5 seconds later" onClick={() => move(5000)}>+5</button>
        </span>
      </div>
      <p>What the others say waits until your TV gets to the same minute.</p>
      {home.length > 0 && <p>This changes it for {listText(home.map((p) => p.name))} too, since you're watching the same TV.</p>}
      <TimeForm label="Further off? Type the time" button="Use this time" onTime={async (position) => (await talk.send("place", { position })) && close()}>
        <button type="button" className="btn" onClick={close}>Done</button>
      </TimeForm>
    </div>
  );
}

/**
 * The screen while it's on: the boxes talking, what to say, and your own TV's time. `held` is what's said about it being stopped. A phone gives
 * all of its height to what's said, so everything about the TV is behind the Your TV button (the owner's choice, 27 December 2026, over one row
 * of buttons, and over Ads are on and Pause staying beside it). A wide window has room to keep the buttons down the side.
 * Only `pause`, which stops everyone, is beside Your TV now, so it's one tap (the owner's choice, 1 January 2027, over a row of buttons above what you type, and over leaving it behind Your TV).
 */
export function Playing({ t, episode, talk, offset, back, cue, mood, word, held, stop, resume, more, pause, children }: {
  t: Title; episode: number | null; talk: Talk; offset: number; back: string;
  mood: (p: Person) => Mood;
  /** Whether to say to press play right as it starts. Not when they've just said they did. */
  cue: boolean;
  /** `at` is where your own TV is, and `now` is the server's time. */
  word: (p: Person, at: number, now: number) => string;
  held: string;
  /** What the button that stops your own TV's part says, and the one that starts it again. */
  stop: string;
  resume: string;
  /** Stops everyone. Left out when nobody else is watching. */
  pause?: () => void;
  /** The other buttons for what the TV is doing. */
  children: ReactNode;
  /** What's only needed now and then. A phone keeps it behind a button. */
  more: ReactNode;
}) {
  const { busy } = useApp();
  const place = talk.place!;
  const now = useNow(offset, place.startsAt);
  const at = positionAt(place, now);
  const [open, setOpen] = useState<"menu" | "time" | "more" | null>(null);
  const show = (what: "menu" | "time" | "more" | null) => (stopTyping(), setOpen(open === what ? null : what));
  const tv = () => show(open ? null : matchMedia("(max-width: 55.99rem)").matches ? "menu" : "time");
  const going = (going: boolean) => (setOpen(null), void talk.send("place", { going }));
  const list = useRef<HTMLDivElement>(null);
  const begun = cue && place.startsAt !== null && now - place.startsAt < 4000 && !place.position;
  // Words come at any moment, and there's no notification for them.
  useAwake(true);
  useKeyboard();
  return (
    <Page of={t} lay="talk">
      {/* What's open at the top is over what's said, so a tap on anything else closes it. */}
      <main onClick={(e) => !(e.target as Element).closest(".on, .aside, .acts") && setOpen(null)}>
        <header className="on" onMouseDown={keepTyping}>
          <A href={back} className="corner" aria-label="Back"><Icon d={ICONS.back} size={26} /></A>
          <div className="tight">
            <Name as="h1" most={1.5}>{t.name}</Name>
            {episode && <span className="b">Episode {episode}</span>}
          </div>
          {pause && <button className="btn small halt" disabled={busy} aria-label={PAUSE} onClick={pause}><Icon d={ICONS.pause} size={26} /></button>}
          <button className="btn small tv" aria-expanded={open !== null} onClick={tv}>
            <span>Your TV <span aria-hidden="true">▾</span></span>
            <b>{clockText(at)}</b>
          </button>
        </header>
        <div className="aside">
          {open === "time" && <YourTime talk={talk} at={at} close={() => setOpen(null)} />}
          {place.startsAt === null && (
            <div className="note stack held">
              <p className="b" role="status">{held}</p>
              <button className="btn main" onClick={() => going(true)}>{resume}</button>
            </div>
          )}
        </div>
        <div className="acts">
          <div className={`menu${open === "menu" || open === "more" ? " open" : ""}`}>
            <div className="row">
              {place.startsAt !== null && <button className="btn" onClick={() => going(false)}>{stop}</button>}
              {pause && <button className="btn halt-all" disabled={busy} aria-label={PAUSE} onClick={pause}>Pause everyone</button>}
              {children}
            </div>
            <button className="btn phone" onClick={() => show("time")}>My TV shows a different time</button>
            {more && <button className="btn phone" aria-expanded={open === "more"} onClick={() => show(open === "more" ? "menu" : "more")}>More</button>}
            {/* A new one each time, so it never opens on a question from before. */}
            <div key={String(open === "more")} className={`rest${open === "more" ? " open" : ""}`}>{more}</div>
          </div>
        </div>
        <Stage talk={talk} at={at} mood={mood} word={(p) => word(p, at, now)} throws="talk" framed list={list}>
          <p className="hush">
            {begun ? "Press play on your TV now" : HOW}
            {!begun && <span className="finger">Hold what someone says to react or reply.</span>}
          </p>
        </Stage>
        <Say talk={talk} onFocus={() => toEnd(list.current)} />
      </main>
    </Page>
  );
}

const PAUSE = "Pause everyone. Pause your TV first, then tap this so the others know to.";
/** What the buttons for your own TV say while it's going with everyone's. */
export const ADS = { held: "Your TV is stopped for the ads. What the others say will wait.", stop: "Ads are on", resume: "Ads are over" };

/** The numbers before everyone presses play. */
export const Count = ({ left }: { left: number }) => (
  <div className="count">
    <span className="b">Press play on your TV at 0</span>
    <span key={left} className="clock big pop" role="timer">{left}</span>
  </div>
);
