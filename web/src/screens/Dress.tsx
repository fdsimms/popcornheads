import { useComings } from "../comings.ts";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { useApp } from "../app.tsx";
import { wonBy } from "../asking.tsx";
import { OutfitCode } from "../codes.tsx";
import { lightOn } from "../icon.tsx";
import { OnlyButton } from "../only.tsx";
import { HAIRS, TINTS } from "../draw.ts";
import { type Dressed, HANDS, HATS, INKED, dyeOn, inkOn } from "../parts.ts";
import { Box, Corn, Edge, wholeView } from "../popcorn.tsx";
import { go } from "../route.tsx";
import { Fold, Titles } from "../titles.tsx";
import { Wants } from "../wanted.tsx";
import { ICONS, Icon, NOTHING, Page } from "../ui.tsx";
import { BOXES, GUEST_BOX, type Mood, freeBoxes } from "../../../shared/boxes.ts";
import { HAIRY, type Outfit, PARTS, type Part, PART_NAMES, SHOWS, type ShowId, nameOf, offeredBySet, justPicking, plainOutfit, prizeOf, sameOutfit, setFor, showFor, showName, surpriseOutfit, type Thing, wornIn } from "../../../shared/outfit.ts";
import { listText } from "../../../shared/rules.ts";
import type { Person } from "../../../shared/types.ts";

// Making your popcorn box: it stands on a stage, and every choice is shown on it (the owner's choice, 26 December 2026, over arrows to flip
// through and six made-up ones at a time). Only its color is yours alone.

/** Behind it, and the light it stands in. */
const lit = (box: number) => {
  const [deep, glow] = lightOn(box);
  return { "--deep": deep, "--glow": glow } as CSSProperties;
};

