import { useId } from "react";
import { Box } from "./popcorn.tsx";
import { BOXES } from "../../shared/boxes.ts";
import { householdsOf, listText } from "../../shared/rules.ts";

// Saying who you are, for starting a group, joining one, and changing it later in Settings.

/** The boxes to choose from. One that someone else has shows whose it is. */
export function PickBox({ value, taken, onPick }: { value: number | null; taken: { name: string; box: number }[]; onPick: (box: number) => void }) {
  const id = useId();
  return (
    <div className="field" role="group" aria-labelledby={id}>
      <span id={id} className="b">Pick your box</span>
      <div className="boxes">
        {BOXES.map(({ name }, i) => {
          const whose = taken.find((p) => p.box === i);
          if (whose) return <div key={i}><Box box={i} size="2.1rem" /><span>{whose.name}</span></div>;
          return <button key={i} type="button" aria-label={name} aria-pressed={i === value} onClick={() => onPick(i)}><Box key={`${i === value}`} box={i} size="3rem" pop={i === value} /></button>;
        })}
      </div>
    </div>
  );
}

/**
 * Who you're in the room with: everyone else as they already are, together or alone, or nobody. The answer is any one of them,
 * null for nobody, or undefined until it's been said.
 */
export function PickWith({ value, others, onPick }: { value: string | null | undefined; others: { id: string; name: string; box: number; household: number }[]; onPick: (person: string | null) => void }) {
  const id = useId();
  if (!others.length) return null;
  return (
    <div className="field" role="group" aria-labelledby={id} aria-describedby={`${id}-hint`}>
      <span id={id} className="b">Who do you watch with?</span>
      <span id={`${id}-hint`} className="hint">The people in the same room as you. If they haven't joined yet, tap Just me.</span>
      <div className="row fit">
        {householdsOf(others).map((home) => (
          <button key={home[0].id} type="button" className="btn with" aria-pressed={home.some((p) => p.id === value)} onClick={() => onPick(home[0].id)}>
            <span>{home.map((p) => <Box key={p.id} box={p.box} size="1.6rem" />)}</span>
            <b>{listText(home.map((p) => p.name))}</b>
          </button>
        ))}
        <button type="button" className="btn with" aria-pressed={value === null} onClick={() => onPick(null)}>Just me</button>
      </div>
    </div>
  );
}
