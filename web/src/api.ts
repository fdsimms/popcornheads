// Talks to the server. An error's message is written for a person and is shown as it is.

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach Popcornheads. Check your connection, then try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new ApiError(res.status, data?.error ?? "Something went wrong here. Try again in a minute.");
  return data as T;
}
export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong here. Try again.");
