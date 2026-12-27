export const ORDER_STATUSES = ["pending_payment", "placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "rejected", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type ActorRole = "customer" | "restaurant" | "delivery" | "admin" | "system";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment", placed: "Order placed", confirmed: "Restaurant confirmed", preparing: "Preparing food",
  ready: "Ready for pickup", out_for_delivery: "Out for delivery", delivered: "Delivered", rejected: "Declined by restaurant", cancelled: "Cancelled",
};
/** The happy path shown on the tracking timeline. */
export const LIFECYCLE = ["placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered"] as const satisfies readonly OrderStatus[];
export const ACTIVE: OrderStatus[] = ["placed", "confirmed", "preparing", "ready", "out_for_delivery"];
export const FINAL: OrderStatus[] = ["delivered", "rejected", "cancelled"];

/** Who may move an order from one status to the next. Anything absent is forbidden. */
const RULES: Record<OrderStatus, Partial<Record<OrderStatus, ActorRole[]>>> = {
  pending_payment: { placed: ["system"], cancelled: ["customer", "system", "admin"] },
  placed: { confirmed: ["restaurant"], rejected: ["restaurant"], cancelled: ["customer", "admin"] },
  confirmed: { preparing: ["restaurant"], cancelled: ["admin"] },
  preparing: { ready: ["restaurant"], cancelled: ["admin"] },
  ready: { out_for_delivery: ["delivery"], cancelled: ["admin"] },
  out_for_delivery: { delivered: ["delivery"] },
  delivered: {}, rejected: {}, cancelled: {},
};
export const canTransition = (from: OrderStatus, to: OrderStatus, role: ActorRole) => RULES[from][to]?.includes(role) ?? false;
export const nextInLifecycle = (s: OrderStatus): OrderStatus | null => LIFECYCLE[(LIFECYCLE as readonly OrderStatus[]).indexOf(s) + 1] ?? null;
