import { useState } from "react";
import { useApp } from "../app.tsx";
import { useHome } from "../have.tsx";
import { go } from "../route.tsx";
import { Back, Page } from "../ui.tsx";
import { PLAY_ON } from "../../../shared/rules.ts";

/** What my household plays games on, so adding a game can offer them. */
export function Devices() {
  const { s, act, busy, me, say } = useApp();
  const home = useHome();
  const [mine, setMine] = useState<string[]>(s.group.playsOn[me.household] ?? []);
  const flip = (x: string) => setMine(mine.includes(x) ? mine.filter((m) => m !== x) : [...mine, x]);
  return (
    <Page>
      <Back title="Game devices" />
      <main>
        <form className="stack" style={{ gap: "1.5rem" }} onSubmit={async (e) => {
          e.preventDefault();
          if (await act("/plays-on", { playsOn: mine })) (say("Saved."), go("/settings"));
        }}>
          <p>Tap what {home} play games on. You can pick from these when you add a game.</p>
          <div className="row fit" role="group" aria-label="Game devices">
            {PLAY_ON.map((x) => <button key={x} type="button" className="btn" aria-pressed={mine.includes(x)} onClick={() => flip(x)}>{x}</button>)}
          </div>
          <button className="btn main tall" disabled={busy}>Save</button>
        </form>
      </main>
    </Page>
  );
}
