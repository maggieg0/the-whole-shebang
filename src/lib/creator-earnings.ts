// Clicks and commission from the shopping platforms, typed in or read from a report they let you download.
import { db } from "./db";
import { startOfMonth } from "./format";

export const EARNING_SOURCES = ["ShopMy", "LTK", "Amazon", "Walmart", "Linktree", "TikTok Shop", "Other"];

export type EarningRow = { date: Date; monthly: boolean; clicks?: number; orders?: number; commissionCents?: number };
type Num = "clicks" | "orders" | "commissionCents";

/** Splits a report into cells. Handles commas, tabs, semicolons and quotes. */
function cells(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const sample = src.split(/\r?\n/).slice(0, 10).join("\n");
  const sep = ["\t", ",", ";"].map((s) => [s, sample.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); cell = ""; if (row.some(Boolean)) rows.push(row); row = []; }
    else if (c !== "\r") cell += c;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const number = (v: string) => {
  const s = v.replace(/[$,\s]|USD/gi, "");
  const m = s.match(/^(\()?(-?\d+(?:\.\d+)?)\)?$/);
  return m ? (m[1] ? -1 : 1) * Number(m[2]) : null;
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Reads 2026-12-24, 12/24/2026, Dec 24, 2026 and 2026-12 or December 2026 (a whole month). US order for slashes. */
export function readDate(v: string): { date: Date; monthly: boolean } | null {
  const make = (y: number, m: number, d: number, monthly = false) => {
    const date = new Date(Date.UTC(y < 100 ? 2000 + y : y, m - 1, d));
    return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? { date, monthly } : null;
  };
  let m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return make(+m[1], +m[2], +m[3]);
  if ((m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/))) return make(+m[3], +m[1], +m[2]);
  if ((m = v.match(/^(\d{4})-(\d{1,2})$/))) return make(+m[1], +m[2], 1, true);
  const word = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
  if ((m = v.match(/^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})/)) && word(m[1])) return make(+m[3], word(m[1]), +m[2]);
  if ((m = v.match(/^(\d{1,2}) ([A-Za-z]{3,9}),? (\d{4})/)) && word(m[2])) return make(+m[3], word(m[2]), +m[1]);
  if ((m = v.match(/^([A-Za-z]{3,9}) (\d{4})$/)) && word(m[1])) return make(+m[2], word(m[1]), 1, true);
  return null;
}

// Column names to look for, best match first.
const COLS: Record<Num | "date", RegExp[]> = {
  date: [/^date$/, /^(day|month|period)$/, /^(order|transaction|activity|click|event|created)[ _]?date$/, /^(ordered|purchased|created)( at| on)?$/, /\bdate\b/],
  clicks: [/^(total )?clicks$/, /^(link|product|outbound) clicks$/],
  orders: [/^(total )?orders$/, /^(items|units) (ordered|sold)$/, /^(items ordered|ordered items|number of orders)\b/, /^conversions$/],
  commissionCents: [/^(your |total |net )?(commissions?|earnings)( earned)?( ?\((\$|usd)\))?$/, /^(total earnings|ad fees|fees earned|commission (amount|income|earned))\b.*$/, /^(ad fees|earnings|commissions?) ?\((\$|usd)\)$/],
};
const findCol = (head: string[], want: RegExp[], skip: RegExp) => {
  for (const re of want) { const i = head.findIndex((h) => re.test(h) && !skip.test(h)); if (i >= 0) return i; }
  return -1;
};

export type Report = { rows: EarningRow[]; found: Num[]; skipped: number };

/** Reads a downloaded report. `fallbackMonth` is used when the report has no dates. Throws a plain message when it can't be read. */
export function readReport(text: string, fallbackMonth: Date | null): Report {
  const all = cells(text);
  let head = -1, idx = { date: -1, clicks: -1, orders: -1, commissionCents: -1 };
  // Reports often start with a title line, so look for the row that holds the column names.
  for (let i = 0; i < Math.min(all.length, 15); i++) {
    const h = all[i].map((c) => c.toLowerCase().replace(/[_\s]+/g, " ").trim());
    const skip = /rate|%|status|type|shipped|returned/;
    const got = { date: findCol(h, COLS.date, skip), clicks: findCol(h, COLS.clicks, skip), orders: findCol(h, COLS.orders, skip), commissionCents: findCol(h, COLS.commissionCents, skip) };
    if (got.clicks >= 0 || got.commissionCents >= 0) { head = i; idx = got; break; }
  }
  if (head < 0) throw new Error("I couldn't find a clicks or commission column in that file. Nothing was changed.");
  if (idx.date < 0 && !fallbackMonth) throw new Error("That report has no dates. Pick the month it covers and upload it again. Nothing was changed.");
  const found = (["clicks", "orders", "commissionCents"] as Num[]).filter((k) => idx[k] >= 0);
  const sums = new Map<string, EarningRow>();
  let skipped = 0;
  for (const r of all.slice(head + 1)) {
    if (/^(grand )?totals?$/i.test(r[0] ?? "")) continue;
    const when = idx.date >= 0 ? readDate(r[idx.date] ?? "") : { date: startOfMonth(fallbackMonth!), monthly: true };
    const vals = found.map((k) => [k, number(r[idx[k]] ?? "")] as const).filter((v): v is readonly [Num, number] => v[1] != null);
    if (!when || vals.length === 0) { skipped++; continue; }
    const id = `${when.date.getTime()}|${when.monthly}`;
    const row = sums.get(id) ?? { ...when };
    for (const [k, v] of vals) row[k] = (row[k] ?? 0) + (k === "commissionCents" ? Math.round(v * 100) : Math.round(v));
    sums.set(id, row);
  }
  if (sums.size === 0) throw new Error("I found the columns but no rows with numbers and dates I could read. Nothing was changed.");
  return { rows: [...sums.values()], found, skipped };
}

