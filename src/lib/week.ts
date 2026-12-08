import { addDays, addMonths, today } from "./format";

/** The Sunday a weekly review belongs to: today if it's Sunday, otherwise the most recent Sunday. */
export function reviewSunday(d: Date = today()) {
  return addDays(d, -d.getUTCDay());
}

export type Cadence = "WEEK" | "MONTH" | "QUARTER" | "HALF" | "YEAR";

export const CADENCES: Record<Cadence, { label: string; noun: string; months: number; when: string }> = {
  WEEK: { label: "Weekly", noun: "week", months: 0, when: "Sundays" },
  MONTH: { label: "Monthly", noun: "month", months: 1, when: "First days of each month" },
  QUARTER: { label: "Quarterly", noun: "quarter", months: 3, when: "January, April, July, October" },
  HALF: { label: "6-Month", noun: "half year", months: 6, when: "January and July" },
  YEAR: { label: "Yearly", noun: "year", months: 12, when: "January" },
};
export const CADENCE_KEYS = Object.keys(CADENCES) as Cadence[];
export const isCadence = (c: unknown): c is Cadence => typeof c === "string" && c in CADENCES;

/** First day of the period a review belongs to (the Sunday for weekly ones, the 1st of the month/quarter/half/year otherwise). */
export function periodStart(c: Cadence, d: Date = today()) {
  if (c === "WEEK") return reviewSunday(d);
  const m = CADENCES[c].months;
  const month = d.getUTCMonth();
  return new Date(Date.UTC(d.getUTCFullYear(), month - (month % m), 1));
}

/** Moves a period start forward or back by n periods. */
export function shiftPeriod(c: Cadence, start: Date, n: number) {
  return c === "WEEK" ? addDays(start, 7 * n) : addMonths(start, CADENCES[c].months * n);
}

/** The biggest review that's due at the start of this month (yearly in January, 6-month in July…). */
export function dueCadenceForMonth(d: Date = today()): Cadence {
  const m = d.getUTCMonth();
  if (m === 0) return "YEAR";
  if (m === 6) return "HALF";
  if (m % 3 === 0) return "QUARTER";
  return "MONTH";
}

export const INBOX_STEP = "Clear the Quick Add Inbox: sort every item where it belongs";

const WEEKLY = [
  INBOX_STEP,
  "Look over the calendar for the week",
  "Check bills due this week",
  "Plan meals and make the grocery list",
  "Check the pantry and fridge for anything expiring",
  "Check the budget and pending charges",
  "Clear and sort email",
  "Quick home reset: laundry, tidy, trash",
  "Pick 3 priorities for the week",
  "Lay out what's needed for Monday",
];
const MONTHLY = [
  INBOX_STEP,
  "Money check-in: spending vs budget, bills, savings, anything unusual",
  "Review every subscription: keep or cancel",
  "Check returns and warranty deadlines",
  "Check packages still on the way",
  "Look at the month ahead on the calendar",
  "Update savings goals and balances",
  "Back up photos and files",
  "Deep clean one area of the apartment",
  "Pick 3 priorities for the month",
];
const QUARTERLY = [
  "Check progress on this year's goals",
  "Check credit score and 401(k)",
  "Review brand partnerships and content results",
  "Clean out closet and pantry",
];
const HALF = [
  "Schedule doctor, dentist and eye checkups that are due",
  "Check renewals: car registration, license or ID, passport",
  "Review insurance: car, renters, health",
  "Car check: tires, oil, wipers",
];
const YEARLY = [
  "Gather tax documents: W-2s, 1099s, giving records",
  "Set goals and a word for the new year",
  "Update budget categories and limits",
  "Review all accounts and passwords",
  "Look back at the year's journal highs and answered prayers",
];

export function resetItems(c: Cadence) {
  switch (c) {
    case "WEEK": return WEEKLY;
    case "MONTH": return MONTHLY;
    case "QUARTER": return [...MONTHLY, ...QUARTERLY];
    case "HALF": return [...MONTHLY, ...QUARTERLY, ...HALF];
    case "YEAR": return [...MONTHLY, ...QUARTERLY, ...HALF, ...YEARLY];
  }
}

/** Rough monthly cost of a recurring charge. */
export function monthlyCost(cents: number, repeat: string) {
  switch (repeat) {
    case "WEEKLY": return Math.round((cents * 52) / 12);
    case "BIWEEKLY": return Math.round((cents * 26) / 12);
    case "QUARTERLY": return Math.round(cents / 3);
    case "SEMIANNUAL": return Math.round(cents / 6);
    case "YEARLY": return Math.round(cents / 12);
    case "NONE": return 0;
    default: return cents;
  }
}
