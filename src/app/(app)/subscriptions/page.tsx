import Link from "next/link";
import type { Bill, BudgetCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, centsToInput, dateInput, money, REPEAT_LABEL, shortDate, today } from "@/lib/format";
import { monthlyCost } from "@/lib/week";
import { AddPanel, Card, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { addSubscription, cancelSubscription, restartSubscription, setVerdict, updateSubscription } from "./actions";

export const metadata = { title: "Subscriptions" };

const CYCLES = [["MONTHLY", "Monthly"], ["YEARLY", "Yearly"], ["QUARTERLY", "Quarterly"], ["SEMIANNUAL", "Every 6 months"], ["WEEKLY", "Weekly"]] as const;
const VERDICT: Record<string, { label: string; cls: string }> = {
  KEEP: { label: "Keep", cls: "bg-mist text-olive" },
  UNSURE: { label: "Not sure", cls: "bg-champagne text-mocha" },
  CANCEL: { label: "Cancel", cls: "bg-blush text-burgundy" },
};

function SubFields({ s, cats }: { s?: Bill; cats: BudgetCategory[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Subscription" className="sm:col-span-2"><input className="input" name="name" required defaultValue={s?.name} placeholder="e.g. Netflix, iCloud+, Canva" /></Field>
      <Field label="What it's for" className="sm:col-span-4"><input className="input" name="purpose" defaultValue={s?.purpose ?? ""} placeholder="e.g. Photo backup, editing reels, shows" /></Field>
      <Field label="Cost" className="sm:col-span-1"><input className="input" name="amount" inputMode="decimal" required defaultValue={s ? centsToInput(s.amountCents) : ""} placeholder="0.00" /></Field>
      <Field label="Billed" className="sm:col-span-1">
        <select className="input" name="repeat" defaultValue={s?.repeat ?? "MONTHLY"}>{CYCLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </Field>
      <Field label="Next renewal" className="sm:col-span-2"><input className="input" type="date" name="dueDate" defaultValue={dateInput(s?.dueDate ?? null)} /></Field>
      <Field label="Budget category" className="sm:col-span-2">
        <select className="input" name="categoryId" defaultValue={s?.categoryId ?? ""}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Field>
      <Field label="Where to manage or cancel" className="sm:col-span-3"><input className="input" name="link" type="url" placeholder="https://" defaultValue={s?.link ?? ""} /></Field>
      <Field label="Notes" className="sm:col-span-2"><input className="input" name="notes" defaultValue={s?.notes ?? ""} placeholder="Card it's on, shared with…" /></Field>
      <label className="flex items-end gap-2 pb-2 text-sm sm:col-span-1"><input type="checkbox" name="autopay" defaultChecked={s?.autopay ?? true} className="h-4 w-4 accent-[#6f8571]" />Auto-renews</label>
    </div>
  );
}

export default async function SubscriptionsPage() {
  const user = await requireUser();
  const t = today();
  const [subs, cancelled, cats] = await Promise.all([
    db.bill.findMany({ where: { userId: user.id, subscription: true, active: true }, orderBy: { dueDate: "asc" } }),
    db.bill.findMany({ where: { userId: user.id, subscription: true, active: false }, orderBy: { name: "asc" } }),
    db.budgetCategory.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
  ]);
  const monthly = subs.reduce((s, x) => s + monthlyCost(x.amountCents, x.repeat), 0);
  const toCancel = subs.filter((s) => s.verdict === "CANCEL");
  const soon = subs.filter((s) => s.dueDate <= addDays(t, 7));

  return (
    <>
      <PageHeader eyebrow="Finance" title="Subscriptions" subtitle="Everything you're signed up for, what it's for, what it costs and when it renews. They also show in Accounts Payable." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Active" value={String(subs.length)} />
        <Kpi label="Per month" value={money(monthly)} sub="yearly ones spread out" />
        <Kpi label="Per year" value={money(monthly * 12)} />
        <Kpi label="Marked to cancel" value={String(toCancel.length)} sub={toCancel.length ? `saves ${money(toCancel.reduce((s, x) => s + monthlyCost(x.amountCents, x.repeat), 0) * 12)}/yr` : undefined} />
      </div>

      <AddPanel label="Add a subscription" open={subs.length === 0 && cancelled.length === 0}>
        <form action={addSubscription} className="space-y-3"><SubFields cats={cats} /><button className="btn">Add subscription</button></form>
      </AddPanel>

      {toCancel.length > 0 && (
        <Card title="Ready to cancel" className="mb-5">
          <p className="mb-2 text-xs text-mocha">Cancel on the company's site first, then mark it here.</p>
          <ul className="divide-y divide-line">
            {toCancel.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <span className="flex-1">{s.name} <span className="text-xs text-mocha">· renews {shortDate(s.dueDate)}</span></span>
                {s.link && <a href={s.link} target="_blank" rel="noreferrer" className="link text-xs">Manage</a>}
                <form action={cancelSubscription}><input type="hidden" name="id" value={s.id} /><button className="btn-soft py-1 text-xs">I cancelled it</button></form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {subs.length === 0 ? <Empty>No subscriptions yet. Think streaming, apps, cloud storage, memberships, beauty boxes, creator tools…</Empty> : (
        <div className="card divide-y divide-line">
          {subs.map((s) => (
            <details key={s.id} className="group px-4 py-3">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1">
                <div className="min-w-0 flex-1">
                  <div className="text-espresso">{s.name}</div>
                  <div className="text-xs text-mocha">{s.purpose ?? "Add what it's for"}</div>
                </div>
                <div className="num text-right text-sm">{money(s.amountCents)}<span className="text-xs text-mocha"> {REPEAT_LABEL[s.repeat].toLowerCase()}</span></div>
                <div className={`w-28 text-right text-xs ${soon.includes(s) ? "font-medium text-gold" : "text-mocha"}`}>Renews {shortDate(s.dueDate)}</div>
                <span className={`pill w-20 justify-center py-0.5 text-[11px] ${s.verdict ? VERDICT[s.verdict].cls : "bg-linen text-taupe"}`}>{s.verdict ? VERDICT[s.verdict].label : "Unreviewed"}</span>
              </summary>
              <div className="mt-3 space-y-3 rounded-xl bg-linen p-3">
                <form action={setVerdict} className="flex flex-wrap items-center gap-1.5 text-xs">
                  <input type="hidden" name="id" value={s.id} />
                  <span className="label mb-0 mr-1">Keep it?</span>
                  {Object.entries(VERDICT).map(([v, x]) => <button key={v} name="verdict" value={v} className={`pill py-1 ${s.verdict === v ? x.cls : "bg-paper text-mocha hover:bg-champagne"}`}>{x.label}</button>)}
                </form>
                <form action={updateSubscription} className="space-y-3">
                  <input type="hidden" name="id" value={s.id} />
                  <SubFields s={s} cats={cats} />
                  <div className="flex gap-2"><button className="btn-soft">Save</button></div>
                </form>
                <form action={cancelSubscription}><input type="hidden" name="id" value={s.id} /><button className="btn-ghost text-xs text-rosewood">Mark as cancelled</button></form>
              </div>
            </details>
          ))}
        </div>
      )}

      {cancelled.length > 0 && (
        <Card title="Cancelled" className="mt-5">
          <ul className="divide-y divide-line text-sm">
            {cancelled.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2 text-mocha">
                <span className="flex-1 line-through">{s.name}</span><span className="num text-xs">{money(s.amountCents)} {REPEAT_LABEL[s.repeat].toLowerCase()}</span>
                <form action={restartSubscription}><input type="hidden" name="id" value={s.id} /><button className="btn-ghost text-xs">Restarted</button></form>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-4 text-xs text-taupe">Every monthly, quarterly, 6-month and yearly <Link className="link" href="/review?c=MONTH">Review & Reset</Link> walks through these so you can keep or cancel each one.</p>
    </>
  );
}