type Kind = Part | "color" | "saved" | "code" | ShowId;
const TABS: { id: string; label: string; icon: string; sets: [Kind, string][] }[] = [
  { id: "outfits", label: "Outfits", icon: "M9.5 7.5a2.5 2.5 0 1 1 3.5 2.3q-1 .5-1 1.7M12 11.5l8.5 5q1.2 2-.8 2H4.3q-2 0-.8-2z", sets: [["code", "Outfit code"], ["saved", "Saved outfits"]] },
  { id: "shows", label: "Shows", icon: "M4 7h16v11H4zM9 21h6M9 3l3 4 3-4", sets: SHOWS.map((show) => [show.id, `For ${show.name}`]) },
  { id: "box", label: "Body", icon: "M5 8h14l-2 12H7zM4 8l2-4h12l2 4", sets: [["body", "Body"], ["color", "Color"], ["ink", "Pattern color"], ["print", "Pattern"], ["dye", "Clothes color"], ["clothes", "Clothes"]] },
  { id: "corn", label: "Hair", icon: "M7 19a4 4 0 0 1-2-7 4 4 0 0 1 4-6 4 4 0 0 1 7 1 4 4 0 0 1 3 6 4 4 0 0 1-3 6zM10 12q2-3 4 0", sets: [["shape", "Shape"], ["flavor", "Flavor"]] },
  { id: "eyes", label: "Eyes", icon: "M2.5 12Q12 3 21.5 12Q12 21 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", sets: [["eyes", "Eyes"], ["glasses", "Glasses"]] },
  { id: "mouth", label: "Face", icon: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9 9.5h.01M15 9.5h.01M8 14q4 4 8 0", sets: [["mouth", "Mouth"], ["hairColor", "Hair color"], ["face", "On your face"]] },
  { id: "hat", label: "Hat", icon: "M2.5 17q9.5 4 19 0M6 17.5V9q0-4 6-4t6 4v8.5M6 13q6 2 12 0", sets: [["tint", "Hat color"], ["hat", "Hat"]] },
  { id: "hand", label: "Hand", icon: "M7 9h10l-1.5 12h-7zM5.5 9h13M12 9l1.5-6H17", sets: [["hand", "In your hand"]] },
  { id: "shoes", label: "Shoes", icon: "M3.5 7q2.5 1.6 5 0l1.6 3q1.9 2.6 5.4 3.1q5.5 .8 5.5 4.9H3zM3 14.8h7.5M10.1 10l2.2 -1.2M12.6 12.2l1.8 -1.7", sets: [["shoes", "On your feet"]] },
];
/** What a part is called here. */
const labelOf = (part: Part) => TABS.flatMap((t) => t.sets).find(([kind]) => kind === part)![1];
const MOODS: [Mood, string][] = [["in", "In"], ["wait", "No answer"], ["out", "Can't"]];
const DICE = "M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01", UNDO = "M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3";
const HANGER = TABS[0].icon;

/** The part of the drawing a choice is in, up close. */
const CLOSE: Record<Exclude<Part, "tint" | "ink" | "dye" | "hairColor">, string> = {
  body: "-8 34 136 118", print: "12 52 96 96", clothes: "12 52 96 96", shape: "-10 -24 140 112", flavor: "14 0 92 68", eyes: "35 81 50 32", glasses: "27 77 66 40", mouth: "35 87 50 36", face: "24 83 72 50", hat: "0 -44 120 120", hand: "52 56 92 92", shoes: "8 76 104 104",
};
/** What's left off, up close, so nothing covers what's being picked. */
const BARE: Partial<Record<Part, Partial<Outfit>>> = {
  body: { hat: "none", hand: "none" }, print: { clothes: "none", hat: "none", hand: "none", face: "none" }, clothes: { hat: "none", hand: "none", face: "none" }, shape: { hat: "none", hand: "none" }, flavor: { hat: "none" }, eyes: { glasses: "none", hand: "none" }, glasses: { hand: "none" },
  mouth: { face: "none", glasses: "none", hand: "none" }, face: { glasses: "none", hand: "none" }, hat: { hand: "none" }, shoes: { hand: "none" },
};

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const random = (n: number) => Math.floor(Math.random() * n);

/** `/box`, from Settings, and `/box?new`, right after somebody joins. `over` is a page to show in its place for now, which leaves everything here as it is (wanted.tsx). */
export function Dress({ fresh, over }: { fresh: boolean; over: ReactNode }) {
  const { s, me, act, busy, say } = useApp();
  const others = s.people.filter((p) => p.id !== me.id);
  // White means a guest, so that's the one thing about their box that isn't up to them. They have no saved outfits either: their phone keeps the last one.
  const guest = me.box === GUEST_BOX;
  const home = guest ? "/" : "/settings";
  const [on, setOn] = useState<Dressed>({ box: me.box, outfit: me.outfit });
  const [past, setPast] = useState<Dressed[]>([]);
  // Once there are saved ones, that's the likeliest reason to be here.
  const [tab, setTab] = useState(TABS[s.me.outfits.length ? 0 : 1]);
  // The only show there is, or all of their titles.
  const [show, setShow] = useState<ShowId | null>(s.sets.length === 1 ? s.sets[0] : null);
  // Everyday things, the newest show's and whatever they came in wearing are open until they fold them. The other shows' wait for a tap.
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  const [mood, setMood] = useState<Mood>("in");
  const [move, setMove] = useState({ n: 0, how: "" });
  const [air, setAir] = useState<{ key: number; style: CSSProperties }[]>([]);
  const [made, setMade] = useState(false);
  const spinning = useRef(0);
  useEffect(() => () => clearTimeout(spinning.current), []);
  const saved = useSavedToggle(on.outfit);
  // Whether only what's being picked is shown, so a hat or a lot of crabs isn't in the way. It stays that way from one tab to the next.
  // The owner's choice, 27 December 2026, over every tab always doing it.
  const [only, setOnly] = useState(false);
  // How tall the row of tabs is, which changes with the size of the text. The headings under it pin right below (styles.css).
  const kinds = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = kinds.current;
    if (!row) return;
    const watch = new ResizeObserver(() => row.parentElement!.style.setProperty("--kinds", `${row.offsetHeight}px`));
    watch.observe(row, { box: "border-box" });
    return () => watch.disconnect();
  }, [made, !over]);

  /** Moves it once, the way `how` says (styles.css). */
  const jump = (how: string) => setMove((m) => ({ n: m.n + 1, how }));
  const wear = (next: Dressed) => {
    if (spinning.current) return;
    setPast((old) => [...old, on]);
    setOn(next);
    setMood("in");
    jump("pop");
  };
  const pick = (part: Part, id: string) => {
    if (on.outfit[part] !== id) wear({ ...on, outfit: { ...on.outfit, [part]: id } });
  };
  /** What's been on since this opened. Something that's put away stays here until they leave without it, in case taking it off was a slip. */
  const worn = (part: Part) => [on, ...past].map((d) => d.outfit[part]);
  const theirs = (part: Part) => [...worn(part), ...wonBy(s, part)];
  const undo = () => {
    if (spinning.current) return;
    setOn(past[past.length - 1]);
    setPast((old) => old.slice(0, -1));
    jump("pop");
  };
  /** It jumps, and some popcorn comes out. */
  const hop = () => {
    if (spinning.current) return;
    setMood("in");
    jump("hop");
    if (calm()) return;
    setAir(Array.from({ length: 9 }, (_, i) => ({
      key: Date.now() + i,
      style: { "--x": `${random(260) - 130}px`, "--y": `${-60 - random(80)}px`, "--r": `${random(720) - 360}deg`, "--t": `${0.7 + Math.random() * 0.4}s` } as CSSProperties,
    })));
  };
  const surprise = () => {
    if (spinning.current) return;
    const free = freeBoxes(others.map((p) => p.box));
    setPast((old) => [...old, on]);
    setMood("in");
    let left = calm() ? 0 : 7;
    const next = () => {
      setOn({ box: guest ? GUEST_BOX : free[random(free.length)], outfit: surpriseOutfit(s.sets) });
      if (left--) return void (spinning.current = window.setTimeout(next, 75));
      spinning.current = 0;
      hop();
    };
    next();
  };
  const save = async () => {
    if (!(await act("/me", { ...on }))) return;
    if (fresh) return setMade(true);
    say("You're wearing it now.");
    go(home);
  };

  // Outfits and Shows are about the whole look, and a show's things go all over it, so nothing is put away there.
  const canHide = tab.id !== "outfits" && tab.id !== "shows";
  const shown = only && canHide ? { ...on, outfit: justPicking(on.outfit, tab.sets.map(([kind]) => kind)) } : on;
  if (made) return <Made me={me} others={others} />;
  if (over) return over;
  const sets = tab.sets.filter(([kind]) => (isShow(kind) ? kind === show : kind === "tint" ? HATS[on.outfit.hat].tint : kind === "hairColor" ? HAIRY.has(on.outfit.face) : kind === "ink" ? INKED.has(on.outfit.print) : kind === "dye" ? on.outfit.clothes !== "none" : !guest || (kind !== "color" && kind !== "saved")));
  const keep = fresh ? "Done" : "Wear now";
  /** What Reset to default puts on. Their color stays, because it's how everyone knows who it is. */
  const plain = plainOutfit(on.box);
  return (
    <Page lay="dress">
      <main>
        <div className="mirror" style={lit(on.box)}>
          <h1 className="off">Make your popcornhead</h1>
          <div className="helpers">
            <button type="button" className="pill undo" disabled={!past.length} onClick={undo}><Icon d={UNDO} size={20} /><span>Undo</span></button>
            {!guest && <button type="button" className="pill keep" aria-pressed={!!saved.kept} disabled={saved.busy} onClick={saved.toggle}><Icon d={HANGER} size={20} /><span>{saved.kept ? "Saved" : <>Save<i> outfit</i></>}</span></button>}
            {canHide && <OnlyButton only={only} onToggle={() => setOnly(!only)} />}
            <button type="button" className="pill" onClick={surprise}><Icon d={DICE} size={20} /><span>Surprise me</span></button>
          </div>
          <Plate name={me.name} />
          <button key={move.n} type="button" className={`star ${move.how}`} aria-label="Your popcornhead. Tap to make it jump." onClick={hop}>
            <span><Box of={shown} mood={mood} size="100%" alive /></span>
          </button>
          {air.map((b, i) => <span key={b.key} className="spray" style={b.style} onAnimationEnd={() => setAir((old) => old.filter((x) => x.key !== b.key))}><Corn popped v={i} flavor={on.outfit.flavor} size="100%" outlined /></span>)}
          <div className="moods" role="group" aria-label="How each answer looks">
            {MOODS.map(([m, word]) => <button key={m} type="button" aria-pressed={m === mood} onClick={() => setMood(m)}><Box of={on} mood={m} size="1.45rem" />{word}</button>)}
          </div>
          <Edge />
        </div>
        <div ref={kinds} className="kinds" role="group" aria-label="What to change">
          {TABS.map((t) => <button key={t.id} type="button" aria-pressed={t === tab} onClick={() => (setTab(t), scrollTo(0, 0))}><i><Icon d={t.icon} size={22} /></i>{t.label}</button>)}
        </div>
        <div className="choices">
          {tab.id === "shows" && <Titles sets={s.sets} open={show} onOpen={setShow} />}
          {tab.id === "outfits" && <button type="button" className="btn" disabled={sameOutfit(on.outfit, plain)} onClick={() => wear({ ...on, outfit: plain })}>Reset to default</button>}
          {sets.map(([kind, label]) => (
            <section key={kind} aria-label={label}>
              {!isShow(kind) && <p><b>{label}</b><span>{kind === "color" ? BOXES[on.box].name : kind === "saved" || kind === "code" ? null : nameOf(kind, on.outfit[kind])}</span></p>}
              {kind === "code" ? (
                <OutfitCode on={on.outfit} theirs={theirs} sets={s.sets} label={labelOf} keep={keep} onPick={(outfit) => wear({ ...on, outfit })} />
              ) : kind === "saved" ? (
                <Saved on={on} onPick={(outfit) => wear({ ...on, outfit })} />
              ) : kind === "color" ? (
                <Grid>
                  {BOXES.map(({ name }, i) => {
                    const whose = others.find((p) => p.box === i);
                    if (whose) return <div key={i} className="cell whose"><Box of={whose} size="62%" />{whose.name}</div>;
                    return <Cell key={i} name={name} on={on.box === i} onPick={() => wear({ ...on, box: i })} whole><Box of={{ box: i, outfit: { ...on.outfit, hat: "none", hand: "none", shoes: "none" } }} size="62%" /></Cell>;
                  })}
                </Grid>
              ) : kind === "tint" ? (
                <Dabs all={PARTS.tint.map((t) => ({ ...t, color: TINTS[t.id] }))} on={on.outfit.tint} onPick={(id) => pick("tint", id)} />
              ) : kind === "hairColor" ? (
                <Dabs all={PARTS.hairColor.map((t) => ({ ...t, color: HAIRS[t.id] }))} on={on.outfit.hairColor} onPick={(id) => pick("hairColor", id)} />
              ) : kind === "ink" ? (
                <Dabs all={PARTS.ink.map((t) => ({ ...t, color: inkOn(t.id, on.box) }))} on={on.outfit.ink} onPick={(id) => pick("ink", id)} />
              ) : kind === "dye" ? (
                <Dabs all={PARTS.dye.map((t) => ({ ...t, color: dyeOn(t.id, on.outfit.clothes, on.box) }))} on={on.outfit.dye} onPick={(id) => pick("dye", id)} />
              ) : isShow(kind) ? (
                <>
                  {/* A guest never hears about a question, so there's nothing for one to win. */}
                  {!guest && <Won show={kind} on={on} onPick={pick} />}
                  {sorted(kind).map(({ label, things }) => (
                    <div key={label} className="sort" role="group" aria-label={label}>
                      <p><b>{label}</b><span>{things.filter(({ part, id }) => on.outfit[part] === id).map(({ name }) => name).join(", ")}</span></p>
                      <Grid>{things.map((x) => <OnOff key={x.part + x.id} thing={x} on={on} onPick={pick} />)}</Grid>
                    </div>
                  ))}
                </>
              ) : (
                offeredBySet(kind, theirs(kind), s.sets).map(({ show, things }, i, all) => {
                  const grid = <Grid key={show ?? ""}>{things.map((x) => <OnOff key={x.id} thing={{ part: kind, ...x }} on={shown} onPick={pick} />)}</Grid>;
                  if (all.length < 2) return grid;
                  const at = `${kind} ${show}`, open = folds[at] ?? (i < 2 || things.some(({ id }) => id === me.outfit[kind]));
                  return <Fold key={at} show={show} open={open} onFold={() => setFolds((old) => ({ ...old, [at]: !open }))}>{grid}</Fold>;
                })
              )}
            </section>
          ))}
          {!fresh && <Wants tab={tab.id} />}
        </div>
        <div className="under">
          {!fresh && <button type="button" className="btn" onClick={() => go(home)}>Cancel</button>}
          <button type="button" className="btn main" disabled={busy} onClick={save}>{keep}</button>
        </div>
      </main>
    </Page>
  );
}
const isShow = (kind: Kind): kind is ShowId => SHOWS.some((show) => show.id === kind);
/** A show's things, under the part each goes on, so it's plain which replace each other: only one from under a heading can be on
 * (the owner's choice, 27 December 2026, over one "Face" heading with a gray tray for each part, or a small mark on each thing). */
