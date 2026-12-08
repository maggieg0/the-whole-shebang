// The time window every sync looks at.
export const MAIL_DAYS_BACK = 10;
export const EVENT_DAYS_BACK = 1;
export const EVENT_DAYS_AHEAD = 21; // far enough to see an upcoming trip for the weather
export const MAX_MESSAGES = 75;

export function syncWindow(now = new Date()) {
  const day = 86_400_000;
  return {
    mailSince: new Date(now.getTime() - MAIL_DAYS_BACK * day),
    eventsFrom: new Date(now.getTime() - EVENT_DAYS_BACK * day),
    eventsTo: new Date(now.getTime() + EVENT_DAYS_AHEAD * day),
  };
}

/** Run promises with a small concurrency limit (providers rate-limit bursts). */
export async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

export function parseFrom(v: string): { name: string; email: string } {
  const m = v.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || m[2].trim(), email: m[2].trim().toLowerCase() };
  return { name: v.trim(), email: v.trim().toLowerCase() };
}

/** All-day dates come as YYYY-MM-DD; keep them as midnight UTC like the rest of the app. */
export const dateOnly = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`);

/** An all-day date that a server turned into a moment. Midnight UTC stays as is; otherwise use the app's local date. */
export function allDayDate(d: Date) {
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) return d;
  const tz = process.env.APP_TIMEZONE || "America/Chicago";
  return dateOnly(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d));
}
