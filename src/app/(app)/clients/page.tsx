import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { money } from "@/lib/format";
import { AddPanel, Empty, PageHeader } from "@/components/ui";
import { ClientFields, CLIENT_STATUS } from "@/components/ClientFields";
import { saveClient } from "./actions";

export const metadata = { title: "Clients & Prospects" };

export default async function ClientsPage() {
  const user = await requireUser();
  const clients = await db.client.findMany({ where: { userId: user.id }, include: { receivables: true }, orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Clients & Prospects" subtitle="Every brand you're talking to or working with. Open one for its dashboard." />
      <AddPanel label="Add a brand or client" open={clients.length === 0}>
        <form action={saveClient} className="space-y-3"><ClientFields /><button className="btn">Add</button></form>
      </AddPanel>
      {clients.length === 0 ? <Empty>No clients yet. Start with a prospect you'd love to pitch.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Object.entries(CLIENT_STATUS).map(([status, label]) => {
            const list = clients.filter((c) => c.status === status);
            return (
              <section key={status}>
                <h2 className="eyebrow mb-2 flex justify-between"><span>{label}</span><span>{list.length}</span></h2>
                <div className="space-y-2">
                  {list.map((c) => {
                    const owed = c.receivables.filter((r) => !r.receivedDate).reduce((s, r) => s + r.amountCents, 0);
                    return (
                      <Link key={c.id} href={`/clients/${c.id}`} className="card block p-3 transition hover:border-dusty">
                        <div className="text-sm font-medium text-espresso">{c.name}</div>
                        <div className="mt-0.5 text-xs text-mocha">{[c.contactName, c.rate].filter(Boolean).join(" · ") || "Open dashboard"}</div>
                        {owed > 0 && <div className="num mt-1 text-xs text-rosewood">{money(owed)} owed</div>}
                      </Link>
                    );
                  })}
                  {list.length === 0 && <div className="rounded-xl border border-dashed border-oat p-3 text-xs text-taupe">None</div>}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
