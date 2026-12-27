import { EventEmitter } from "node:events";
import { sql } from "drizzle-orm";
import { dbHandle, type Db, type Tx } from "./db";

/**
 * Real-time: services call publish() inside their transaction. Postgres delivers NOTIFY only
 * after commit, so a screen can never refresh into data that was rolled back.
 */
export type LiveEvent = { type: "order" | "assignment" | "notification" | "menu"; orderId?: string; title?: string; body?: string };
export type Topic = `user:${string}` | `restaurant:${string}` | "admin";
const CHANNEL = "foodflow_live";

export const publish = (tx: Db | Tx, topics: Topic[], event: LiveEvent) =>
  tx.execute(sql`select pg_notify(${CHANNEL}, ${JSON.stringify({ topics, event })})`);

const g = globalThis as typeof globalThis & { __foodflowBus?: Promise<EventEmitter> };
function bus() {
  g.__foodflowBus ??= (async () => {
    const emitter = new EventEmitter().setMaxListeners(0);
    await (await dbHandle()).listen(CHANNEL, (payload) => {
      const { topics, event } = JSON.parse(payload) as { topics: Topic[]; event: LiveEvent };
      for (const t of topics) emitter.emit(t, event);
    });
    return emitter;
  })().catch((e) => { g.__foodflowBus = undefined; throw e; });
  return g.__foodflowBus;
}

export async function subscribe(topics: Topic[], fn: (e: LiveEvent) => void) {
  const emitter = await bus();
  topics.forEach((t) => emitter.on(t, fn));
  return () => topics.forEach((t) => emitter.off(t, fn));
}
