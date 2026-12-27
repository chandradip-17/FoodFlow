import { notFound } from "next/navigation";
import { AppError } from "./errors";
/** Turns a service "not found" or "forbidden" into the 404 page, so a guessed id reveals nothing. */
export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) { if (e instanceof AppError && (e.status === 404 || e.status === 403)) notFound(); throw e; }
}
