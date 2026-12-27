import { useApp } from "../app.tsx";
import { askPath, canAsk, titleIn } from "../asking.tsx";
import { Prompt } from "../prompt.tsx";
import { go } from "../route.tsx";
import { Back, Page, Stepper, Sure, kindText } from "../ui.tsx";
import type { Title } from "../../../shared/types.ts";

export const seasonPath = (t: Pick<Title, "id">) => `/season/${t.id}`;
/** What the page is called, and the button on Now that opens it. */
export const settingsName = (t: Title) => (kindText(t) ? `${kindText(t)} settings` : "Settings");

/** `/season/:title`: everything about what's on that isn't needed every time Now is opened. A question that's waiting for you stays on Now. */
export function Season({ id }: { id: string }) {
  const { s, act } = useApp();
  const t = titleIn(s, id);
  if (!t || s.now?.id !== t.id) {
    return (
      <Page>
        <Back title="Settings" />
        <main><p>This isn't on anymore.</p></main>
      </Page>
    );
  }
  const here = seasonPath(t), back = `?${new URLSearchParams({ back: here })}`;
  // A movie or anything else that's one night is stopped from Now, where it's also finished.
  const once = t.kind === "movie" || t.kind === "other";
  return (
    <Page of={t}>
      <Back title={settingsName(t)} />
      <main>
        <div className="prompts">
          {t.kind === "show" && <Prompt href={`/weekly/${t.id}${back}`} head="Weekly questions" text={t.weekly && (t.weekly.home || t.weekly.propose || t.weekly.own.length) ? "On" : "Ask before every episode"} />}
          {[...s.questions, ...s.later].some((x) => x.title === t.id) ? <Prompt href={`/questions/${t.id}${back}`} head="Questions and guesses" /> : canAsk(s, t) && <Prompt href={askPath(t, { prize: "", back: here })} head="Ask everyone a question" />}
          {s.talked.some((x) => x.title === t.id) && <Prompt href={`/talk/${t.id}${back}`} head="What everyone said" />}
        </div>
        {/* For when a season's length is unknown or wrong, or they watch more or fewer at a time. */}
        {t.kind === "show" && (
          <div className="stack">
            <Stepper label="Episodes a night" value={t.perNight} min={1} max={10} onChange={(perNight) => void act(`/titles/${t.id}/edit`, { perNight })} />
            <Stepper label="Episodes in the season" value={t.episodes ?? 0} min={Math.max(1, t.watched)} max={200} onChange={(episodes) => void act(`/titles/${t.id}/edit`, { episodes })} />
          </div>
        )}
        {!once && <Stop t={t} onStop={async () => { if (await act("/finish", { quit: true })) go("/"); }} />}
      </main>
    </Page>
  );
}

export function Stop({ t, onStop }: { t: Title; onStop: () => void }) {
  const what = t.kind === "game" ? "Stop playing this" : t.kind === "show" ? "Stop watching this" : "Stop this";
  return <Sure ask={what} warn={`${t.name} moves to History as something you stopped partway through.`} yes="Stop it" no="Keep going" onYes={onStop} />;
}
