import type { Bill, BudgetCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, centsToInput, dateInput, money, REPEAT_LABEL, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { addBill, addPending, clearPending, deleteBill, payBill, updateBill } from "./actions";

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
          {(["MONTHLY", "WEEKLY", "BIWEEKLY", "QUARTERLY", "SEMIANNUAL", "YEARLY", "NONE"] as const).map((r) => (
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
        <input type="checkbox" name="autopay" defaultChecked={bill?.autopay} className="h-4 w-4 accent-[#6f8571]" /> On autopay
      </label>
      <Field label="Notes (account #, website…)" className="sm:col-span-6">
        <input className="input" name="notes" defaultValue={bill?.notes ?? ""} />
      </Field>
    </div>
  );
}

export default async function BillsPage() {
  const user = await requireUser();
  const t = today();
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const [bills, categories, recent, pending, ytd] = await Promise.all([
    db.bill.findMany({ where: { userId: user.id, active: true }, include: { category: true }, orderBy: { dueDate: "asc" } }),
    db.budgetCategory.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
    db.transaction.findMany({ where: { userId: user.id, billId: { not: null }, date: { gte: yearStart } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 25 }),
    db.transaction.findMany({ where: { userId: user.id, pending: true }, include: { category: true }, orderBy: { date: "asc" } }),
    db.transaction.aggregate({ where: { userId: user.id, billId: { not: null }, date: { gte: yearStart } }, _sum: { amountCents: true }, _count: true }),
  ]);
  const d14 = addDays(t, 14);
  const d30 = addDays(t, 30);
  const groups = [
    { label: "Overdue", tone: "text-rosewood", list: bills.filter((b) => b.dueDate < t) },
    { label: "Due in the next 14 days", tone: "text-mocha", list: bills.filter((b) => b.dueDate >= t && b.dueDate <= d14) },
    { label: "Due in 15 to 30 days", tone: "text-mocha", list: bills.filter((b) => b.dueDate > d14 && b.dueDate <= d30) },
    { label: "Later", tone: "text-taupe", list: bills.filter((b) => b.dueDate > d30) },
  ];
  const sum = (l: { amountCents: number }[]) => l.reduce((x, b) => x + b.amountCents, 0);
  const manualSoon = bills.filter((b) => !b.autopay && b.dueDate <= d14).length;
  const monthly = bills.reduce((s, b) => s + (monthlyShare(b.amountCents, b.repeat)), 0);

  return (
    <>
      <PageHeader eyebrow="Finance" title="Accounts Payable" subtitle={`Every bill and subscription. About ${money(monthly)} a month recurring.`} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Overdue" value={money(sum(groups[0].list))} sub={`${groups[0].list.length} bills`} tone={groups[0].list.length ? "bad" : "good"} />
        <Kpi label="Next 14 days" value={money(sum(groups[1].list))} sub={`${groups[1].list.length} bills · ${manualSoon} to pay by hand`} />
        <Kpi label="Due in 15–30 days" value={money(sum(groups[2].list))} sub={`${groups[2].list.length} bills`} />
        <Kpi label="Pending charges" value={money(sum(pending))} sub={`${pending.length} not cleared yet`} />
        <Kpi label={`Paid ${t.getUTCFullYear()} to date`} value={money(ytd._sum.amountCents)} sub={`${ytd._count} payments`} />
      </div>
      <AddPanel label="Add a bill" open={bills.length === 0}>
        <form action={addBill} className="space-y-3">
          <BillFields categories={categories} />
          <button className="btn">Add bill</button>
        </form>
      </AddPanel>

      {bills.length === 0 && <Empty>No bills yet. Add rent, phone, subscriptions, insurance, and mark which ones are on autopay.</Empty>}

      <div className="space-y-6">
        {groups.filter((g) => g.list.length).map((g) => (
          <section key={g.label}>
            <h2 className={`eyebrow mb-2 flex justify-between ${g.tone}`}><span>{g.label}</span><span className="num">{money(sum(g.list))}</span></h2>
            <ul className="card divide-y divide-line">
              {g.list.map((b) => (
                <li key={b.id} className="px-4 py-3">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{b.name} {b.autopay ? <span className="pill ml-1 bg-mist text-olive">Autopay</span> : <span className="pill ml-1 bg-blush text-burgundy">Pay by hand</span>}</div>
                        <div className="text-xs text-mocha">Due {shortDate(b.dueDate)} · {b.repeat === "NONE" ? "once" : REPEAT_LABEL[b.repeat].toLowerCase()}</div>
                      </div>
                      <div className="text-sm font-semibold">{money(b.amountCents)}</div>
                    </summary>
                    <div className="mt-3 space-y-3 rounded-xl bg-linen p-3">
                      <form action={payBill} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={b.id} />
                        <Field label="Amount paid" className="w-32">
                          <input className="input" name="amount" inputMode="decimal" defaultValue={centsToInput(b.amountCents)} />
                        </Field>
                        <button className="btn bg-eucalyptus hover:bg-olive">✓ Mark paid</button>
                        <span className="text-xs text-mocha">Logs it in spending and moves to the next due date.</span>
                      </form>
                      <form action={updateBill} className="space-y-3 border-t border-line pt-3">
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

      <div className="mt-8">
        <Card title="Pending charges">
          <p className="mb-3 text-xs text-mocha">Purchases that haven't cleared your account yet. Mark each one cleared when it posts.</p>
          {pending.length > 0 && (
            <ul className="-mx-4 mb-3 divide-y divide-line border-y border-line">
              {pending.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                  <span className="w-20 shrink-0 text-xs text-mocha">{shortDate(p.date)}</span>
                  <span className="min-w-0 flex-1 truncate">{p.description} <span className="text-xs text-taupe">· {p.category?.name ?? "No category"}</span></span>
                  <span className="num">{money(p.amountCents)}</span>
                  <form action={clearPending}><input type="hidden" name="id" value={p.id} /><button className="btn-soft py-1 text-xs">Cleared</button></form>
                </li>
              ))}
            </ul>
          )}
          <form action={addPending} className="grid gap-2 sm:grid-cols-[1fr_110px_150px_auto]">
            <input className="input" name="description" required placeholder="What was it?" />
            <input className="input" name="amount" inputMode="decimal" required placeholder="0.00" />
            <select className="input" name="categoryId" defaultValue="">
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="btn">Add pending</button>
          </form>
        </Card>
      </div>

      {recent.length > 0 && (
        <div className="mt-6">
          <Card title={`Paid ${t.getUTCFullYear()} to date`}>
            <ul className="space-y-1 text-sm">
              {recent.map((r) => (
                <li key={r.id} className="flex justify-between">
                  <span>{r.description} <span className="text-xs text-mocha">· {shortDate(r.date)}</span></span>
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

function monthlyShare(cents: number, r: string) {
  const per: Record<string, number> = { WEEKLY: 52 / 12, BIWEEKLY: 26 / 12, MONTHLY: 1, QUARTERLY: 1 / 3, SEMIANNUAL: 1 / 6, YEARLY: 1 / 12 };
  return Math.round(cents * (per[r] ?? 0));
}
