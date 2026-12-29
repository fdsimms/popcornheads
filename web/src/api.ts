import { BASE } from "./route.tsx";
import { KNOWS_KINDS } from "../../shared/kinds.ts";
import { readAnswer } from "../../shared/outfit.ts";

// Talks to the server. An error's message is written for a person and is shown as it is.

/** Where the server answers about something. In the demo, that's the demo's own group. */
export const addressOf = (path: string) => `/api${BASE}${path}`;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** `last` is for something sent as the page is being left, which would otherwise be cut off. */
export async function api<T>(method: "GET" | "POST", path: string, body?: unknown, last = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(addressOf(path), {
      method,
      headers: { [KNOWS_KINDS]: "1", ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
      signal: AbortSignal.timeout(20_000),
      keepalive: last,
    });
  } catch {
    throw new ApiError(0, "Couldn't connect. Check your internet connection, then try again.");
  }
  const data = (await res.text().then(readAnswer).catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || data === null) throw new ApiError(res.status, data?.error ?? "Something went wrong here. Try again in a minute.");
  return data;
}
/** Sends a file by itself, telling `far` how much of it has gone, from 0 to 1. Only this older way of asking can say so. */
export function sendFile(path: string, file: Blob, type: string, far: (part: number) => void, stop: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    const x = new XMLHttpRequest();
    x.open("PUT", addressOf(path));
    x.setRequestHeader("Content-Type", type);
    x.timeout = 10 * 60_000;
    x.upload.onprogress = (e) => far(e.loaded / e.total);
    x.onload = () => {
      if (x.status === 200) return done();
      const said = (() => { try { return (JSON.parse(x.responseText) as { error?: string }).error; } catch { return undefined; } })();
      fail(new ApiError(x.status, said ?? "Something went wrong here. Try again in a minute."));
    };
    x.onerror = x.ontimeout = () => fail(new ApiError(0, "Couldn't connect. Check your internet connection, then try again."));
    stop.addEventListener("abort", () => x.abort());
    x.send(file);
  });
}
export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong here. Try again.");
