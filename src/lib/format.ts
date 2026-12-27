export const rupees = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(paise / 100);

/** Axis ticks and tiles: ₹1.2L, ₹45K */
export const rupeesShort = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 }).format(paise / 100);

const TZ = "Asia/Kolkata";
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o });
export const time = (d: Date | string) => fmt({ hour: "numeric", minute: "2-digit" }).format(new Date(d));
export const day = (d: Date | string) => fmt({ day: "numeric", month: "short" }).format(new Date(d));
export const dayTime = (d: Date | string) => `${day(d)}, ${time(d)}`;
export const hourIST = (d = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(d));

const IST = 5.5 * 3600_000;
/** UTC instant of IST midnight, `offsetDays` from today. */
export function startOfDayIST(offsetDays = 0, now = new Date()) {
  const local = new Date(now.getTime() + IST);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + offsetDays) - IST);
}
export const endOfTodayIST = () => new Date(startOfDayIST(1).getTime() - 60_000);
export const orderCode = (n: number) => `FF-${1000 + n}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
