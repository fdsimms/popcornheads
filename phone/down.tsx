import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

// What covers the site when its page doesn't arrive: with no connection, or with the server's own error while a new
// version goes online. The site can't try again by itself then, because nothing of it is here.

/** The longest wait between two tries, in seconds. */
const MOST = 30;

/**
 * When to say the page didn't open, and trying again by itself: after 2 seconds, then twice as long each time.
 * `again` reloads. The WebView's events go to the other four, in the order it sends them: it starts, may fail, and
 * "finished" comes after an error page too.
 */
export function useDown(again: () => void) {
  const [down, setDown] = useState<{ why: "offline" | "server"; tries: number } | null>(null);
  const failed = useRef(false);
  const retry = useRef(again);
  retry.current = again;
  useEffect(() => {
    if (!down) return;
    const wait = setTimeout(() => retry.current(), Math.min(MOST, 2 ** (down.tries + 1)) * 1000);
    return () => clearTimeout(wait);
  }, [down]);
  const fail = (why: "offline" | "server") => {
    failed.current = true;
    setDown((was) => ({ why, tries: was ? was.tries + 1 : 0 }));
  };
  return {
    why: down?.why ?? null,
    started: () => void (failed.current = false),
    unreached: () => fail("offline"),
    answered: (status: number) => void (status >= 500 && fail("server")),
    finished: () => void (failed.current || setDown(null)),
  };
}

export function Down({ why, page, ink, again }: { why: "offline" | "server"; page: string; ink: string; again: () => void }) {
  return (
    <View style={[styles.all, { backgroundColor: page }]}>
      <Text style={[styles.words, { color: ink }]}>Couldn't open Popcornheads. {why === "offline" ? "Check your internet connection, then try again." : "Try again in a moment."}</Text>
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
