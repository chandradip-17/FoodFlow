/** Browser-side fetch for our own REST API. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details: Record<string, unknown> = {}) { super(message); }
  get fields() { return (this.details.fields ?? {}) as Record<string, string>; }
}
export async function api<T = unknown>(path: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", data?: unknown): Promise<T> {
  const form = data instanceof FormData;
  const res = await fetch(`/api${path}`, { method, body: data === undefined ? undefined : form ? data : JSON.stringify(data), headers: data === undefined || form ? undefined : { "Content-Type": "application/json" } })
    .catch(() => { throw new ApiError(0, "offline", "You seem to be offline. Check your connection and try again."); });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const { code = "internal", message = "Something went wrong. Please try again.", ...rest } = json?.error ?? {};
    throw new ApiError(res.status, code, message, rest);
  }
  return json as T;
}
export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
