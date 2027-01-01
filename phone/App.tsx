import * as Calendar from "expo-calendar";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { DeviceMotion } from "expo-sensors";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { Alert, Linking, StatusBar, StyleSheet, View, useColorScheme } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Down, useDown } from "./down";
import { PhoneCard } from "./modules/card";
import { PhoneIcon } from "./modules/icon";
import { PhoneShake } from "./modules/shake";

// The site, full screen, the card it hands over for the Lock Screen, the icon, the calendar and the notifications it asks for (web/src/phone.ts),
// the taps it asks for (web/src/buzz.ts), and how the phone moves while it wants to know (web/src/shaking.ts). Everything else is the site's.

const WEB = (process.env.EXPO_PUBLIC_WEB_URL ?? "https://popcornheads.frankiesimms.com").replace(/\/+$/, "");
const ours = (url: string) => url === WEB || url.startsWith(`${WEB}/`);
/** Another site, or the calendar, in its own app. */
const open = (url: string) => void Linking.openURL(url).catch(() => Alert.alert("Couldn't open that link", url));
/** "popcornheads://together", which a tap on the card opens, is /together on the site. A link to the site itself, in an email or an invite, opens its own page. */
const pathOf = (url: string | null | undefined) => (url?.startsWith("popcornheads://") ? `/${url.slice("popcornheads://".length).replace(/^\/+/, "")}` : url && ours(url) ? url.slice(WEB.length) || "/" : null);
/** The page a notification opens. The server sends its whole address (server/src/apple.ts). */
const pageOf = ({ request }: Notifications.Notification) => {
  const url = request.content.data?.url;
  return typeof url === "string" && ours(url) ? url.slice(WEB.length) || "/" : null;
};
/** One that comes while the app is open is shown as well. The server doesn't send what's already on the screen (server/src/pings.ts). */
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
/** Where Apple takes notifications for this phone. Null when iOS says no. `ask` lets it ask. */
async function addressFor(ask: boolean): Promise<string | null> {
  const { granted } = ask ? await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }) : await Notifications.getPermissionsAsync();
  return granted ? String((await Notifications.getDevicePushTokenAsync()).data) : null;
}
/** The page of the one that was tapped to open the app, when it was opened that way. */
function tapped(): string | null {
  const last = Notifications.getLastNotificationResponse();
  Notifications.clearLastNotificationResponse();
  return last && pageOf(last.notification);
}

/** The site's own page colors, light and dark. */
const PAGE = { light: "#ffe9a8", dark: "#1f0c18" }, INK = { light: "#2b1020", dark: "#fff7e0" };

/** Tells the site which icons there are, and which one is on. */
const iconsAre = async () => `window.popcornheadsIcon = ${JSON.stringify(await PhoneIcon.have())};`;

/** A day on this phone's clock. */
const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** What's on every calendar here for the next 190 days. Null when iOS says no. `ask` lets it ask. */
async function onThePhone(ask: boolean) {
  const { granted } = ask ? await Calendar.requestCalendarPermissions() : await Calendar.getCalendarPermissions();
  if (!granted) return null;
  const now = new Date();
  const events = await Calendar.listEvents(await Calendar.getCalendars(), new Date(now.getTime() - 86_400_000), new Date(now.getTime() + 190 * 86_400_000));
  return events
    // Not what's marked free or called off, and not this app's own nights, from the calendar Settings offers.
    .filter((e) => e.availability !== Calendar.Availability.FREE && e.status !== Calendar.EventStatus.CANCELED && !e.notes?.includes(WEB))
    .slice(0, 600)
    .map((e) => {
      const [start, end] = [new Date(e.startDate), new Date(e.endDate)];
      // One that lasts all day is its days, up to the day after the last.
      const days = e.allDay ? { start: dayOf(start), end: dayOf(new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1)) } : { start: start.toISOString(), end: end.toISOString() };
      return { ...days, title: (e.title ?? "").slice(0, 80) };
    });
}

