import { useState } from "react";
import { useApp } from "../app.tsx";
import { QuestionPrompts } from "../asking.tsx";
import { titlePath } from "../opening.tsx";
import { A } from "../route.tsx";
import { Line, SayBox } from "../thoughts.tsx";
import { Box, Corn, Flying } from "../popcorn.tsx";
import { Back, Name, Page, Poster, Rate, title } from "../ui.tsx";

/** The last thing finished that you haven't rated: rate it, see everyone's, then on to the next one's first night. */
export function Finale({ of }: { of?: string }) {
  const { s, act, busy, name } = useApp();
  // The same one all the way through: rating it takes it off the list of what there is to rate.
  const [first] = useState(s.toRate?.id), [saying, setSaying] = useState(false);
  const id = of ?? first;
  const last = s.history.find((p) => p.title.id === id) ?? s.history.find((p) => p.finishedOn && !p.quit && !p.missed.includes(s.me.id));
  if (!last) {
    return (
      <Page>
        <Back title="Nothing to rate yet" />
        <main><p>When you finish a show or a game, you rate it here.</p></main>
      </Page>
    );
  }
  const t = last.title;
  const mine = last.ratings[s.me.id];
  const people = s.people.filter((p) => !last.missed.includes(p.id) || p.id in last.ratings);
  const others = last.rated - (mine ? 1 : 0);
  const picking = s.round && s.round.state !== "picked";
  const next = s.now && s.nights.length ? { href: "/nights", text: `Pick nights for ${s.now.name}` } : picking ? { href: "/vote", text: "Vote on what's next" } : { href: "/", text: "Back to Now" };
  return (
    <Page of={t} lay="show">
      <Poster t={t} beside><Flying drop /></Poster>
      <main>
        <div className="tight" style={{ gap: "0.5rem" }}>
          <h1 className="split-name"><span>{t.kind === "show" || t.kind === "game" ? "You finished" : "How was"}</span> <Name as="span" most={3.4} first>{t.kind === "show" || t.kind === "game" ? t.name : `${t.name}?`}</Name></h1>
          {t.season && <span className="b">Season {t.season}</span>}
          <span role="status">{mine ? (last.rated < people.length ? `${last.rated} of ${people.length} have rated` : "Everyone has rated") : others ? `${others} of ${people.length} have rated. You'll see theirs once you've given yours.` : "You'll see everyone else's rating once you've given yours."}</span>
        </div>
        <div className={`scores${mine ? " shown" : ""}`} style={{ "--n": people.length > 5 ? Math.ceil(people.length / 2) : people.length } as React.CSSProperties} role="img" aria-label={mine ? people.map((p) => `${name(p.id)}: ${last.ratings[p.id] ?? "not yet"}`).join(", ") : "Ratings are hidden until you give yours"}>
          {people.map((p, i) => {
            const n = last.ratings[p.id];
            return (
              <div key={p.id} className={mine && !n ? "none" : ""}>
                {n && <span className="h">{n}</span>}
                <span className="tower">
                  {Array.from({ length: n ?? 0 }, (_, k) => <span key={k} className="drop" style={{ animationDelay: `${(n! - k) * 90 + i * 60}ms` }}><Corn popped v={k + i} flavor={p.outfit.flavor} size="calc(var(--w) * 0.44)" style={{ transform: `translateX(${(k + i) % 2 ? 7 : -5}%) rotate(${((k * 97 + i * 53) % 60) - 30}deg)` }} /></span>)}
                </span>
                {/* What they gave it is piled on top, so there's no room for a hat, and everyone's pile starts at the same height, so no shoes either. */}
                <Box of={n ? { box: p.box, outfit: { ...p.outfit, hat: "none", shoes: "none" } } : p} mood={n ? "in" : "wait"} size="calc(var(--w) * 0.62)" />
                <span className="b">{name(p.id)}</span>
              </div>
            );
          })}
        </div>
        <div className="note stack" style={{ gap: "0.5rem" }}>
          <span className="b" style={{ textAlign: "center" }}>Your rating</span>
          <Rate label={`Your rating for ${title(t)}`} value={mine} disabled={busy} onPick={(stars) => void act(`/titles/${t.id}/rate`, { stars })} />
        </div>
        {saying && <Line label="What did you think?" value="" example="e.g. I'd watch it again tomorrow" save={(line) => act(`/titles/${t.id}/line`, { line })} close={() => setSaying(false)} focus />}
        {mine && !saying && !last.lines?.[s.me.id] && <SayBox onClick={() => setSaying(true)} />}
        {mine && Object.keys(last.lines ?? {}).length > 0 && <A href={titlePath(t, `/finale/${t.id}`)} className="btn">See what everyone thought</A>}
        <section className="prompts"><QuestionPrompts of={t} /></section>
        <A href={next.href} className={`btn tall${mine ? " main" : ""}`}>{mine ? next.text : "Rate later"}</A>
      </main>
    </Page>
  );
}
