import { Icon } from "./ui.tsx";

const EYE = "M2.5 12Q12 3 21.5 12Q12 21 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z";

/** In the row at the top of the stage (screens/Dress.tsx): puts away everything that isn't being picked, or brings it back.
 * The owner's choice, 27 December 2026, over a button floating at the side of the stage, one in its bottom corner and a link beside the part's name. */
export const OnlyButton = ({ only, onToggle }: { only: boolean; onToggle: () => void }) => (
  <button type="button" className="pill only" aria-label="Hide the rest" title="Hide the rest" aria-pressed={only} onClick={onToggle}><Icon d={EYE} size={20} /></button>
);
