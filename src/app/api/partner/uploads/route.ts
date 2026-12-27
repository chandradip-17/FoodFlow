import { route } from "@/server/http";
import { requireRestaurant } from "@/server/services/partner";
import { rateLimit } from "@/server/auth/rate-limit";
import { AppError } from "@/server/errors";
import { storeImage } from "@/server/storage";

export const POST = route(async (req) => {
  const { restaurant } = await requireRestaurant();
  await rateLimit(`upload:${restaurant.id}`, 40, 3600);
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw new AppError(400, "file", "Choose an image to upload.");
  return { url: await storeImage(file) };
});
