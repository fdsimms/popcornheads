import { Icon } from "./ui.tsx";

const EYE = "M2.5 12Q12 3 21.5 12Q12 21 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z";

/** On the stage (screens/Dress.tsx): puts away everything that isn't being picked, or brings it back. */
export const OnlyButton = ({ only, onToggle }: { only: boolean; onToggle: () => void }) => (
  <button type="button" className={only ? "only on" : "only"} onClick={onToggle}><Icon d={EYE} size={20} />{only ? "Show all" : "Hide the rest"}</button>
);
