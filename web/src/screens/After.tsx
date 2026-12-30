import { useEffect, useRef } from "react";
import { api } from "../api.ts";
import { useApp } from "../app.tsx";
import { creditsPath } from "../credits.tsx";
import { keepTyping, useKeyboard } from "../keyboard.ts";
import { useShown } from "../live.ts";
import { A } from "../route.tsx";
import { Say, afterPath, talkPath, thing } from "../saying.tsx";
import { HOW, Stage, toEnd } from "../stage.tsx";
import { type Talk, useTalk } from "../talk.ts";
import { Back, ICONS, Icon, Name, Page } from "../ui.tsx";
import { TalkWait } from "../waiting.tsx";
import { AFTER } from "../../../shared/talk.ts";
import { Guesses } from "./Talk.tsx";

// Talking about it once it's over, that night or days later, in the same chat it had while it was on (the owner's choice, 27 December 2026, over a plain
// list of messages on What everyone said). Only somebody who has finished it is ever sent any of this.

/** `/after/:title/:episode` */
export function After({ id, episode, back }: { id: string; episode?: string; back: string }) {
  const n = Number(episode) || null;
  const talk = useTalk(id, n);
  if (talk === "gone") return <Page><Back title="Nothing to talk about here" to={back} /><main><p>This one isn't here anymore.</p></main></Page>;
  if (!talk) return <TalkWait id={id} episode={n} back={back} corner />;
  const what = thing(talk.title, n);
  if (!talk.done) {
    return (
      <Page of={talk.title}>
        <Back title={`Finish ${what} first`} to={back} />
        <main>
          <p>This is where everyone talks once they've finished.</p>
          <A href={talkPath(talk.title, n)} className="btn main">Go to {what}</A>
        </main>
      </Page>
    );
  }
  return <Talking talk={talk} what={what} back={back} />;
}

function Talking({ talk, what, back }: { talk: Talk; what: string; back: string }) {
  const { me, refresh } = useApp();
  const { title: t, episode } = talk;
  const list = useRef<HTMLDivElement>(null);
  useKeyboard();
  // Now says how many are new, so it has to know which ones have been on the screen.
  const [shown] = useShown();
  const last = talk.lines.findLast((l) => l.at === AFTER && l.by !== me.id)?.id;
  useEffect(() => {
    if (shown && last) void api("POST", "/talk/caught-up", { title: t.id, episode }).then(refresh, () => {});
  }, [shown, last, t.id, episode, refresh]);
  return (
    <Page of={t} lay="talk">
      <main>
        <header className="on" onMouseDown={keepTyping}>
          <A href={back} className="corner" aria-label="Back"><Icon d={ICONS.back} size={26} /></A>
          <div className="tight">
            <Name as="h1" most={1.5}>{t.name}</Name>
            {episode && <span className="b">Episode {episode}</span>}
          </div>
          <A href={`${talkPath(t, episode)}?${new URLSearchParams({ back: afterPath(t, episode) })}`} className="btn small">Read the chat</A>
        </header>
        {/* Only in a wide window, where there's room beside the chat. On a phone it's behind Read it back. */}
        <div className="after-side">
          <Guesses talk={talk} />
          <A href={creditsPath(t, episode)} className="link">Roll credits</A>
        </div>
        <Stage talk={talk} at={AFTER} mood={(p) => (talk.finished.includes(p.id) ? "in" : "wait")} word={(p) => (talk.finished.includes(p.id) ? "" : "Not finished")} throws="room" framed after={what} list={list}>
          <p className="hush">
            Only people who've finished {what} can see what's said here.
            <span>{HOW}</span>
          </p>
        </Stage>
        <Say talk={talk} onFocus={() => toEnd(list.current)} />
      </main>
    </Page>
  );
}
