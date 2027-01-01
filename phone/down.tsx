import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

// What covers the site when its page doesn't arrive: with no connection, with one so slow that nothing has come yet, or with the server's own
// error while a new version goes online. The site can't try again by itself then, because nothing of it is here.

type Why = "offline" | "server" | "slow";
/** How long the page can take before it says so, in milliseconds. Until then there's only the icon. */
const SLOW = 8000;

/** The longest wait between two tries, in seconds. */
const MOST = 30;

/**
 * When to say the page didn't open, and trying again by itself: after 2 seconds, then twice as long each time. A slow one is left to go on, because
 * starting it over would only take longer.
 * `again` reloads. The WebView's events go to the other four, in the order it sends them: it starts, may fail, and
 * "finished" comes after an error page too.
 */
export function useDown(again: () => void) {
  const [down, setDown] = useState<{ why: Why; tries: number } | null>(null);
  const failed = useRef(false);
  const slow = useRef<ReturnType<typeof setTimeout>>(undefined);
  const retry = useRef(again);
  retry.current = again;
  useEffect(() => {
    if (!down || down.why === "slow") return;
    const wait = setTimeout(() => retry.current(), Math.min(MOST, 2 ** (down.tries + 1)) * 1000);
    return () => clearTimeout(wait);
  }, [down]);
  useEffect(() => () => clearTimeout(slow.current), []);
  const fail = (why: Why) => {
    clearTimeout(slow.current);
    failed.current = true;
    setDown((was) => ({ why, tries: was ? was.tries + 1 : 0 }));
  };
  return {
    why: down?.why ?? null,
    started: () => {
      failed.current = false;
      clearTimeout(slow.current);
      slow.current = setTimeout(() => setDown((was) => was ?? { why: "slow", tries: 0 }), SLOW);
    },
    unreached: () => fail("offline"),
    answered: (status: number) => void (status >= 500 && fail("server")),
    finished: () => {
      clearTimeout(slow.current);
      if (!failed.current) setDown(null);
    },
  };
}

const WORDS: Record<Why, string> = {
  offline: "Couldn't open Popcornheads. Check your internet connection, then try again.",
  server: "Couldn't open Popcornheads. Try again in a moment.",
  slow: "Popcornheads is taking a long time to open. Your internet connection may be slow.",
};
export function Down({ why, page, ink, again }: { why: Why; page: string; ink: string; again: () => void }) {
  return (
    <View style={[styles.all, { backgroundColor: page }]}>
      <Text style={[styles.words, { color: ink }]}>{WORDS[why]}</Text>
      <Pressable accessibilityRole="button" style={styles.button} onPress={again}>
        <Text style={styles.label}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: 20, padding: 32 },
  words: { fontSize: 18, lineHeight: 25, textAlign: "center" },
  button: { backgroundColor: "#c8203a", borderRadius: 26, minHeight: 52, justifyContent: "center", paddingHorizontal: 28 },
  label: { color: "#ffffff", fontSize: 18, fontWeight: "700" },
});
