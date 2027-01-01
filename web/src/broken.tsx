import { Component, type ErrorInfo, type ReactNode } from "react";
import { addressOf } from "./api.ts";

/**
 * What's shown when a screen can't be drawn. Without it the whole page goes blank, and the iPhone app has no way to reload. The server writes down what
 * went wrong, because nobody else would know.
 */
export class Unbroken extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override componentDidCatch(e: unknown, info: ErrorInfo) {
    const words = e instanceof Error ? (e.stack ?? e.message) : String(e);
    void fetch(addressOf("/broken"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ words: words.slice(0, 2000), where: (info.componentStack ?? "").slice(0, 1000), page: location.pathname }),
    }).catch(() => {});
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="sheet unshown">
        <main>
          <h1>Something went wrong</h1>
          <p>This screen couldn't be shown. Reloading usually helps.</p>
          <button className="btn main tall" onClick={() => location.reload()}>Reload</button>
          {/* A plain link, so it starts over with everything else gone. */}
          <a href={addressOf("/").replace(/^\/api/, "")} className="btn tall">Back to Now</a>
        </main>
      </div>
    );
  }
}
