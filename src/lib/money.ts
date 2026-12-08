import { db } from "./db";
import { addMonths, startOfMonth } from "./format";

/** Totals for one month: income, spending, and spending per budget category. */
export async function monthSummary(userId: string, month: Date) {
  const from = startOfMonth(month);
  const to = addMonths(from, 1);
  const [categories, byCat, byType] = await Promise.all([
    db.budgetCategory.findMany({ where: { userId }, orderBy: { name: "asc" } }),
    db.transaction.groupBy({
      by: ["categoryId"],
      where: { userId, type: "EXPENSE", date: { gte: from, lt: to } },
      _sum: { amountCents: true },
    }),
    db.transaction.groupBy({
      by: ["type"],
      where: { userId, date: { gte: from, lt: to } },
      _sum: { amountCents: true },
    }),
  ]);
  const spentBy = new Map(byCat.map((r) => [r.categoryId, r._sum.amountCents ?? 0]));
  const spent = byType.find((r) => r.type === "EXPENSE")?._sum.amountCents ?? 0;
  const income = byType.find((r) => r.type === "INCOME")?._sum.amountCents ?? 0;
  const budgeted = categories.reduce((s, c) => s + c.monthlyLimitCents, 0);
  // Only spending in categories that have a limit counts against the budget.
  const budgetSpent = categories.reduce((s, c) => s + (c.monthlyLimitCents > 0 ? spentBy.get(c.id) ?? 0 : 0), 0);
  return {
    from,
    to,
    spent,
    income,
    budgeted,
    budgetSpent,
    uncategorized: spentBy.get(null) ?? 0,
    categories: categories.map((c) => ({ ...c, spent: spentBy.get(c.id) ?? 0 })),
  };
}
