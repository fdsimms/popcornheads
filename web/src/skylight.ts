import { num } from "./draw.ts";
import { put } from "./camp.ts";
import { SKY_DOWN, SKY_LIFT, skyLean, skyOf } from "../../shared/firelight.ts";
import type { Light } from "../../shared/toss.ts";

// What a flare in the sky, or the gold one's fireworks, does to the camp at night (shared/firelight.ts): the dark fades while it burns, and everything and everyone has a
// second shadow, away from it. The shadows are all drawn already (`skylit`, firelight.tsx; `skycast`, `Cast`), and are only shown while something burns.

/** How often it moves, a second. All of the dark is drawn again each time. */
const MOVES = 15;

export class Skylight {
  private moved = 0;
  private lit = false;
  /** `camp` is all of the scenery (scenery.tsx), `boxes` are everyone's, and `clock` is in seconds. Nothing moves with less motion, so then `still`. */
  draw(camp: HTMLElement | null, boxes: Iterable<HTMLElement>, lights: readonly Light[], clock: number, still: boolean) {
    const sky = still ? null : skyOf(lights.filter((l) => l.lit && (l.kind === "flare" || l.kind === "firework")));
    if (!sky ? !this.lit : this.lit && clock - this.moved < 1 / MOVES) return;
    [this.lit, this.moved] = [!!sky, clock];
    const left = sky ? Math.round(sky.left * 24) / 24 : 0, show = left ? "block" : "none";
    const lean = (x: number, foot: number) => num(skyLean(sky!.x - x, foot - sky!.y));
    for (const box of boxes) {
      const cast = box.querySelector<HTMLElement>(":scope > .skycast");
      if (!cast) continue;
      cast.style.display = show;
      if (!left) continue;
      const r = box.getBoundingClientRect();
      cast.style.opacity = `${0.5 * left}`;
      // Where the light is, the other way around from `--along`, as `.cast` has it (styles.css).
      cast.style.setProperty("--along", `${-lean(r.x + r.width / 2, r.bottom)}`);
    }
    if (!camp) return;
    const dim = left ? `${1 - SKY_LIFT * left}` : "";
    for (const it of camp.querySelectorAll<SVGElement>(".darks, .own-dark")) it.style.opacity = dim;
    for (const shadows of camp.querySelectorAll<SVGGElement>(".skylit")) {
      shadows.style.display = show;
      const m = left ? shadows.getScreenCTM() : null;
      if (!m) continue;
      put(shadows, "opacity", (0.6 * left).toFixed(3));
      for (const it of shadows.children as HTMLCollectionOf<SVGGElement>) {
        const x = +it.dataset.x!, y = +it.dataset.y!, foot = new DOMPoint(x, y).matrixTransform(m);
        put(it, "transform", `matrix(1 0 ${-lean(foot.x, foot.y)} ${-SKY_DOWN} ${num(x)} ${num(y)})`);
      }
    }
  }
}
