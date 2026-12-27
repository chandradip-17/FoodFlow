import { route } from "@/server/http";
import { requireDemo, resetDemo } from "@/server/services/demo";

export const POST = route(async () => {
  requireDemo();
  await resetDemo();
});
