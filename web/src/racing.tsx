import { useApp } from "./app.tsx";
import { Prompt, Who } from "./prompt.tsx";
import { listText } from "../../shared/rules.ts";

/** On Now while somebody else is waiting to race to the supply drop (screens/Race.tsx). It comes first, because they may not wait for long. */
export function RacePrompt() {
  const { s, person } = useApp();
  const there = s.atRiver.filter((id) => id !== s.me.id).map(person).filter((p) => p !== undefined);
  if (!there.length) return null;
  return (
    <Prompt
      href="/race"
      left={<Who people={there} />}
      head={`${listText(there.map((p) => p.name))} ${there.length === 1 ? "is" : "are"} waiting to race`}
      text="Be the first to get to a supply drop"
    />
  );
}
