import { useEffect, useState } from "react";
import { useApp } from "./app.tsx";
import { iconName, iconOf } from "./appIcons.ts";
import { HomeIcon } from "./icon.tsx";
import type { Dressed } from "./parts.ts";
import { app, installed, putIcon, useAppIcon } from "./phone.ts";
import { needsHomeScreen } from "./push.ts";
import { drawn } from "./raster.tsx";
import { DEMO } from "./route.tsx";
import { codeOf } from "../../shared/outfitCode.ts";

// Your own box as the icon on your Home Screen (icon.tsx says what's on it).

/** The size an iPhone takes, in pixels. */
const SIZE = 180;
/** The icon as a PNG, because an iPhone won't take a drawing. */
const pictureOf = async (of: Dressed) => (await drawn(<HomeIcon of={of} />, SIZE, SIZE)).toDataURL("image/png");
/** The picture once it's drawn, and again when the box changes. */
function usePicture(of: Dressed | null): string | null {
  const [png, setPng] = useState<string | null>(null);
  const is = of && `${of.box} ${codeOf(of.outfit)}`;
  useEffect(() => {
    if (!of) return;
    let wanted = true;
    // Not worth a message: without it there's only the usual icon.
    void pictureOf(of).then((x) => { if (wanted) setPng(x); }, () => {});
    return () => { wanted = false; };
  }, [is]);
  return png;
}

/**
 * Makes your box the icon for whoever adds the site to their Home Screen. The iPhone reads it off the page at that moment and never again. It's the
 * picture itself and not an address, so nobody's box has to be kept on the server for it.
 */
export function useIcon() {
  const { me } = useApp();
  const png = usePicture(DEMO || installed() ? null : me);
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (!png || !link) return;
    const usual = link.href;
    link.href = png;
    return () => { link.href = usual; };
  }, [png]);
}

/** Since iOS 26, Safari has both of these put away. */
const WHERE_ADD_IS = "If you don't see Share, tap ••• first. If you don't see Add to Home Screen, tap View More.";

/**
 * What Settings says about it, or null where there's no icon to change: only an iPhone has one, and a version of the app from before there were icons, or
 * before there was one for this, has nothing to offer. The demo has no Settings.
 */
export function useIconRow(): { head: string; now: string } | null {
  const { me } = useApp();
  const has = useAppIcon(), name = iconName(iconOf(me));
  if (app) return has?.all.includes(name) ? { head: "The app's icon", now: has.now === name ? "Matches your popcornhead" : has.now ? "How your popcornhead used to look" : "The usual one" } : null;
  if (!needsHomeScreen() && !(installed() && /iPhone|iPad/.test(navigator.userAgent))) return null;
  return { head: "On your Home Screen", now: "Your popcornhead can be the icon" };
}

/** `/settings/icon`: what the icon would look like now, and how to get it. */
export function OnHomeScreen() {
  const { me } = useApp();
  if (!useIconRow()) return <p>You can only change the icon on an iPhone.</p>;
  if (app) return <InApp />;
  return (
    <section className="stack">
      <div className="item icon">
        <Icon of={me} />
        <span>{installed() ? "The icon stays as it was when you added the app. To get this one, add the app again." : `Your popcornhead is the icon. To add it, tap Share, then Add to Home Screen. ${WHERE_ADD_IS}`}</span>
      </div>
      {installed() && (
        // The old one goes last, so there's always one that's signed in.
        <ol className="steps">
          <li>Open {location.host} in Safari and sign in.</li>
          <li>Tap Share, then Add to Home Screen. {WHERE_ADD_IS}</li>
          <li>Open the new one, sign in, and turn notifications on.</li>
          <li>Remove the old one.</li>
        </ol>
      )}
    </section>
  );
}
/** The same in the iPhone app, where a tap changes it. */
function InApp() {
  const { me } = useApp();
  const has = useAppIcon()!;
  const of = iconOf(me), name = iconName(of);
  return (
    <section className="stack">
      <div className="item icon">
        <Icon of={of} />
        <div className="lines">
          <span>{has.now === name ? "The icon matches your popcornhead's color and hat." : "The icon can match your popcornhead's color and hat."}</span>
          {of.outfit.hat !== me.outfit.hat && <span>There's no icon with your hat, so it's left off.</span>}
        </div>
      </div>
      {has.now !== name && <button className="btn" onClick={() => putIcon(name)}>Use this icon</button>}
      {has.now && <button className="link" onClick={() => putIcon(null)}>Go back to the usual icon</button>}
    </section>
  );
}
function Icon({ of }: { of: Dressed }) {
  const png = usePicture(of);
  return png ? <img src={png} alt="Your popcornhead as an icon" /> : <span />;
}
