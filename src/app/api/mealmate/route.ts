import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { ensureOwner, getOwner } from "@/server/auth/session";
import { getLocation } from "@/server/services/location";
import { askMealMate, chatHistory, clearChat } from "@/server/services/meals";
import { mealmateSchema } from "@/lib/schemas";

export const GET = route(async () => ({ messages: await chatHistory(await getOwner()) }));
export const POST = route(async (req) => {
  const { message } = await body(req, mealmateSchema);
  await rateLimit(`mealmate:${clientIp(req)}`, 60, 600);
  return { messages: await askMealMate(message, await ensureOwner(), await getLocation()) };
});
export const DELETE = route(async () => clearChat(await getOwner()));
