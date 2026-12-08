import type { AccountBalance, MoneyAccount } from "@prisma/client";
import { db } from "./db";
import { addMonths, startOfMonth, today } from "./format";

export const ACCOUNT_KINDS: { key: string; title: string; debt: boolean }[] = [
  { key: "CASH", title: "Checking & cash", debt: false },
  { key: "SAVINGS", title: "Savings", debt: false },
  { key: "INVESTMENT", title: "Investments", debt: false },
  { key: "RETIREMENT", title: "Retirement (401k, IRA)", debt: false },
  { key: "PROPERTY", title: "Car & valuables", debt: false },
  { key: "OTHER_ASSET", title: "Other things you own", debt: false },
  { key: "CARD", title: "Credit cards", debt: true },
  { key: "LOAN", title: "Loans (car, personal)", debt: true },
  { key: "OTHER_DEBT", title: "Other balances owed", debt: true },
];
export const isDebt = (kind: string) => ACCOUNT_KINDS.find((k) => k.key === kind)?.debt ?? false;
export const kindName = (kind: string) => ACCOUNT_KINDS.find((k) => k.key === kind)?.title ?? kind;

export type AccountWith = MoneyAccount & { balances: AccountBalance[] };

export async function accountsWithBalances(userId: string, where: object = {}) {
  return db.moneyAccount.findMany({ where: { userId, ...where }, include: { balances: { orderBy: { date: "asc" } } }, orderBy: { createdAt: "asc" } }) as Promise<AccountWith[]>;
}

/** The latest balance on or before a date (null if none yet). */
export function balanceAt(a: AccountWith, d: Date) {
  let v: number | null = null;
  for (const b of a.balances) { if (b.date <= d) v = b.cents; else break; }
  return v;
}
export const latest = (a: AccountWith) => a.balances.at(-1)?.cents ?? null;
export const first = (a: AccountWith) => a.balances[0]?.cents ?? null;

/** Month-end points from the first balance until now: f(accounts, date) → value. */
export function monthlySeries(accounts: AccountWith[], f: (d: Date) => number, maxMonths = 24) {
  const dates = accounts.flatMap((a) => a.balances.map((b) => b.date));
  if (!dates.length) return [];
  const t = today();
  let m = startOfMonth(new Date(Math.min(...dates.map((d) => d.getTime()))));
  const out: { label: string; value: number }[] = [];
  while (m <= t) {
    const next = addMonths(m, 1);
    const end = next > t ? t : new Date(next.getTime() - 86400000);
    out.push({ label: m.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" }), value: f(end) });
    m = next;
  }
  return out.slice(-maxMonths);
}
