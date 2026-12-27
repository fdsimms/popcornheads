import { type ReactNode, createContext, useContext } from "react";

// A cream outline around a whole drawing, like a sticker's, so the boxes on Now stand out from the picture behind them. Everything in the
// drawing is drawn twice: first only as its outline (`outlineOf`, draw.ts), then as it is. So whatever moves takes its outline with it.
//
// The owner is trying it out, so each device can turn it off in Settings (27 December 2026). If it goes, so does this file.

const Wanted = createContext(false);
/** Everything drawn in here gets one while it's `on`. */
export const Outlined = ({ on, children }: { on: boolean; children: ReactNode }) => <Wanted.Provider value={on}>{children}</Wanted.Provider>;

/** How far the outline that's being drawn goes past the drawing, or 0 for the drawing itself. */
const Drawing = createContext(0);
export const useOutline = () => useContext(Drawing);
/** Goes around everything in one drawing. `wide` is for one whose units aren't the size of a box's. */
export function Outline({ wide = 3, children }: { wide?: number; children: ReactNode }) {
  if (!useContext(Wanted)) return children;
  return (
    <>
      <Drawing.Provider value={wide}>{children}</Drawing.Provider>
      {children}
    </>
  );
}

const OFF = "no outline";
/** Whether it's on, on this device. It is until it's turned off. */
export function isOutlined(): boolean {
  try {
    return localStorage.getItem(OFF) === null;
  } catch {
    return true;
  }
}
export function setOutlined(on: boolean) {
  try {
    if (on) localStorage.removeItem(OFF);
    else localStorage.setItem(OFF, "1");
  } catch {
    // Storage is full or off, so it stays as it was. Settings says so.
  }
}