/**
 * Saves rows. The same source and day is replaced, never added twice, and only the numbers given change.
 * A month's total and its daily numbers can't both count, so whichever came in last wins for that month.
 */
export async function saveEarnings(userId: string, source: string, rows: EarningRow[]) {
  await db.$transaction(async (tx) => {
    const seen = new Set<string>();
    for (const r of rows) {
      const nums = (["clicks", "orders", "commissionCents"] as Num[]).filter((k) => r[k] != null);
      const from = startOfMonth(r.date), to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
      for (const k of nums) {
        const id = `${from.getTime()}|${r.monthly}|${k}`;
        if (seen.has(id)) continue;
        seen.add(id);
        await tx.creatorEarning.updateMany({ where: { userId, source, monthly: !r.monthly, date: { gte: from, lt: to } }, data: { [k]: null } });
      }
      const data = Object.fromEntries(nums.map((k) => [k, r[k]]));
      await tx.creatorEarning.upsert({
        where: { userId_source_date_monthly: { userId, source, date: r.date, monthly: r.monthly } },
        create: { userId, source, date: r.date, monthly: r.monthly, ...data },
        update: data,
      });
    }
    await tx.creatorEarning.deleteMany({ where: { userId, source, clicks: null, orders: null, commissionCents: null } });
  }, { timeout: 30_000 });
}

export type Week = { source: string; start: Date; end: Date; clicks: number; orders: number; commissionCents: number };
type Row = { source: string; date: Date; monthly: boolean; clicks: number | null; orders: number | null; commissionCents: number | null };
const DAY = 86_400_000;

/**
 * Turns weekly email totals into rows that can be added to uploaded and typed-in ones without counting anything twice.
 * - Days already covered by an uploaded report are taken off the week's total, and only the rest is added.
 * - A month that was typed in (or uploaded as one total) wins over the weeks inside it.
 * - A week that crosses into a new month is split by its number of days in each.
 */
export function weekRows(weeks: Week[], rows: Row[]): Row[] {
  const out: Row[] = [];
  for (const w of weeks) {
    const mine = rows.filter((r) => r.source === w.source);
    const days = Array.from({ length: Math.round((w.end.getTime() - w.start.getTime()) / DAY) + 1 }, (_, i) => new Date(w.start.getTime() + i * DAY));
    const byMonth = new Map<number, Row>();
    for (const k of ["clicks", "orders", "commissionCents"] as Num[]) {
      const daily = mine.filter((r) => !r.monthly && r[k] != null && r.date >= w.start && r.date <= w.end);
      const covered = new Set(daily.map((r) => r.date.getTime()));
      const left = w[k] - daily.reduce((s, r) => s + r[k]!, 0);
      const free = days.filter((d) => !covered.has(d.getTime()));
      if (free.length === 0 || (covered.size > 0 && left <= 0)) continue;
      const months = [...new Set(free.map((d) => startOfMonth(d).getTime()))];
      let given = 0;
      months.forEach((m, i) => {
        const inMonth = free.filter((d) => startOfMonth(d).getTime() === m);
        const part = i === months.length - 1 ? left - given : Math.round((left * inMonth.length) / free.length);
        given += part;
        if (mine.some((r) => r.monthly && r[k] != null && r.date.getTime() === m)) return;
        const row = byMonth.get(m) ?? { source: w.source, date: inMonth.at(-1)!, monthly: false, clicks: null, orders: null, commissionCents: null };
        row[k] = part;
        byMonth.set(m, row);
      });
    }
    out.push(...byMonth.values());
  }
  return out;
}
