import { useApp } from "../app.tsx";
import { useHome } from "../have.tsx";
import { useTapped } from "../settingsParts.tsx";
import { PLAY_ON } from "../../../shared/rules.ts";

/** In Settings: what my household plays games on, so adding a game can offer them. */
export function Devices() {
  const { s, me } = useApp();
  const home = useHome();
  const [mine, save] = useTapped(s.group.playsOn[me.household] ?? [], "/plays-on", (playsOn) => ({ playsOn }));
  return (
    <section className="stack">
      <p>Tap what {home} play games on. You can pick from these when you add a game.</p>
      <div className="row fit" role="group" aria-label="Game devices">
        {PLAY_ON.map((x) => <button key={x} type="button" className="btn" aria-pressed={mine.includes(x)} onClick={() => save(mine.includes(x) ? mine.filter((m) => m !== x) : [...mine, x])}>{x}</button>)}
      </div>
    </section>
  );
}
