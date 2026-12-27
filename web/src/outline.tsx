import { type ReactNode, createContext, useContext } from "react";

// A cream outline around a whole drawing, like a sticker's. Every box has one, and so does whatever comes off it (the owner's choice, 27 December
// 2026, after trying it only on Now). Everything in the drawing is drawn twice: first only as its outline (`outlineOf`, draw.ts), then as it is. So
// whatever moves takes its outline with it.

/** How far the outline that's being drawn goes past the drawing, or 0 for the drawing itself. */
const Drawing = createContext(0);
export const useOutline = () => useContext(Drawing);
/** Goes around everything in one drawing. `wide` is for one whose units aren't the size of a box's. */
export const Outline = ({ wide = 3, children }: { wide?: number; children: ReactNode }) => (
  <>
    <Drawing.Provider value={wide}>{children}</Drawing.Provider>
    {children}
  </>
);
/** Only that, for its shadow. Its color is in styles.css (`shape`). */
export const Silhouette = ({ children }: { children: ReactNode }) => <Drawing.Provider value={3}>{children}</Drawing.Provider>;
