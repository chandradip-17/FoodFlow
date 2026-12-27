import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";

type Ctx = { params: Promise<Record<string, string>> };

/** Wraps a route: same-origin check on writes, and errors that never leak internals. */
export const route = (fn: (req: NextRequest, params: Record<string, string>) => Promise<unknown>) =>
  async (req: NextRequest, ctx: Ctx) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) assertSameOrigin(req);
      const out = await fn(req, (await ctx.params) ?? {});
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };

export function errorResponse(err: unknown) {
  if (err instanceof AppError) return NextResponse.json({ error: { code: err.code, message: err.message, ...err.details } }, { status: err.status });
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: { code: "invalid", message: err.issues[0]?.message ?? "Check the form and try again.", fields } }, { status: 400 });
  }
  const ref = crypto.randomUUID().slice(0, 8);
  console.error(`[${ref}]`, err);
  return NextResponse.json({ error: { code: "internal", message: `Something went wrong on our side. Reference ${ref}.` } }, { status: 500 });
}

function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) throw new AppError(403, "cross_origin", "Cross-site requests are not allowed.");
}

export async function body<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => { throw new AppError(400, "bad_json", "The request body was not valid JSON."); });
  return schema.parse(json);
}
export const clientIp = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
