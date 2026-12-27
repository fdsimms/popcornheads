import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { A, go } from "../route.tsx";
import { Back, Page } from "../ui.tsx";
import { MISSING, askFor } from "../../../shared/weekly.ts";

/** `/drawings/:title`: what there is still to ask for, so a show has its own things. */
export function Drawings({ id }: { id: string }) {
  const { s, act, busy, say } = useApp();
  const d = s.drawings.find((x) => x.title === id), t = titleIn(s, id);
  if (!d) {
    return (
      <Page of={t}>
        <Back title="Drawings" />
        <main><p>There's nothing to draw for this one.</p></main>
      </Page>
    );
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(askFor(d.name, d.missing));
      say("Copied. Paste it to Claude.");
    } catch {
      say("Couldn't copy it. Select the list and copy it yourself.");
    }
  };
  return (
    <Page of={t}>
      <Back title="Drawings" />
      <main>
        <span className="b">{d.name} still needs these</span>
        <ul className="note tight">{d.missing.map((m) => <li key={m}>{MISSING[m]}</li>)}</ul>
        <button className="btn main tall" onClick={() => void copy()}>Copy what to ask</button>
        {t?.kind === "show" && !t.weekly && <A href={`/weekly/${id}`} className="btn">Set up weekly questions</A>}
        <button type="button" className="link" disabled={busy} onClick={async () => { if (await act(`/titles/${id}/no-drawings`)) go("/"); }}>Don't remind me about this one</button>
      </main>
    </Page>
  );
}
