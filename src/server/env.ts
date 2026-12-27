import { z } from "zod";

const blank = (v: unknown) => (v === "" ? undefined : v);
const opt = z.preprocess(blank, z.string().optional());

const schema = z.object({
  DEMO_MODE: z.preprocess((v) => v === "true", z.boolean()),
  DATABASE_URL: opt,
  PGLITE_DIR: opt,
  AI_PROVIDER: z.preprocess(blank, z.enum(["anthropic", "openai"]).optional()),
  AI_API_KEY: opt,
  AI_MODEL: opt, // anthropic defaults to claude-opus-5-6; other providers must name one
  AI_BASE_URL: opt,
  RAZORPAY_KEY_ID: opt,
  RAZORPAY_KEY_SECRET: opt,
  RAZORPAY_WEBHOOK_SECRET: opt,
  SUPABASE_URL: opt,
  SUPABASE_SERVICE_ROLE_KEY: opt,
  SUPABASE_BUCKET: z.preprocess(blank, z.string().default("menu-images")),
  RESEND_API_KEY: opt,
  EMAIL_FROM: opt,
  APP_URL: z.preprocess(blank, z.string().default("http://localhost:3000")),
});

/** Read lazily so tests can set variables before first use. */
export const env = () => {
  const e = schema.parse(process.env);
  if (e.AI_PROVIDER === "anthropic") e.AI_MODEL ??= "claude-opus-5-6";
  return e;
};
export const isDemo = () => env().DEMO_MODE;
export const razorpayEnabled = () => Boolean(env().RAZORPAY_KEY_ID && env().RAZORPAY_KEY_SECRET);
export const aiEnabled = () => Boolean(env().AI_PROVIDER && env().AI_API_KEY && env().AI_MODEL);
