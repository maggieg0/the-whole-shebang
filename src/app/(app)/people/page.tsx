import Link from "next/link";
import type { Contact, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CONTACT_GROUPS, nextBirthday } from "@/lib/people";
import { addDays, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { deleteContact, saveContact } from "./actions";

export const metadata = { title: "People" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ContactFields({ c, groups }: { c?: Contact; groups: string[] }) {
  const b = c?.birthday;
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Name" className="sm:col-span-3"><input className="input" name="name" required defaultValue={c?.name} /></Field>
      <Field label="Group" className="sm:col-span-1">
        <input className="input" name="group" list="groups" defaultValue={c?.group ?? "Friends"} />
      </Field>
      <Field label="Who they are" className="sm:col-span-2"><input className="input" name="relation" placeholder="e.g. Sister, hairstylist" defaultValue={c?.relation ?? ""} /></Field>
      <Field label="Phone" className="sm:col-span-2"><input className="input" name="phone" type="tel" defaultValue={c?.phone ?? ""} /></Field>
      <Field label="Email" className="sm:col-span-2"><input className="input" name="email" type="email" defaultValue={c?.email ?? ""} /></Field>
      <div className="sm:col-span-2">
        <span className="label">Birthday</span>
        <div className="grid grid-cols-3 gap-1.5">
          <select className="input px-2" name="bMonth" defaultValue={b ? b.getUTCMonth() + 1 : ""}>
            <option value="">Mo</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <input className="input px-2" name="bDay" inputMode="numeric" placeholder="Day" defaultValue={b ? b.getUTCDate() : ""} />
          <input className="input px-2" name="bYear" inputMode="numeric" placeholder="Year" defaultValue={b && b.getUTCFullYear() !== 2000 ? b.getUTCFullYear() : ""} />
        </div>
      </div>
      <Field label="Address" className="sm:col-span-6"><input className="input" name="address" defaultValue={c?.address ?? ""} /></Field>
      <Field label="Gift ideas" className="sm:col-span-3"><input className="input" name="giftIdeas" defaultValue={c?.giftIdeas ?? ""} /></Field>
      <Field label="Notes" className="sm:col-span-3"><input className="input" name="notes" defaultValue={c?.notes ?? ""} /></Field>
      <datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
    </div>
  );
}

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; g?: string }> }) {
  const user = await requireUser();
  const { q = "", g = "" } = await searchParams;
  const where: Prisma.ContactWhereInput = { userId: user.id };
  if (g) where.group = g;
  if (q) where.OR = ["name", "relation", "phone", "email", "address", "notes"].map((f) => ({ [f]: { contains: q, mode: "insensitive" } }));
  const [people, all] = await Promise.all([
    db.contact.findMany({ where, orderBy: { name: "asc" }, include: { gifts: { orderBy: { date: { sort: "desc", nulls: "last" } }, take: 5 } } }),
    db.contact.findMany({ where: { userId: user.id }, select: { id: true, name: true, group: true, birthday: true, giftIdeas: true } }),
  ]);
  const groups = [...new Set([...CONTACT_GROUPS, ...all.map((p) => p.group)])];
  const counts = new Map<string, number>();
  for (const p of all) counts.set(p.group, (counts.get(p.group) ?? 0) + 1);
  const t = today();
  const upcoming = all.filter((p) => p.birthday).map((p) => ({ ...p, next: nextBirthday(p.birthday!) })).filter((p) => p.next <= addDays(t, 60)).sort((a, b) => a.next.getTime() - b.next.getTime());
  const byGroup = new Map<string, (typeof people)[number][]>();
  for (const p of people) byGroup.set(p.group, [...(byGroup.get(p.group) ?? []), p]);

  return (
    <>
      <PageHeader title="People" subtitle="Your directory: contacts, addresses, birthdays and gift ideas" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="People" value={String(all.length)} />
        <Kpi label="Groups" value={String(counts.size)} />
        <Kpi label="Birthdays in 30 days" value={String(upcoming.filter((u) => u.next <= addDays(t, 30)).length)} />
        <Kpi label="With gift ideas" value={String(all.filter((p) => p.giftIdeas).length)} />
      </div>

      <AddPanel label="Add a person" open={all.length === 0}>
        <form action={saveContact} className="space-y-3"><ContactFields groups={groups} /><button className="btn">Add</button></form>
      </AddPanel>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div>
          <form className="mb-4 flex gap-2">
            <input className="input" name="q" defaultValue={q} placeholder="Search name, number, email, address…" />
            {g && <input type="hidden" name="g" value={g} />}
            <button className="btn">Search</button>
          </form>
          <div className="mb-5 flex flex-wrap gap-2">
            <Link href="/people" className={`pill py-1 ${!g ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>Everyone · {all.length}</Link>
            {[...counts.entries()].map(([name, n]) => (
              <Link key={name} href={`/people?g=${encodeURIComponent(name)}`} className={`pill py-1 ${g === name ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>{name} · {n}</Link>
            ))}
          </div>
          {people.length === 0 ? <Empty>{q || g ? "No one matches that." : "Add family, friends, your hairstylist, your doctor…"}</Empty> : (
            <div className="space-y-6">
              {[...byGroup.entries()].map(([group, list]) => (
                <section key={group}>
                  <h2 className="eyebrow mb-2">{group}</h2>
                  <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                    {list.map((p) => (
                      <details key={p.id} className="card p-4">
                        <summary className="flex cursor-pointer list-none gap-3">
                          <span className="num flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mist text-xs font-semibold text-olive">{p.name.split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase()}</span>
                          <span className="min-w-0 text-sm">
                            <span className="block font-medium text-espresso">{p.name}</span>
                            {p.relation && <span className="block text-xs text-mocha">{p.relation}</span>}
                            <span className="mt-1 block space-y-0.5 text-xs text-mocha">
                              {p.phone && <a href={`tel:${p.phone}`} className="block hover:text-rosewood">{p.phone}</a>}
                              {p.email && <a href={`mailto:${p.email}`} className="block truncate hover:text-rosewood">{p.email}</a>}
                              {p.address && <span className="block truncate">{p.address}</span>}
                              {p.birthday && <span className="block">Birthday {p.birthday.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric" })}</span>}
                            </span>
                          </span>
                        </summary>
                        <div className="mt-3 border-t border-line pt-3 text-xs">
                          <div className="mb-1 flex justify-between"><span className="eyebrow">Gift history</span><Link href={`/gifts?p=${p.id}`} className="link">All gifts for {p.name.split(" ")[0]}</Link></div>
                          {p.gifts.length === 0 ? <p className="text-mocha">None logged yet.</p> : (
                            <ul className="space-y-0.5 text-mocha">{p.gifts.map((g) => <li key={g.id}>{g.given ? "" : "Idea: "}{g.item}{g.occasion ? ` · ${g.occasion}` : ""}{g.date ? ` · ${g.date.getUTCFullYear()}` : ""}</li>)}</ul>
                          )}
                        </div>
                        <form action={saveContact} className="mt-3 space-y-3 border-t border-line pt-3">
                          <input type="hidden" name="id" value={p.id} />
                          <ContactFields c={p} groups={groups} />
                          <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteContact} className="btn-danger">Delete</button></div>
                        </form>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
        <Card title="Birthdays coming up">
          {upcoming.length === 0 ? <p className="text-sm text-mocha">Add birthdays to people and they'll show here, with reminders a week ahead.</p> : (
            <ul className="space-y-2.5 text-sm">
              {upcoming.map((p) => (
                <li key={p.id}>
                  <div className="flex justify-between"><span className="text-espresso">{p.name}</span><span className="num text-xs text-mocha">{shortDate(p.next)}</span></div>
                  {p.giftIdeas && <div className="text-xs text-taupe">Gift ideas: {p.giftIdeas}</div>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
