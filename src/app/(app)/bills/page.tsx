import type { Bill, BudgetCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, centsToInput, dateInput, money, REPEAT_LABEL, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, PageHeader } from "@/components/ui";
import { addBill, deleteBill, payBill, updateBill } from "./actions";

export const metadata = { title: "Bills" };

function BillFields({ bill, categories }: { bill?: Bill; categories: BudgetCategory[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Bill" className="sm:col-span-3">
        <input className="input" name="name" required defaultValue={bill?.name} placeholder="e.g. Rent, Phone, Netflix" />
      </Field>
      <Field label="Amount" className="sm:col-span-1">
        <input className="input" name="amount" inputMode="decimal" defaultValue={centsToInput(bill?.amountCents)} placeholder="0.00" />
      </Field>
      <Field label="Next due" className="sm:col-span-2">
        <input className="input" type="date" name="dueDate" required defaultValue={dateInput(bill?.dueDate ?? today())} />
      </Field>
      <Field label="How often" className="sm:col-span-2">
        <select className="input" name="repeat" defaultValue={bill?.repeat ?? "MONTHLY"}>
          {(["MONTHLY", "WEEKLY", "YEARLY", "NONE"] as const).map((r) => (
            <option key={r} value={r}>{r === "NONE" ? "Just once" : REPEAT_LABEL[r]}</option>
          ))}
        </select>
      </Field>
      <Field label="Budget category" className="sm:col-span-2">
        <select className="input" name="categoryId" defaultValue={bill?.categoryId ?? ""}>
          <option value="">Bills & utilities</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <label className="flex items-center gap-2 self-end pb-2 text-sm sm:col-span-2">
        <input type="checkbox" name="autopay" defaultChecked={bill?.autopay} className="h-4 w-4 accent-fuchsia-600" /> On autopay
      </label>
      <Field label="Notes (account #, website…)" className="sm:col-span-6">
        <input className="input" name="notes" defaultValue={bill?.notes ?? ""} />
      </Field>
    </div>
  );
}

export default async function BillsPage() {
  const user = await requireUser();
  const [bills, categories, recent] = await Promise.all([
    db.bill.findMany({ where: { userId: user.id, active: true }, include: { category: true }, orderBy: { dueDate: "asc" } }),
    db.budgetCategory.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
    db.transaction.findMany({ where: { userId: user.id, billId: { not: null } }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const t = today();
  const week = addDays(t, 7);
  const groups = [
    { label: "Overdue", tone: "text-rose-600", list: bills.filter((b) => b.dueDate < t) },
    { label: "Due in the next 7 days", tone: "text-amber-600", list: bills.filter((b) => b.dueDate >= t && b.dueDate <= week) },
    { label: "Later", tone: "text-stone-600", list: bills.filter((b) => b.dueDate > week) },
  ];
  const monthly = bills.reduce((s, b) => s + (b.repeat === "MONTHLY" ? b.amountCents : b.repeat === "WEEKLY" ? Math.round((b.amountCents * 52) / 12) : b.repeat === "YEARLY" ? Math.round(b.amountCents / 12) : 0), 0);

  return (
    <>
      <PageHeader emoji="🧾" title="Bills" subtitle={`About ${money(monthly)} a month in recurring bills`} />
      <AddPanel label="Add a bill" open={bills.length === 0}>
        <form action={addBill} className="space-y-3">
          <BillFields categories={categories} />
          <button className="btn">Add bill</button>
        </form>
      </AddPanel>

      {bills.length === 0 && <Empty>No bills yet. Add rent, phone, subscriptions, insurance…</Empty>}

      <div className="space-y-6">
        {groups.filter((g) => g.list.length).map((g) => (
          <section key={g.label}>
            <h2 className={`mb-2 text-sm font-semibold ${g.tone}`}>{g.label}</h2>
            <ul className="card divide-y divide-stone-100">
              {g.list.map((b) => (
                <li key={b.id} className="px-4 py-3">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{b.name} {b.autopay && <span className="pill ml-1 bg-sky-50 text-sky-700">autopay</span>}</div>
                        <div className="text-xs text-stone-500">Due {shortDate(b.dueDate)} · {b.repeat === "NONE" ? "once" : REPEAT_LABEL[b.repeat].toLowerCase()}</div>
                      </div>
                      <div className="text-sm font-semibold">{money(b.amountCents)}</div>
                    </summary>
                    <div className="mt-3 space-y-3 rounded-xl bg-stone-50 p-3">
                      <form action={payBill} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={b.id} />
                        <Field label="Amount paid" className="w-32">
                          <input className="input" name="amount" inputMode="decimal" defaultValue={centsToInput(b.amountCents)} />
                        </Field>
                        <button className="btn bg-emerald-600 hover:bg-emerald-700">✓ Mark paid</button>
                        <span className="text-xs text-stone-500">Logs it in spending and moves to the next due date.</span>
                      </form>
                      <form action={updateBill} className="space-y-3 border-t border-stone-200 pt-3">
                        <input type="hidden" name="id" value={b.id} />
                        <BillFields bill={b} categories={categories} />
                        <div className="flex justify-between">
                          <button className="btn">Save changes</button>
                          <button formAction={deleteBill} className="btn-danger">Delete bill</button>
                        </div>
                      </form>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {recent.length > 0 && (
        <div className="mt-8">
          <Card title="Recently paid">
            <ul className="space-y-1 text-sm">
              {recent.map((r) => (
                <li key={r.id} className="flex justify-between">
                  <span>{r.description} <span className="text-xs text-stone-500">· {shortDate(r.date)}</span></span>
                  <span>{money(r.amountCents)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
