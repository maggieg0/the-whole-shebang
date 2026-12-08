import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { monthSummary } from "@/lib/money";
import { addMonths, centsToInput, dateInput, monthLabel, money, shortDate, startOfMonth, today } from "@/lib/format";
import { AddPanel, Card, Field, PageHeader, ProgressBar } from "@/components/ui";
import { addTransaction, deleteCategory, deleteTransaction, saveCategory } from "./actions";

export const metadata = { title: "Money & spending" };

function parseMonth(m?: string) {
  if (m && /^\d{4}-\d{2}$/.test(m)) return new Date(`${m}-01T00:00:00.000Z`);
  return startOfMonth(today());
}
const monthParam = (d: Date) => d.toISOString().slice(0, 7);

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).m);
  const s = await monthSummary(user.id, month);
  const txns = await db.transaction.findMany({
    where: { userId: user.id, date: { gte: s.from, lt: s.to } },
    include: { category: true },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  const isThisMonth = monthParam(month) === monthParam(today());
  const left = s.income - s.spent;

  return (
    <>
      <PageHeader emoji="💰" title="Money & spending" subtitle="Your budget and everything you spend">
        <div className="flex items-center gap-1 text-sm">
          <Link className="btn-ghost" href={`/money?m=${monthParam(addMonths(month, -1))}`}>‹</Link>
          <span className="min-w-32 text-center font-medium">{monthLabel(month)}</span>
          <Link className="btn-ghost" href={`/money?m=${monthParam(addMonths(month, 1))}`}>›</Link>
        </div>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Spent" value={money(s.spent)} />
        <Stat label="Budget" value={money(s.budgeted)} sub={s.budgeted ? `${money(s.budgeted - s.budgetSpent)} left` : "Set limits below"} />
        <Stat label="Income" value={money(s.income)} />
        <Stat label="Income − spending" value={money(left)} tone={left < 0 ? "bad" : "good"} />
      </div>

      <AddPanel label="Log spending or income" open={isThisMonth && txns.length === 0}>
        <form action={addTransaction} className="grid gap-3 sm:grid-cols-6">
          <Field label="What was it?" className="sm:col-span-3">
            <input className="input" name="description" required placeholder="e.g. Target run" />
          </Field>
          <Field label="Amount" className="sm:col-span-1">
            <input className="input" name="amount" inputMode="decimal" required placeholder="0.00" />
          </Field>
          <Field label="Date" className="sm:col-span-2">
            <input className="input" type="date" name="date" defaultValue={dateInput(isThisMonth ? today() : s.from)} />
          </Field>
          <Field label="Type" className="sm:col-span-2">
            <select className="input" name="type">
              <option value="EXPENSE">Spending</option>
              <option value="INCOME">Income</option>
            </select>
          </Field>
          <Field label="Category (for spending)" className="sm:col-span-4">
            <select className="input" name="categoryId">
              <option value="">No category</option>
              {s.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-6"><button className="btn">Add</button></div>
        </form>
      </AddPanel>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card title="Budget by category">
            <ul className="space-y-3">
              {s.categories.map((c) => (
                <li key={c.id}>
                  <details>
                    <summary className="cursor-pointer list-none">
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{c.name}</span>
                        <span className={c.monthlyLimitCents && c.spent > c.monthlyLimitCents ? "font-medium text-rose-600" : "text-stone-500"}>
                          {money(c.spent)}{c.monthlyLimitCents ? ` / ${money(c.monthlyLimitCents)}` : ""}
                        </span>
                      </div>
                      {c.monthlyLimitCents > 0 && <ProgressBar value={c.spent} max={c.monthlyLimitCents} />}
                    </summary>
                    <form action={saveCategory} className="mt-2 flex items-end gap-2 rounded-xl bg-stone-50 p-2">
                      <input type="hidden" name="id" value={c.id} />
                      <Field label="Name" className="flex-1"><input className="input" name="name" defaultValue={c.name} /></Field>
                      <Field label="Monthly limit" className="w-28"><input className="input" name="limit" inputMode="decimal" defaultValue={centsToInput(c.monthlyLimitCents)} /></Field>
                      <button className="btn">Save</button>
                      <button formAction={deleteCategory} className="btn-danger">Delete</button>
                    </form>
                  </details>
                </li>
              ))}
              {s.uncategorized > 0 && (
                <li className="flex justify-between text-sm text-stone-500"><span>No category</span><span>{money(s.uncategorized)}</span></li>
              )}
            </ul>
            <form action={saveCategory} className="mt-4 flex items-end gap-2 border-t border-stone-100 pt-3">
              <Field label="New category" className="flex-1"><input className="input" name="name" required /></Field>
              <Field label="Limit" className="w-24"><input className="input" name="limit" inputMode="decimal" placeholder="0" /></Field>
              <button className="btn">Add</button>
            </form>
            <p className="mt-2 text-xs text-stone-400">Tap a category to rename it or change its limit.</p>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card title={`Spending log · ${txns.length} entries`}>
            {txns.length === 0 ? (
              <p className="text-sm text-stone-500">Nothing logged for {monthLabel(month)} yet.</p>
            ) : (
              <ul className="-mx-4 divide-y divide-stone-100">
                {txns.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-4 py-2">
                    <div className="w-16 shrink-0 text-xs text-stone-500">{shortDate(t.date)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">{t.description}</div>
                      <div className="text-xs text-stone-500">{t.type === "INCOME" ? "Income" : t.category?.name ?? "No category"}{t.billId ? " · bill" : ""}</div>
                    </div>
                    <div className={`text-sm font-medium ${t.type === "INCOME" ? "text-emerald-600" : ""}`}>
                      {t.type === "INCOME" ? "+" : ""}{money(t.amountCents)}
                    </div>
                    <form action={deleteTransaction}>
                      <input type="hidden" name="id" value={t.id} />
                      <button aria-label="Delete" className="btn-danger">✕</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`mt-1 text-xl font-semibold ${tone === "bad" ? "text-rose-600" : tone === "good" ? "text-emerald-600" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-stone-500">{sub}</div>}
    </div>
  );
}
