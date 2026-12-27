import { route } from "@/server/http";
import { readImage } from "@/server/storage";

export const GET = route(async (_req, { name }) => {
  const { bytes, type } = await readImage(name);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
});
