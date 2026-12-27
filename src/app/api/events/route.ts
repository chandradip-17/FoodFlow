import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { subscribe, type Topic } from "@/server/events";
import { errorResponse } from "@/server/http";
import { restaurantOf } from "@/server/services/partner";
import { ROLES, type Role } from "@/lib/demo";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
/** Close before a serverless host cuts the request off. The browser reconnects by itself in 2 seconds. */
const LIFETIME = 280_000;

/** Server-sent events. Topics come from the session, never from the client. */
export async function GET(req: NextRequest) {
  try {
    const role = req.nextUrl.searchParams.get("as") as Role;
    if (!ROLES.includes(role)) throw new AppError(400, "role", "Unknown role.");
    const user = await requireUser(role);
    const topics: Topic[] = [`user:${user.id}`];
    if (role === "restaurant") topics.push(`restaurant:${(await restaurantOf(user.id)).id}`);
    if (role === "admin") topics.push("admin");

    const encoder = new TextEncoder();
    let stop = () => {};
    const stream = new ReadableStream({
      async start(controller) {
        const send = (text: string) => { try { controller.enqueue(encoder.encode(text)); } catch { stop(); } };
        const unsubscribe = await subscribe(topics, (event) => send(`data: ${JSON.stringify(event)}\n\n`));
        const beat = setInterval(() => send(": keep-alive\n\n"), 20_000);
        const end = () => { stop(); try { controller.close(); } catch { /* already closed */ } };
        const expiry = setTimeout(end, LIFETIME);
        stop = () => { clearInterval(beat); clearTimeout(expiry); unsubscribe(); };
        req.signal.addEventListener("abort", end);
        send("retry: 2000\nevent: ready\ndata: {}\n\n");
      },
      cancel: () => stop(),
    });
    return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
  } catch (err) {
    return errorResponse(err);
  }
}