/** How hard the phone has to be moved for the site to hear about it, in meters a second, every second. That's about 0.4 g, well under what counts as a swing (shared/shake.ts). */
const MOVES = 4;

void SplashScreen.preventAutoHideAsync();

export function App() {
  const web = useRef<WebView<object>>(null);
  const [first, setFirst] = useState<string | null>(null);
  const [icons, setIcons] = useState<string | null>(null);
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  /** Whether the clock and the battery are light or dark on this page. Null goes by the phone. */
  const [bars, setBars] = useState<"light" | "dark" | null>(null);
  /** A page that's been asked for, and the site may not have heard: iOS can have taken it out of memory while the app was in the background, and says so a moment after the tap. */
  const wanted = useRef<{ path: string; at: number } | null>(null), here = useRef(false);
  /** Another WebView in place of one that isn't getting anywhere. */
  const [round, setRound] = useState(0);

  useEffect(() => {
    // Without an answer the site only leaves its part about the icon out.
    void iconsAre().then(setIcons, () => setIcons(""));
    const page = tapped();
    void Linking.getInitialURL().then((url) => setFirst(page ?? pathOf(url) ?? "/"), () => setFirst(page ?? "/"));
    const go = (path: string | null) => {
      if (!path) return;
      wanted.current = { path, at: Date.now() };
      if (here.current) tell("popcornheads", path);
    };
    const heard = Linking.addEventListener("url", ({ url }) => go(pathOf(url)));
    const tap = Notifications.addNotificationResponseReceivedListener(({ notification }) => go(pageOf(notification)));
    return () => (heard.remove(), tap.remove());
  }, []);

  const again = () => web.current?.reload();
  const down = useDown(again);
  /** The page is there, so it can hear where to go. */
  const arrived = () => {
    here.current = true;
    void SplashScreen.hideAsync();
    const last = wanted.current;
    wanted.current = null;
    if (last && Date.now() - last.at < 60_000) tell("popcornheads", last.path);
  };
  useEffect(() => {
    // Whatever there is to say about it is under the icon.
    if (down.why) void SplashScreen.hideAsync();
  }, [down.why]);

  /** Tells the site something, as an event. */
  const tell = (event: string, detail: unknown) => web.current?.injectJavaScript(`dispatchEvent(new CustomEvent(${JSON.stringify(event)}, { detail: ${JSON.stringify(detail)} })); true;`);

  const motion = useRef<{ remove(): void } | null>(null);
  /** Says how the phone is moving, while it's being moved hard, and once more as it eases off. What counts as a shake is up to the site. */
  const feel = (on: boolean) => {
    motion.current?.remove();
    motion.current = null;
    if (!on) return;
    let hard = false;
    void PhoneShake.keep();
    DeviceMotion.setUpdateInterval(16);
    motion.current = DeviceMotion.addListener(({ acceleration: a }) => {
      if (!a) return;
      const was = hard;
      hard = Math.hypot(a.x, a.y, a.z) > MOVES;
      if (hard || was) tell("popcornheads-moved", [a.x, a.y, a.z, a.timestamp]);
    });
  };
  useEffect(() => () => motion.current?.remove(), []);

  const onMessage = async ({ nativeEvent: { url, data } }: WebViewMessageEvent) => {
    if (!ours(url)) return;
    const asked = JSON.parse(data) as { card?: object | null; icon?: string | null; buzz?: `${Haptics.ImpactFeedbackStyle}`; calendar?: "ask" | "read"; notify?: "ask" | "read"; read?: string; shake?: boolean; bars?: "light" | "dark" | null };
    // Which one, and when, is up to the site. A phone with haptics turned off does nothing, and that isn't worth telling anybody.
    if (asked.buzz) return void Haptics.impactAsync(asked.buzz as Haptics.ImpactFeedbackStyle).catch(() => {});
    if (asked.shake !== undefined) return feel(asked.shake);
    if (asked.bars !== undefined) return setBars(asked.bars);
    if (asked.calendar) {
      // Without an answer the site says it couldn't read it.
      tell("popcornheads-calendar", await onThePhone(asked.calendar === "ask").catch(() => null));
      return;
    }
    if (asked.notify) {
      // Getting the address takes a connection to Apple.
      tell("popcornheads-notify", await addressFor(asked.notify === "ask").catch(() => "failed"));
      return;
    }
    if (asked.read) {
      const up = await Notifications.getPresentedNotificationsAsync().catch(() => []);
      for (const n of up) if (pageOf(n)?.split("?")[0] === asked.read) void Notifications.dismissNotificationAsync(n.request.identifier).catch(() => {});
      return;
    }
    try {
      if (asked.icon !== undefined) {
        await PhoneIcon.put(asked.icon);
        const now = await iconsAre();
        setIcons(now);
        web.current?.injectJavaScript(`${now} dispatchEvent(new Event("popcornheads-icon")); true;`);
      } else if (asked.card !== undefined) await (asked.card ? PhoneCard.put(WEB, JSON.stringify(asked.card)) : PhoneCard.takeDown());
    } catch (e) {
      const why = `\n\n(${e instanceof Error ? e.message : String(e)})`;
      if (asked.icon !== undefined) Alert.alert("Couldn't change the icon", `Try again in a moment.${why}`);
      else Alert.alert("Couldn't put today's card on your Lock Screen", `Close Popcornheads and open it again to try once more.${why}`);
    }
  };

  return (
    <View style={[styles.all, { backgroundColor: PAGE[scheme] }]}>
      <StatusBar barStyle={(down.why ? null : bars) === null ? "default" : bars === "light" ? "light-content" : "dark-content"} />
      {first !== null && icons !== null && (
        // Without the <object>, its types refuse every prop.
        <WebView<object>
          key={round}
          ref={web}
          source={{ uri: WEB + first }}
          style={{ backgroundColor: PAGE[scheme] }}
          onMessage={onMessage}
          // Tells the site this app can open other apps (web/src/phone.ts), and buzz, send photos and videos, save pictures, show notifications, say how the phone moves, color the clock, and which icons it has.
          injectedJavaScriptBeforeContentLoaded={`window.popcornheadsOpensApps = window.popcornheadsBuzzes = window.popcornheadsCalendar = window.popcornheadsPhotos = window.popcornheadsVideos = window.popcornheadsSaves = window.popcornheadsNotifies = window.popcornheadsShakes = window.popcornheadsBars = true; ${icons} true;`}
          // Every address comes to onShouldStartLoadWithRequest. One that isn't listed here is opened only if iOS was told its
          // scheme ahead of time, so "googlegmail://" would do nothing.
          originWhitelist={["*"]}
          onLoadEnd={arrived}
          onLoadStart={() => ((here.current = false), setBars(null), down.started())}
          onLoad={down.finished}
          onError={down.unreached}
          onHttpError={({ nativeEvent }) => down.answered(nativeEvent.statusCode)}
          // Its own are plain white.
          renderLoading={() => <View style={[StyleSheet.absoluteFill, { backgroundColor: PAGE[scheme] }]} />}
          renderError={() => <View />}
          // The site leaves room for the notch and the home bar itself.
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          allowsBackForwardNavigationGestures
          // Holding a link would offer Safari, where they're signed out.
          allowsLinkPreview={false}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          // iOS can take the page out of memory while the app is in the background, which leaves it blank.
          onContentProcessDidTerminate={() => ((here.current = false), web.current?.reload())}
          onShouldStartLoadWithRequest={(r) => {
            if (ours(r.url) || r.isTopFrame === false || r.url === "about:blank") return true;
            open(r.url);
            return false;
          }}
          onOpenWindow={({ nativeEvent }) => open(nativeEvent.targetUrl)}
        />
      )}
      {down.why && <Down why={down.why} page={PAGE[scheme]} ink={INK[scheme]} again={down.why === "slow" ? () => setRound(round + 1) : again} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
});
