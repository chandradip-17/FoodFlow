import { conflict } from "../errors";
import { addToCart } from "./cart";
import { dishesByIds } from "./catalog";
import { getOrder } from "./orders";

/** Puts an earlier order back in the cart at today's prices, skipping anything no longer sold. */
export async function reorder(userId: string, orderId: string, replace: boolean) {
  const order = await getOrder(orderId, { role: "customer", id: userId });
  const items = await dishesByIds(order.items.flatMap((i) => i.menuItemId ?? []));
  const skipped: string[] = [];
  const lines = order.items.flatMap((line) => {
    const item = items.find((i) => i.id === line.menuItemId);
    if (!item?.isAvailable || item.stock < line.quantity) { skipped.push(line.name); return []; }
    const chosen = item.groups.flatMap((g) => g.options.filter((o) => line.options.some((x) => x.group === g.name && x.name === o.name)).map((o) => o.id));
    return [{ menuItemId: item.id, quantity: line.quantity, optionIds: chosen, instructions: line.instructions, surplusOfferId: null }];
  });
  if (!lines.length) throw conflict("unavailable", "None of these dishes are available right now.");
  await addToCart({ userId }, { lines, replace, source: "reorder" });
  return { skipped };
}
