import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { money, shortDate } from "@/lib/format";
import { Card, Kpi, PageHeader } from "@/components/ui";
import { ClientFields, CLIENT_STATUS } from "@/components/ClientFields";
import { deleteClient, saveClient } from "../actions";
import { ReceivableForm } from "@/components/ReceivableForm";

export const metadata = { title: "Client dashboard" };

export default async function ClientDashboard({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const c = await db.client.findFirst({ where: { id: (await params).id, userId: user.id }, include: { receivables: { orderBy: { createdAt: "desc" } } } });
  if (!c) notFound();
  const owed = c.receivables.filter((r) => !r.receivedDate).reduce((s, r) => s + r.amountCents, 0);
  const paid = c.receivables.filter((r) => r.receivedDate).reduce((s, r) => s + r.amountCents, 0);
  const links = [["Website", c.website], ["Instagram", c.instagram], ["TikTok", c.tiktok], ["Pinterest", c.pinterest], ["Facebook", c.facebook], ["YouTube", c.youtube]].filter(([, v]) => v) as [string, string][];
  const href = (v: string) => (v.startsWith("http") ? v : `https://${v.replace(/^@/, "")}`);

  return (
    <>
      <PageHeader eyebrow={`Consumer Core · ${CLIENT_STATUS[c.status]}`} title={c.name} subtitle={[c.contactName, c.email, c.phone].filter(Boolean).join(" · ") || undefined} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Stage" value={CLIENT_STATUS[c.status]} />
        <Kpi label="Rate / deal" value={c.rate ?? "—"} />
        <Kpi label="Owed to you" value={money(owed)} tone={owed ? "warn" : undefined} />
        <Kpi label="Paid to date" value={money(paid)} tone="good" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Payments">
            {c.receivables.length === 0 ? <p className="mb-3 text-sm text-mocha">No payments logged yet.</p> : (
              <ul className="-mx-4 mb-3 divide-y divide-line border-b border-line">
                {c.receivables.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="flex-1">{r.kind}{r.notes ? <span className="text-xs text-taupe"> · {r.notes}</span> : null}</span>
                    <span className="text-xs text-mocha">{r.receivedDate ? `Paid ${shortDate(r.receivedDate)}` : r.expectedDate ? `Expected ${shortDate(r.expectedDate)}` : "Open"}</span>
                    <span className={`num ${r.receivedDate ? "text-eucalyptus" : "text-espresso"}`}>{money(r.amountCents)}</span>
                  </li>
                ))}
              </ul>
            )}
            <ReceivableForm clients={[c]} clientId={c.id} />
          </Card>
          <Card title="Agreements & deliverables"><p className="text-sm text-taupe">Coming soon: contracts, deliverables, due dates and usage rights for this client.</p></Card>
        </div>
        <div className="space-y-6">
          <Card title="Links">
            {links.length === 0 ? <p className="text-sm text-mocha">Add their website and social pages below.</p> : (
              <ul className="space-y-1.5 text-sm">{links.map(([label, v]) => <li key={label} className="flex justify-between gap-2"><span className="text-mocha">{label}</span><a className="link truncate" href={href(v)} target="_blank" rel="noreferrer">{v.replace(/^https?:\/\/(www\.)?/, "")}</a></li>)}</ul>
            )}
            {c.notes && <p className="mt-3 border-t border-line pt-3 text-sm text-mocha">{c.notes}</p>}
          </Card>
        </div>
      </div>
      <div className="mt-6">
      <details className="card p-4">
            <summary className="cursor-pointer text-sm font-medium text-rosewood">Edit client details</summary>
            <form action={saveClient} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={c.id} />
              <ClientFields c={c} />
              <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteClient} className="btn-danger">Delete client</button></div>
            </form>
          </details>
      </div>
    </>
  );
}
