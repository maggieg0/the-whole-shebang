import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addMonths, money, shortDate, startOfMonth, today } from "@/lib/format";
import { merchantOf, UNNECESSARY_WORDS } from "@/lib/spending";
import { Card, Empty, Kpi, PageHeader } from "@/components/ui";
import { BarChart } from "@/components/Charts";
import { toggleUnnecessary } from "../money/actions";

export const metadata = { title: "Unnecessary Spending" };

export default async function UnnecessaryPage() {
  const user = await requireUser();
  const t = today();
  const m0 = startOfMonth(t);
  const from = addMonths(m0, -11);
  const txns = await db.transaction.findMany({ where: { userId: user.id, unnecessary: true, date: { gte: from } }, orderBy: { date: "desc" } });
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const sum = (l: typeof txns) => l.reduce((s, x) => s + x.amountCents, 0);
  const thisMonth = sum(txns.filter((x) => x.date >= m0));
  const lastMonth = sum(txns.filter((x) => x.date >= addMonths(m0, -1) && x.date < m0));
  const ytd = sum(txns.filter((x) => x.date >= yearStart));
  const byMerchant = new Map<string, { cents: number; n: number }>();
  for (const x of txns.filter((x) => x.date >= yearStart)) { const k = merchantOf(x.description); const v = byMerchant.get(k) ?? { cents: 0, n: 0 }; byMerchant.set(k, { cents: v.cents + x.amountCents, n: v.n + 1 }); }
  const months = Array.from({ length: 12 }, (_, i) => addMonths(from, i)).map((m) => ({ label: m.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }), value: sum(txns.filter((x) => x.date >= m && x.date < addMonths(m, 1))) / 100 }));

  return (
    <>
      <PageHeader eyebrow="Finance" title="Unnecessary Spending" subtitle="DoorDash and the other little things that add up. Delivery apps are flagged on their own; flag anything else from your spending list." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="This month" value={money(thisMonth)} tone={thisMonth > lastMonth && lastMonth > 0 ? "bad" : undefined} />
        <Kpi label="Last month" value={money(lastMonth)} />
        <Kpi label="This year" value={money(ytd)} />
        <Kpi label="If you skipped it all" value={money(ytd * 12 / Math.max(1, t.getUTCMonth() + 1))} sub="saved over a full year" tone="good" />
      </div>
      {txns.length === 0 ? <Empty>Nothing flagged yet. Spending from {UNNECESSARY_WORDS.slice(0, 4).join(", ")} and similar apps is flagged as you log it, and you can flag anything in <Link className="link" href="/money">Expense Management</Link>.</Empty> : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card title="By month" className="lg:col-span-2"><BarChart data={months} format={(v) => money(v * 100).replace(/\.00$/, "")} ariaLabel="Unnecessary spending by month" /></Card>
          <Card title="Where it goes (this year)">
            <ul className="space-y-1.5 text-sm">{[...byMerchant.entries()].sort((a, b) => b[1].cents - a[1].cents).slice(0, 10).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k} <span className="text-xs text-taupe">· {v.n}×</span></span><span className="num">{money(v.cents)}</span></li>)}</ul>
          </Card>
          <Card title="Recent" className="lg:col-span-3">
            <ul className="divide-y divide-line text-sm">
              {txns.slice(0, 25).map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-1.5">
                  <span className="w-16 text-xs text-mocha">{shortDate(x.date)}</span><span className="flex-1 truncate">{x.description}</span><span className="num">{money(x.amountCents)}</span>
                  <form action={toggleUnnecessary}><input type="hidden" name="id" value={x.id} /><button className="btn-ghost text-[11px] text-taupe">Unflag</button></form>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
