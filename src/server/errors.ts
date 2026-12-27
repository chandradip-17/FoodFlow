/** Expected failures with a message that is safe to show. Anything else becomes a generic 500. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, unknown>) { super(message); }
}
export const notFound = (what = "That") => new AppError(404, "not_found", `${what} could not be found.`);
export const conflict = (code: string, message: string, details?: Record<string, unknown>) => new AppError(409, code, message, details);
export const forbidden = () => new AppError(403, "forbidden", "You do not have access to this.");
