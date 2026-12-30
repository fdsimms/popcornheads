import { useEffect, useSyncExternalStore } from "react";
import { useApp } from "./app.tsx";
import { app, installed, iphone } from "./phone.ts";
import type { Choice } from "./sceneryMenu.tsx";
import { ICONS } from "./ui.tsx";
import { Swings } from "../../shared/shake.ts";

// Feels when the phone is shaken, on Now and in a scene from History. When that counts as a swing, and what it does, is shared/shake.ts. The iPhone app says how the phone is
// moving, and only while somebody listens here. In Safari and on the Home Screen the page can feel that itself, but iOS has to be asked first. It only asks when something is
// tapped, and may forget the answer when the app is closed, so until something has been felt there's a choice for it in the scenery's menu and in Settings.

/** Whether this is an app that can say so. One built before it could takes every message for the card, and would take it down. */
const appShakes = !!app && !!(window as { popcornheadsShakes?: boolean }).popcornheadsShakes;
/** Chrome has this too, and most of the time nobody has to be asked there, so it doesn't say what kind of phone it is. */
const ask = !appShakes && (window.DeviceMotionEvent as (typeof DeviceMotionEvent & { requestPermission?: () => Promise<PermissionState> }) | undefined)?.requestPermission?.bind(DeviceMotionEvent);
/** All of them say it in meters a second, every second. Apple's axes are the other way around from everyone else's: a phone that's dropped is said to go up. */
const G = 9.80665, WAY = appShakes || iphone() ? -1 : 1;

let feels = !ask;
const heard = new Set<() => void>();
const felt = () => {
  if (feels) return;
  feels = true;
  heard.forEach((tell) => tell());
};
const onFelt = (tell: () => void) => (heard.add(tell), () => void heard.delete(tell));
/** Whether it can be felt, as far as anybody knows. */
const useFeels = () => useSyncExternalStore(onFelt, () => feels);
// Without a tap this never shows a message: it only answers when somebody has said so before.
if (ask) ask().then((said) => said === "granted" && felt(), () => {});

/** Tells `swung` about every swing: how hard, in g, and which way on the screen. */
export function useShaking(swung: (x: number, y: number) => void) {
  // It listens again once it's allowed to, because it wasn't told anything before.
  const on = useFeels();
  useEffect(() => {
    const swings = new Swings();
    const read = (x: number, y: number, z: number, at: number) => {
      const k = WAY / G, swing = swings.feel({ x: x * k, y: y * k, z: z * k, at }, screen.orientation?.angle ?? 0);
      if (swing) swung(...swing);
    };
    if (appShakes) {
      const moved = (e: Event) => read(...((e as CustomEvent).detail as [number, number, number, number]));
      addEventListener("popcornheads-moved", moved);
      app!.postMessage(JSON.stringify({ shake: true }));
      return () => (removeEventListener("popcornheads-moved", moved), app!.postMessage(JSON.stringify({ shake: false })));
    }
    // A computer can have the event and nothing to say in it.
    const moved = ({ acceleration: a, timeStamp }: DeviceMotionEvent) => {
      if (typeof a?.x !== "number") return;
      felt();
      read(a.x, a.y ?? 0, a.z ?? 0, timeStamp / 1000);
    };
    addEventListener("devicemotion", moved);
    return () => removeEventListener("devicemotion", moved);
  }, [on, swung]);
}

/**
 * What turns it on, for the scenery's menu and for Settings, because not everything that's on has scenery. Only on a phone where nothing has been felt yet, and null
 * everywhere else. With less motion turned on nothing comes of a shake, so there's none. `on` is what it says once that's done.
 */
export function useShakeChoice(on: string): (Choice & { run: () => void }) | null {
  const { say } = useApp(), can = useFeels();
  if (can || !ask || !matchMedia("(pointer: coarse)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const no = () => say(`Shaking is still off. To turn it on, close ${installed() ? "this app" : "your browser"}, open it again and choose Allow.`);
  return { label: "Turn on shaking", icon: ICONS.shake, run: () => void ask().then((said) => (said === "granted" ? (felt(), say(on)) : no()), no) };
}
