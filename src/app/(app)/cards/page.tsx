import { requireUser } from "@/lib/auth";
import { accountsWithBalances, balanceAt, first, latest, monthlySeries } from "@/lib/accounts";
import { money, shortDate } from "@/lib/format";
import { AddPanel, Card, Empty, Field, Kpi, PageHeader, ProgressBar } from "@/components/ui";
import { LineChart } from "@/components/Charts";
import { BalanceForm } from "@/components/BalanceForm";
import { addAccount, closeAccount } from "../net-worth/actions";

export const metadata = { title: "Credit Card Payoff" };

export default async function CardsPage() {
  const user = await requireUser();
  const cards = await accountsWithBalances(user.id, { kind: "CARD" });
  const active = cards.filter((c) => c.active);
  const now = active.reduce((s, c) => s + (latest(c) ?? 0), 0);
  const start = active.reduce((s, c) => s + Math.max(first(c) ?? 0, 0), 0);
  const paid = Math.max(0, start - now);
  const limit = active.reduce((s, c) => s + (c.limitCents ?? 0), 0);
  const series = monthlySeries(active, (d) => active.reduce((s, c) => s + (balanceAt(c, d) ?? 0), 0));
  // Highest interest first (the "avalanche" order) saves the most.
  const order = [...active].filter((c) => (latest(c) ?? 0) > 0).sort((a, b) => (b.aprBps ?? 0) - (a.aprBps ?? 0));
  const usd = (v: number) => money(v).replace(/\.00$/, "");

  return (
    <>
      <PageHeader eyebrow="Finance" title="Credit Card Payoff" subtitle="Balances on every card and your progress getting them to zero" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total balance" value={money(now)} tone={now > 0 ? undefined : "good"} />
        <Kpi label="Paid down so far" value={money(paid)} sub={start ? `${Math.round((paid / start) * 100)}% of ${money(start)}` : undefined} tone="good" />
        <Kpi label="Utilization" value={limit ? `${Math.round((now / limit) * 100)}%` : "—"} sub="under 30% helps your score" tone={limit && now / limit > 0.3 ? "bad" : undefined} />
        <Kpi label="Cards" value={String(active.length)} />
      </div>

      <AddPanel label="Add a card" open={cards.length === 0}>
        <form action={addAccount} className="grid gap-3 sm:grid-cols-6">
          <input type="hidden" name="kind" value="CARD" />
          <Field label="Card" className="sm:col-span-2"><input className="input" name="name" required placeholder="e.g. Chase Freedom" /></Field>
          <Field label="Balance now" className="sm:col-span-1"><input className="input" name="balance" inputMode="decimal" placeholder="0.00" /></Field>
          <Field label="Limit" className="sm:col-span-1"><input className="input" name="limit" inputMode="decimal" /></Field>
          <Field label="APR %" className="sm:col-span-1"><input className="input" name="apr" inputMode="decimal" placeholder="24.99" /></Field>
          <Field label="Due day" className="sm:col-span-1"><input className="input" name="dueDay" inputMode="numeric" placeholder="15" /></Field>
          <button className="btn sm:col-span-6 sm:justify-self-start">Add card</button>
        </form>
      </AddPanel>

      {cards.length === 0 ? <Empty>Add each card with today's balance. Update balances whenever you pay or check them, and the chart shows them coming down.</Empty> : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card title="Total card balances, by month" className="lg:col-span-2">
            <LineChart data={series.map((p) => ({ ...p, value: p.value / 100 }))} format={(v) => usd(v * 100)} zero ariaLabel="Total credit card balance by month" color="#a9666e" />
          </Card>
          <Card title="Pay off in this order">
            {order.length === 0 ? <p className="text-sm text-eucalyptus">Every card is at zero. Beautiful.</p> : (
              <ol className="space-y-2 text-sm">
                {order.map((c, i) => <li key={c.id} className="flex gap-2"><span className="num text-taupe">{i + 1}.</span><span className="flex-1">{c.name}</span><span className="num text-mocha">{c.aprBps != null ? `${(c.aprBps / 100).toFixed(2)}%` : "APR?"}</span></li>)}
              </ol>
            )}
            <p className="mt-3 text-[11px] text-taupe">Pay the minimum on all, then put every extra dollar on the highest interest card. That saves the most money.</p>
          </Card>
          {cards.map((c) => {
            const now = latest(c) ?? 0, from = Math.max(first(c) ?? 0, now);
            return (
              <Card key={c.id} title={c.name} className={c.active ? "" : "opacity-60"}>
                <div className="num text-2xl font-semibold text-espresso">{money(now)}</div>
                <div className="mb-2 text-xs text-mocha">{[c.limitCents && `of ${money(c.limitCents)} limit`, c.aprBps != null && `${(c.aprBps / 100).toFixed(2)}% APR`, c.dueDay && `due the ${c.dueDay}`].filter(Boolean).join(" · ")}</div>
                {from > 0 && <><ProgressBar value={from - now} max={from} /><div className="mt-1 text-xs text-mocha">{money(from - now)} paid off of {money(from)}</div></>}
                <div className="mt-3"><BalanceForm id={c.id} /></div>
                <details className="mt-2 text-xs text-mocha">
                  <summary className="cursor-pointer">History ({c.balances.length})</summary>
                  <ul className="mt-1 space-y-0.5">{[...c.balances].reverse().slice(0, 12).map((b) => <li key={b.id} className="flex justify-between"><span>{shortDate(b.date)}</span><span className="num">{money(b.cents)}</span></li>)}</ul>
                  <form action={closeAccount} className="mt-2"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={c.active ? "0" : "1"} /><button className="btn-ghost text-xs">{c.active ? "Card closed" : "Reopen"}</button></form>
                </details>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
