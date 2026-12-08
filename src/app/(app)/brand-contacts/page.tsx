import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AddPanel, Empty, Field, PageHeader } from "@/components/ui";
import { addBrandContact } from "./actions";

export const metadata = { title: "Brand Contacts" };

export default async function BrandContactsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const [contacts, clients] = await Promise.all([
    db.contact.findMany({
      where: { userId: user.id, group: "Brands", ...(q ? { OR: ["name", "company", "role", "email", "instagram", "notes"].map((f) => ({ [f]: { contains: q, mode: "insensitive" as const } })) } : {}) },
      orderBy: [{ company: "asc" }, { name: "asc" }],
    }),
    db.client.findMany({ where: { userId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const byCompany = new Map<string, typeof contacts>();
  for (const c of contacts) byCompany.set(c.company ?? "No company", [...(byCompany.get(c.company ?? "No company") ?? []), c]);
  const clientOf = new Map(clients.map((c) => [c.id, c]));

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Brand Contacts" subtitle="PR, influencer and partnership people at every brand, with how to reach them">
        <Link href="/people?g=Brands" className="btn-ghost">In People</Link>
      </PageHeader>
      <AddPanel label="Add a brand contact" open={contacts.length === 0 && !q}>
        <form action={addBrandContact} className="grid gap-3 sm:grid-cols-6">
          <Field label="Name" className="sm:col-span-2"><input className="input" name="name" required /></Field>
          <Field label="Brand / agency" className="sm:col-span-2"><input className="input" name="company" list="brands" /></Field>
          <Field label="Role" className="sm:col-span-2"><input className="input" name="role" placeholder="PR manager, influencer lead…" /></Field>
          <Field label="Email" className="sm:col-span-2"><input className="input" name="email" type="email" /></Field>
          <Field label="Phone" className="sm:col-span-2"><input className="input" name="phone" /></Field>
          <Field label="Instagram" className="sm:col-span-2"><input className="input" name="instagram" placeholder="@handle" /></Field>
          <Field label="Client dashboard" className="sm:col-span-2"><select className="input" name="clientId" defaultValue=""><option value="">—</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Notes" className="sm:col-span-4"><input className="input" name="notes" placeholder="How you met, what they like, best time to pitch" /></Field>
          <datalist id="brands">{clients.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          <button className="btn sm:col-span-6 sm:justify-self-start">Add contact</button>
        </form>
      </AddPanel>
      <form className="mb-5 flex gap-2"><input className="input max-w-sm" name="q" defaultValue={q} placeholder="Search name, brand, role…" /><button className="btn-soft">Search</button></form>
      {contacts.length === 0 ? <Empty>{q ? "No matches." : "Add the people you work with at brands and agencies."}</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...byCompany.entries()].map(([company, list]) => (
            <section key={company} className="card p-4">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="serif text-xl text-espresso">{company}</h2>
                {list[0].clientId && clientOf.get(list[0].clientId) && <Link href={`/clients/${list[0].clientId}`} className="text-xs text-rosewood">Client dashboard</Link>}
              </div>
              <ul className="space-y-2.5 text-sm">
                {list.map((c) => (
                  <li key={c.id}>
                    <div className="text-espresso">{c.name}{c.role && <span className="text-xs text-mocha"> · {c.role}</span>}</div>
                    <div className="flex flex-wrap gap-x-3 text-xs text-mocha">
                      {c.email && <a href={`mailto:${c.email}`} className="hover:text-rosewood">{c.email}</a>}
                      {c.phone && <a href={`tel:${c.phone}`} className="hover:text-rosewood">{c.phone}</a>}
                      {c.instagram && <a href={`https://instagram.com/${c.instagram.replace("@", "")}`} target="_blank" rel="noreferrer" className="hover:text-rosewood">{c.instagram}</a>}
                    </div>
                    {c.notes && <div className="text-xs text-taupe">{c.notes}</div>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
