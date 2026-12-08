import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { money, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Kpi, PageHeader } from "@/components/ui";
import { ReceivableForm } from "@/components/ReceivableForm";
import { deleteReceivable, receive } from "./actions";

export const metadata = { title: "Accounts Receivable" };

export default async function ReceivablesPage() {
  const user = await requireUser();
  const t = today();
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const [items, clients] = await Promise.all([
    db.receivable.findMany({ where: { userId: user.id }, include: { client: true }, orderBy: [{ expectedDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }] }),
    db.client.findMany({ where: { userId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const open = items.filter((i) => !i.receivedDate);
  const late = open.filter((i) => i.expectedDate && i.expectedDate < t);
  const received = items.filter((i) => i.receivedDate).sort((a, b) => b.receivedDate!.getTime() - a.receivedDate!.getTime());
  const ytd = received.filter((i) => i.receivedDate! >= yearStart);
  const sum = (l: { amountCents: number }[]) => l.reduce((s, i) => s + i.amountCents, 0);

  return (
    <>
      <PageHeader eyebrow="Finance · Consumer Core" title="Accounts Receivable" subtitle="Money coming to you: paychecks, commissions, brand deals, things you sold" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Owed to you" value={money(sum(open))} sub={`${open.length} payments`} />
        <Kpi label="Late" value={money(sum(late))} sub={`${late.length} past expected date`} tone={late.length ? "bad" : "good"} />
        <Kpi label={`Received ${t.getUTCFullYear()}`} value={money(sum(ytd))} tone="good" />
        <Kpi label="Clients" value={String(clients.length)} sub="in Consumer Core" />
      </div>
      <AddPanel label="Add an expected payment" open={items.length === 0}>
        <ReceivableForm clients={clients} />
      </AddPanel>
      {items.length === 0 ? <Empty>Nothing yet. Log a commission, a brand payment or your next paycheck.</Empty> : (
        <div className="space-y-6">
          <Card title="Waiting on">
            {open.length === 0 ? <p className="text-sm text-mocha">Everything's been paid.</p> : (
              <ul className="-mx-4 divide-y divide-line">
                {open.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="text-espresso">{r.source}</span> <span className="text-xs text-mocha">· {r.kind}</span>
                      {r.client && <Link href={`/clients/${r.client.id}`} className="link ml-2 text-xs">{r.client.name}</Link>}
                      {r.notes && <span className="block text-xs text-taupe">{r.notes}</span>}
                    </span>
                    <span className={`text-xs ${r.expectedDate && r.expectedDate < t ? "text-rosewood" : "text-mocha"}`}>{r.expectedDate ? `Expected ${shortDate(r.expectedDate)}` : "No date"}</span>
                    <span className="num w-24 text-right">{money(r.amountCents)}</span>
                    <form action={receive}><input type="hidden" name="id" value={r.id} /><button className="btn-soft py-1 text-xs">Received</button></form>
                    <form action={deleteReceivable}><input type="hidden" name="id" value={r.id} /><button aria-label="Delete" className="btn-danger">✕</button></form>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-taupe">Marking one received also logs it as income in Expense Management.</p>
          </Card>
          {received.length > 0 && (
            <Card title="Received">
              <ul className="-mx-4 divide-y divide-line">
                {received.slice(0, 40).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="w-20 text-xs text-mocha">{shortDate(r.receivedDate)}</span>
                    <span className="flex-1">{r.source} <span className="text-xs text-mocha">· {r.kind}</span></span>
                    <span className="num text-eucalyptus">{money(r.amountCents)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
