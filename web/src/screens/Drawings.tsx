import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { A, go } from "../route.tsx";
import { Back, ICONS, Icon, Page } from "../ui.tsx";
import { DRAWINGS, askFor, checklistFor, missingIn } from "../../../shared/checklist.ts";
import { fullName } from "../../../shared/rules.ts";

/** `/drawings/:title`: what there is to ask for before a season starts, and what's there already (shared/checklist.ts). Only for whoever has things drawn. */
export function Drawings({ id }: { id: string }) {
  const { s, act, busy, say } = useApp();
  const t = titleIn(s, id), list = t && s.keeper ? checklistFor(t, !!t.weekly?.home) : [];
  if (!t || !list.length) {
    return (
      <Page of={t}>
        <Back title="Drawings" />
        <main><p>There's nothing to draw for this one.</p></main>
      </Page>
    );
  }
  const name = fullName(t), missing = missingIn(list);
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
      <Back title="Drawings" />
      <main>
        <h2 className="big">{name}</h2>
        <ul className="to-draw">
          {list.map(({ what, done }) => (
            <li key={what} className={done ? "done" : undefined}>
              <i>{done && <Icon d={ICONS.check} size={18} />}</i>
              <span className="tight">
                <span className="b">{DRAWINGS[what][0]}</span>
                <span className="g">{done ? "Drawn" : DRAWINGS[what][1]}</span>
              </span>
            </li>
          ))}
        </ul>
        {missing.length ? <button className="btn main tall" onClick={() => void copy()}>Copy what to ask</button> : <p>All of it is drawn.</p>}
        {!t.weekly && s.now?.id === id && <A href={`/weekly/${id}`} className="btn">Set up weekly questions</A>}
        {s.drawings.some((d) => d.title === id) && <button type="button" className="link" disabled={busy} onClick={async () => { if (await act(`/titles/${id}/no-drawings`)) go("/"); }}>Don't remind me about this one</button>}
      </main>
    </Page>
  );
}
