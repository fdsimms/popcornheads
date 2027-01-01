import { useApp } from "./app.tsx";
import { A } from "./route.tsx";
import { Who } from "./prompt.tsx";
import { thing } from "./saying.tsx";
import { listText } from "../../shared/rules.ts";
import { clockText } from "../../shared/together.ts";
import type { Title, Together } from "../../shared/types.ts";

/** What there is to start together for `t`, unless you've finished it. While there is, its card asks how far you got only when you ask it to. */
export function useSession(t: Pick<Title, "id">): Together | null {
  const x = useTogether();
  return x?.title.id === t.id ? x : null;
}
/** What's on together, whatever that is, until you've finished it. Another home can still be watching the end of it then. */
export function useTogether(): Together | null {
  const { s } = useApp(), x = s.together;
  return x && s.talked.some((y) => y.title === x.title.id && y.episode === x.episode && y.done) ? null : x;
}

/** The way in, on the card for what's on (the owner's choice, 30 December 2026, over a card of its own under it). */
export function Join({ x }: { x: Together }) {
  const { s, name, person } = useApp();
  const ready = x.ready.flatMap((id) => person(id) ?? []);
  const under = x.startsAt !== null || x.position > 0 || ready.length > 0 || x.by !== null;
  const who = ready.map((p) => (p.id === s.me.id ? "You" : p.name));
  const status = x.startsAt !== null
    ? "You're watching together"
    : x.position
      ? (x.by ? `${name(x.by)} paused at ${clockText(x.position)}` : `Starting from ${clockText(x.position)}`)
      : !who.length ? null : who.length > 1 ? `${listText(who)} are ready` : who[0] === "You" ? "You're ready" : `${who[0]} is ready`;
  const what = thing(x.title, x.episode);
  return (
    <>
      {status && (
        <div className="joining">
          {ready.length > 0 && <Who people={ready} />}
          <span className="b">{status}</span>
        </div>
      )}
      <A href="/together" className="btn main">{under ? `Join ${what}` : `Start ${what} together`}</A>
    </>
  );
}
