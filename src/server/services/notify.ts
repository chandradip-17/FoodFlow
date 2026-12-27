import type { Tx, Db } from "../db";
import { notifications } from "../db/schema";
import { publish } from "../events";

export async function notify(tx: Tx | Db, userIds: string[], n: { title: string; body: string; href?: string }) {
  if (!userIds.length) return;
  await tx.insert(notifications).values(userIds.map((userId) => ({ userId, ...n })));
  await publish(tx, userIds.map((id) => `user:${id}` as const), { type: "notification", title: n.title, body: n.body });
}
