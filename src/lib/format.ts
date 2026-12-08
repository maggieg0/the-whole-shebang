// Small helpers for money and calendar dates.
// Calendar dates live in the database at midnight UTC, so we always format them in UTC.

export const TZ = process.env.APP_TIMEZONE || "America/Chicago";

export function money(cents: number | null | undefined, opts: { sign?: boolean } = {}) {
  const v = (cents ?? 0) / 100;
  const s = v.toLocaleString("en-US", { style: "currency", currency: "USD" });
  return opts.sign && v > 0 ? `+${s}` : s;
}

/** "12.50" or "$1,200" from a form -> 1250 / 120000 cents. Returns null for blank. */
export function parseMoney(input: FormDataEntryValue | null): number | null {
  if (input == null) return null;
  const cleaned = String(input).replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

export function centsToInput(cents: number | null | undefined) {
  return cents == null ? "" : (cents / 100).toFixed(2);
}

/** Today's date in the app time zone, as midnight UTC. */
export function today(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new Date(`${parts}T00:00:00.000Z`);
}

export function addDays(d: Date, days: number) {
  const r = new Date(d);
  r.setUTCDate(r.getUTCDate() + days);
  return r;
}

export function addMonths(d: Date, months: number) {
  const r = new Date(d);
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, lastDay));
  return r;
}

export function startOfMonth(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

/** "2026-12-08" from a form -> Date at midnight UTC. Returns null for blank/invalid. */
export function parseDate(input: FormDataEntryValue | null): Date | null {
  if (!input) return null;
  const s = String(input);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  return isNaN(d.getTime()) ? null : d;
}

export function dateInput(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : "";
}

export function shortDate(d: Date | null | undefined) {
  if (!d) return "";
  const t = today();
  const diff = Math.round((d.getTime() - t.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  const sameYear = d.getUTCFullYear() === t.getUTCFullYear();
  return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

export function monthLabel(d: Date) {
  return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
}

export type RepeatKind = "NONE" | "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMIANNUAL" | "YEARLY" | "MONTH_END" | "FIRST_BUSINESS_DAY" | "BUSINESS_1ST_AND_16TH";

const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
/** First weekday (Mon–Fri) on or after the given day of the given month. */
function firstWeekdayFrom(year: number, month: number, day: number) {
  let d = new Date(Date.UTC(year, month, day));
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}
const lastOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0));

/** The first date on or after `d` that fits a calendar-style rule. */
export function alignToRule(d: Date, repeat: RepeatKind): Date {
  const y = d.getUTCFullYear(), m = d.getUTCMonth();
  switch (repeat) {
    case "MONTH_END": return lastOfMonth(y, m);
    case "FIRST_BUSINESS_DAY": {
      const f = firstWeekdayFrom(y, m, 1);
      return f >= d ? f : firstWeekdayFrom(y, m + 1, 1);
    }
    case "BUSINESS_1ST_AND_16TH": {
      for (const c of [firstWeekdayFrom(y, m, 1), firstWeekdayFrom(y, m, 16), firstWeekdayFrom(y, m + 1, 1)]) if (c >= d) return c;
      return firstWeekdayFrom(y, m + 1, 1);
    }
    default: return d;
  }
}

export function nextOccurrence(d: Date, repeat: RepeatKind): Date | null {
  switch (repeat) {
    case "DAILY": return addDays(d, 1);
    case "WEEKLY": return addDays(d, 7);
    case "BIWEEKLY": return addDays(d, 14);
    case "MONTHLY": return addMonths(d, 1);
    case "QUARTERLY": return addMonths(d, 3);
    case "SEMIANNUAL": return addMonths(d, 6);
    case "YEARLY": return addMonths(d, 12);
    case "MONTH_END":
    case "FIRST_BUSINESS_DAY":
    case "BUSINESS_1ST_AND_16TH": return alignToRule(addDays(d, 1), repeat);
    default: return null;
  }
}

export const REPEAT_LABEL: Record<RepeatKind, string> = {
  NONE: "Doesn't repeat",
  DAILY: "Every day",
  WEEKLY: "Every week",
  BIWEEKLY: "Every 2 weeks",
  MONTHLY: "Every month",
  QUARTERLY: "Every 3 months",
  SEMIANNUAL: "Every 6 months",
  YEARLY: "Every year",
  MONTH_END: "Last day of every month",
  FIRST_BUSINESS_DAY: "First business day of the month",
  BUSINESS_1ST_AND_16TH: "1st business day and 1st business day after the 15th",
};

export function str(v: FormDataEntryValue | null): string {
  return v == null ? "" : String(v).trim();
}
export function optStr(v: FormDataEntryValue | null): string | null {
  const s = str(v);
  return s === "" ? null : s;
}
export function optInt(v: FormDataEntryValue | null): number | null {
  const s = str(v).replace(/,/g, "");
  if (s === "") return null;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

export function weekdayName(d: Date) {
  return d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" });
}

export function longDate(d: Date) {
  return d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
}

/** The current time of day in the app's time zone, as "HH:MM" for a time input. */
export function dayLabelTime() {
  return new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
}