const sorted = (show: ShowId) => PART_NAMES.map((part) => ({ label: labelOf(part), things: setFor(show).filter((x) => x.part === part) })).filter(({ things }) => things.length);

const Grid = ({ children }: { children: ReactNode }) => <div className="grid">{children}</div>;
const Cell = ({ name, on, onPick, whole, children }: { name: string; on: boolean; onPick: () => void; whole?: boolean; children: ReactNode }) => (
  <button type="button" className={whole ? "cell whole" : "cell"} aria-label={name} aria-pressed={on} onClick={onPick}>{children}</button>
);
/** One thing to wear, which comes off again when it's tapped again: back to the first of its part, which is nothing for a hat or clothes. */
function OnOff({ thing: { part, id, name }, on, onPick }: { thing: Thing; on: Dressed; onPick: (part: Part, id: string) => void }) {
  const worn = on.outfit[part] === id;
  return (
    <Cell name={name} on={worn} onPick={() => onPick(part, worn ? PARTS[part][0].id : id)}>
      {/* Not your box without it, which looks like one more thing to put on. */}
      {id === "none" ? <span className="nothing">{NOTHING}{name}</span> : <Up part={part} id={id} on={on} />}
    </Cell>
  );
}
/** A show's prize, at the top of its things: in gray, and only there to look at, until you've won it. */
function Won({ show, on, onPick }: { show: ShowId; on: Dressed; onPick: (part: Part, id: string) => void }) {
  const { s, me } = useApp();
  const [why, setWhy] = useState(false);
  const prize = prizeOf(show);
  if (!prize) return null;
  const prizes = s.prizes.filter((z) => showFor(z) === show), mine = prizes.find((z) => z.person === me.id);
  const others = s.people.filter((p) => p.id !== me.id && prizes.some((z) => z.person === p.id)).map((p) => p.name);
  return (
    <div className="sort" role="group" aria-label="Finale Prize">
      <p><b>Finale Prize<button type="button" className="why" aria-label="How to win the Finale Prize" aria-expanded={why} onClick={() => setWhy(!why)}><Icon d={ICONS.info} size={18} /></button></b><span>{on.outfit[prize.part] === prize.id && prize.name}</span></p>
      {why && <span>Each season of {showName(show)} has one question for this prize. The closest guess wins it. If there's a tie, everyone votes on who gets it.</span>}
      <div className="grid two">
        {mine ? <OnOff thing={prize} on={on} onPick={onPick} /> : (
          <div className="cell locked" role="img" aria-label={`${prize.name}, which you haven't won`}><Up part={prize.part} id={prize.id} on={{ ...on, gray: true }} /><span className="padlock"><Icon d={ICONS.lock} size={18} /></span></div>
        )}
        <div className="tight">
          {mine && <span className="b">You won this</span>}
          {mine && <span>{mine.words}</span>}
          {others.length > 0 && <span>{listText(others)} won it{mine ? " too" : ""}</span>}
        </div>
      </div>
    </div>
  );
}
/** Colors to pick from, each as it will look. */
const Dabs = ({ all, on, onPick }: { all: { id: string; name: string; color: string }[]; on: string; onPick: (id: string) => void }) => (
  <div className="dabs">
    {all.map(({ id, name, color }) => <button key={id} type="button" className="dab" aria-label={name} aria-pressed={on === id} onClick={() => onPick(id)}><i style={{ background: color }} /></button>)}
  </div>
);
/** One choice up close, on the box it would go on. */
function Up({ part, id, on: { box, outfit, gray } }: { part: Part; id: string; on: Dressed }) {
  // A cape sticks out at the sides, so it's seen from further back.
  const view = part === "hand" && HANDS[id as Outfit["hand"]].floats ? "26 6 128 140" : id === "cape" ? "-2 30 124 124" : CLOSE[part as keyof typeof CLOSE];
  return <Box of={{ box, outfit: { ...outfit, shoes: "none", ...BARE[part], [part]: id }, gray }} size="100%" view={view} />;
}
/**
 * Whether the outfit that's on is one of the saved ones, and the toggle that adds it or takes it back out. Both the stage's button and the
 * Outfits tab use it, so they can't disagree. Both are done right away, so leaving without tapping the button at the bottom keeps them. Adding one
 * puts it on too, or Now would go back to the old outfit. Taking one out leaves it on, and adding it again brings it back.
 */
function useSavedToggle(outfit: Outfit) {
  const { s, act, busy } = useApp();
  const kept = s.me.outfits.find((o) => sameOutfit(o.outfit, outfit));
  const toggle = async () => {
    if (kept) await act(`/me/outfits/${kept.id}/remove`, { outfit });
    // Worn first, so a full list of saved ones still leaves it on.
    else if (await act("/me", { outfit })) await act("/me/outfits", { outfit });
  };
  return { kept, busy, toggle };
}
/** The outfits you've saved, and the one button for the outfit that's on (`useSavedToggle`). */
function Saved({ on: { box, outfit }, onPick }: { on: Dressed; onPick: (outfit: Outfit) => void }) {
  const { s } = useApp();
  const { outfits } = s.me;
  const comings = useComings();
  const { kept, busy, toggle } = useSavedToggle(outfit);
  return (
    <>
      {!outfits.length && <p>When you like an outfit, add it here. You can put it back on any time.</p>}
      <button type="button" className="btn" disabled={busy} onClick={toggle}>{kept ? "Remove from saved outfits" : "Add to saved outfits"}</button>
      {outfits.length > 0 && (
        <div ref={comings} className="grid whole">
          {outfits.map((o, i) => <Cell key={o.id} name={`Outfit ${i + 1}: ${wornIn(o.outfit)}`} on={o === kept} onPick={() => onPick(o.outfit)}><Box of={{ box, outfit: o.outfit }} size="100%" view={wholeView(o.outfit)} /></Cell>)}
        </div>
      )}
    </>
  );
}
/** A word too long for the corner at full size is set smaller, so it breaks less. */
const Plate = ({ name }: { name: string }) => <div className={name.split(/[\s-]+/).some((word) => word.length > 9) ? "plate long" : "plate"}><span className="h">{name}</span></div>;

/** Right after somebody joins: everyone's boxes, glad to see theirs. */
function Made({ me, others }: { me: Person; others: Person[] }) {
  return (
    <Page lay="dress">
      <main className="made">
        <div className="mirror" style={lit(me.box)}>
          <div className="msg">
            <h1>You're in, {me.name}</h1>
            <p>{others.length ? "Now everyone can see your popcornhead." : "Next, send everyone else the invite link."}</p>
          </div>
          <div className="you"><Box of={me} size="100%" label="Your popcornhead" /></div>
          <div className="seats">{others.map((p, i) => <span key={p.id} style={{ animationDelay: `${1.05 + i * 0.09}s` }}><Box of={p} size="100%" label={p.name} /></span>)}</div>
          <Edge />
        </div>
        <div className="under"><button type="button" className="btn main" onClick={() => go("/", true)}>{me.box === GUEST_BOX ? "See the details" : "Go to Now"}</button></div>
      </main>
    </Page>
  );
}
