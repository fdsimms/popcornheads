import { useId } from "react";
import type { Dressed } from "./parts.ts";
import { Box } from "./popcorn.tsx";
import { householdsOf, listText } from "../../shared/rules.ts";

// Saying who you are, for starting a group, joining one, and changing it later in Settings.

/**
 * Who you're in the room with: everyone else as they already are, together or alone, or nobody. The answer is any one of them,
 * null for nobody, or undefined until it's been said.
 */
export function PickWith({ value, others, onPick, hint = "Pick anyone who watches on your TV. Everyone else is in the group either way." }: { value: string | null | undefined; others: (Dressed & { id: string; name: string; household: number })[]; onPick: (person: string | null) => void; hint?: string }) {
  const id = useId();
  if (!others.length) return null;
  return (
    <div className="field" role="group" aria-labelledby={id} aria-describedby={`${id}-hint`}>
      <span id={id} className="b">Who's in the same room as you?</span>
      <span id={`${id}-hint`} className="hint">{hint}</span>
      <div className="row fit">
        {householdsOf(others).map((home) => (
          <button key={home[0].id} type="button" className="btn with" aria-pressed={home.some((p) => p.id === value)} onClick={() => onPick(home[0].id)}>
            <span>{home.map((p) => <Box key={p.id} of={p} size="1.6rem" />)}</span>
            <b>{listText(home.map((p) => p.name))}</b>
          </button>
        ))}
        <button type="button" className="btn with" aria-pressed={value === null} onClick={() => onPick(null)}>Just me</button>
      </div>
    </div>
  );
}
