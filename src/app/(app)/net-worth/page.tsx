import { requireUser } from "@/lib/auth";
import { ACCOUNT_KINDS, accountsWithBalances, balanceAt, isDebt, latest, monthlySeries } from "@/lib/accounts";
import { money, shortDate } from "@/lib/format";
import { AddPanel, Card, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { LineChart } from "@/components/Charts";
import { BalanceForm } from "@/components/BalanceForm";
import { addAccount } from "./actions";

export const metadata = { title: "Net Worth" };

export default async function NetWorthPage() {
  const user = await requireUser();
  const all = await accountsWithBalances(user.id);
  const accts = all.filter((a) => a.active);
  const sum = (debt: boolean, f: (a: (typeof accts)[number]) => number | null) => accts.filter((a) => isDebt(a.kind) === debt).reduce((s, a) => s + (f(a) ?? 0), 0);
  const assets = sum(false, latest), debts = sum(true, latest);
  const series = monthlySeries(accts, (d) => sum(false, (a) => balanceAt(a, d)) - sum(true, (a) => balanceAt(a, d)));
  const prev = series.length > 1 ? series[series.length - 2].value : null;
  const usd = (v: number) => money(v).replace(/\.00$/, "");

  return (
    <>
      <PageHeader eyebrow="Finance" title="Net Worth" subtitle="What you own minus what you owe, over time. Update balances once a month in your monthly review." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Net worth" value={money(assets - debts)} tone={assets - debts >= 0 ? "good" : "bad"} />
        <Kpi label="Change vs last month" value={prev != null ? `${assets - debts >= prev ? "+" : "−"}${money(Math.abs(assets - debts - prev))}` : "—"} />
        <Kpi label="What you own" value={money(assets)} />
        <Kpi label="What you owe" value={money(debts)} sub="cards, loans and other balances" />
      </div>
      <AddPanel label="Add an account or asset" open={all.length === 0}>
        <form action={addAccount} className="grid gap-3 sm:grid-cols-6">
          <Field label="Name" className="sm:col-span-2"><input className="input" name="name" required placeholder="e.g. Regions checking, 401(k), car" /></Field>
          <Field label="Kind" className="sm:col-span-2"><select className="input" name="kind">{ACCOUNT_KINDS.map((k) => <option key={k.key} value={k.key}>{k.title}</option>)}</select></Field>
          <Field label="Balance or value now" className="sm:col-span-2"><input className="input" name="balance" inputMode="decimal" placeholder="0.00" /></Field>
          <button className="btn sm:col-span-6 sm:justify-self-start">Add</button>
        </form>
      </AddPanel>
      {all.length === 0 ? <Empty>Add your checking, savings, retirement, car value and any balances you owe. Your net worth and its trend build from there.</Empty> : (
        <div className="space-y-5">
          <Card title="Net worth, by month"><LineChart data={series.map((p) => ({ ...p, value: p.value / 100 }))} format={(v) => usd(v * 100)} zero ariaLabel="Net worth by month" /></Card>
          <div className="grid gap-5 lg:grid-cols-2">
            {[false, true].map((debt) => (
              <Card key={String(debt)} title={debt ? "What you owe" : "What you own"}>
                <ul className="divide-y divide-line">
                  {accts.filter((a) => isDebt(a.kind) === debt).map((a) => (
                    <li key={a.id} className="py-2.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm"><span>{a.name} <span className="text-xs text-taupe">· {ACCOUNT_KINDS.find((k) => k.key === a.kind)?.title}</span></span><span className="num">{latest(a) != null ? money(latest(a)) : "—"}</span></div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-taupe"><span>{a.balances.at(-1) ? `as of ${shortDate(a.balances.at(-1)!.date)}` : "no balance yet"}</span><BalanceForm id={a.id} label="Update" /></div>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
