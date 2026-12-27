import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { env } from "./env";
import { AppError, notFound } from "./errors";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/** Decide by file contents. The browser-supplied type and name are not trusted. */
function sniff(b: Buffer): keyof typeof TYPES | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Supabase Storage when configured, otherwise the database. */
export async function storeImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new AppError(413, "too_large", "Images can be up to 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) throw new AppError(415, "type", "Use a JPG, PNG or WebP image.");
  const name = `${randomUUID()}.${kind}`;
  const e = env();
  if (e.SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY) {
    const res = await fetch(`${e.SUPABASE_URL}/storage/v1/object/${e.SUPABASE_BUCKET}/${name}`, { method: "POST", body: new Uint8Array(bytes), headers: { Authorization: `Bearer ${e.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": TYPES[kind] } });
    if (!res.ok) { console.error("Supabase upload failed", res.status); throw new AppError(502, "storage", "The image could not be stored. Try again."); }
    return `${e.SUPABASE_URL}/storage/v1/object/public/${e.SUPABASE_BUCKET}/${name}`;
  }
  await (await getDb()).insert(schema.uploads).values({ name, bytes });
  return `/api/uploads/${name}`;
}
export async function readImage(name: string) {
  const m = /^[0-9a-f-]{36}\.(jpg|png|webp)$/.exec(name);
  if (!m) throw notFound("That image");
  const [row] = await (await getDb()).select({ bytes: schema.uploads.bytes }).from(schema.uploads).where(eq(schema.uploads.name, name));
  if (!row) throw notFound("That image");
  return { bytes: row.bytes, type: TYPES[m[1] as keyof typeof TYPES] };
}
