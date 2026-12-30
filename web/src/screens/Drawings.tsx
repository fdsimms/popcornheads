import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { A, go } from "../route.tsx";
import { Back, ICONS, Icon, Page } from "../ui.tsx";
import { DRAWINGS, askFor, checklistFor, missingIn, toAsk, tooSoon } from "../../../shared/checklist.ts";
import { fullName } from "../../../shared/rules.ts";

/** `/drawings/:title`: what there is to ask for before a season starts, and what's there already (shared/checklist.ts). Only for whoever has things drawn. */
export function Drawings({ id }: { id: string }) {
  const { s, act, busy, say } = useApp();
  const t = titleIn(s, id), list = t && s.keeper ? checklistFor(t, !!t.weekly?.home) : [];
  if (!t || !list.length) {
    return (
      <Page of={t}>
        <Back title="Art" />
        <main><p>This one doesn't need any art.</p></main>
      </Page>
    );
  }
  const name = fullName(t), missing = toAsk(list, t), off = s.noArt.includes(id);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(askFor(name, missing));
      say("Copied. Paste it to Claude.");
    } catch {
      say("Couldn't copy it. Select the list and copy it yourself.");
    }
  };
  return (
    <Page of={t}>
      <Back title="Art" />
      <main>
        <h2 className="big">{name}</h2>
        <ul className="to-draw">
          {list.map(({ what, done }) => (
            <li key={what} className={done ? "done" : undefined}>
              <i>{done && <Icon d={ICONS.check} size={18} />}</i>
              <span className="tight">
                <span className="b">{DRAWINGS[what][0]}</span>
                <span className="g">{done ? "Done" : tooSoon(what, t) ? "Ask once you're halfway through the season" : DRAWINGS[what][1]}</span>
              </span>
            </li>
          ))}
        </ul>
        {missing.length ? <button className="btn main tall" onClick={() => void copy()}>Copy prompt for Claude</button> : !missingIn(list).length && <p>All the art is done.</p>}
        {!t.weekly && s.now?.id === id && <A href={`/weekly/${id}`} className="btn">Set up episode questions</A>}
        {off ? (
          <>
            <p>You won't be reminded to add art for this {t.season ? "season" : "show"}.</p>
            <button type="button" className="btn" disabled={busy} onClick={() => void act(`/titles/${id}/no-drawings`, { back: true })}>Remind me about art again</button>
          </>
        ) : !!missingIn(list).length && <button type="button" className="btn" disabled={busy} onClick={async () => { if (await act(`/titles/${id}/no-drawings`)) go("/"); }}>I won't add art for this {t.season ? "season" : "show"}</button>}
      </main>
    </Page>
  );
}
