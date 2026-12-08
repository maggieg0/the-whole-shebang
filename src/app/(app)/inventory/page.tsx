import Link from "next/link";
import type { InventoryItem, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { centsToInput, dateInput, money } from "@/lib/format";
import { AddPanel, Empty, Field, PageHeader } from "@/components/ui";
import { addItem, deleteItem, updateItem } from "./actions";

export const metadata = { title: "Inventory" };

function ItemFields({ item, loc }: { item?: InventoryItem; loc?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Item" className="sm:col-span-3">
        <input className="input" name="name" required defaultValue={item?.name} placeholder="e.g. KitchenAid mixer" />
      </Field>
      <Field label="Where it is" className="sm:col-span-3">
        <input className="input" name="location" list="locations" required defaultValue={item?.location ?? loc} placeholder="e.g. Kitchen › top cabinet" />
      </Field>
      <Field label="Category" className="sm:col-span-2">
        <input className="input" name="category" list="categories" defaultValue={item?.category ?? ""} placeholder="e.g. Appliances" />
      </Field>
      <Field label="How many" className="sm:col-span-1">
        <input className="input" name="quantity" inputMode="numeric" defaultValue={item?.quantity ?? 1} />
      </Field>
      <Field label="Value (each)" className="sm:col-span-1">
        <input className="input" name="value" inputMode="decimal" defaultValue={centsToInput(item?.valueCents)} placeholder="0.00" />
      </Field>
      <Field label="Bought" className="sm:col-span-2">
        <input className="input" type="date" name="purchaseDate" defaultValue={dateInput(item?.purchaseDate)} />
      </Field>
      <Field label="Notes (serial #, warranty, who borrowed it…)" className="sm:col-span-6">
        <input className="input" name="notes" defaultValue={item?.notes ?? ""} />
      </Field>
    </div>
  );
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; loc?: string }> }) {
  const user = await requireUser();
  const { q = "", loc = "" } = await searchParams;
  const where: Prisma.InventoryItemWhereInput = { userId: user.id };
  if (loc) where.location = loc;
  if (q) {
    where.OR = ["name", "location", "category", "notes"].map((f) => ({ [f]: { contains: q, mode: "insensitive" } }));
  }
  const [items, locations, categories, totals] = await Promise.all([
    db.inventoryItem.findMany({ where, orderBy: [{ location: "asc" }, { name: "asc" }] }),
    db.inventoryItem.groupBy({ by: ["location"], where: { userId: user.id }, _count: true, orderBy: { location: "asc" } }),
    db.inventoryItem.findMany({ where: { userId: user.id, category: { not: null } }, distinct: ["category"], select: { category: true } }),
    db.inventoryItem.findMany({ where: { userId: user.id }, select: { quantity: true, valueCents: true } }),
  ]);
  const totalValue = totals.reduce((s, i) => s + (i.valueCents ?? 0) * i.quantity, 0);
  const byLocation = new Map<string, InventoryItem[]>();
  for (const i of items) byLocation.set(i.location, [...(byLocation.get(i.location) ?? []), i]);

  return (
    <>
      <PageHeader
        emoji="📦"
        title="Inventory"
        subtitle={`${totals.length} things in ${locations.length} places${totalValue ? ` · about ${money(totalValue)} total` : ""}`}
      />
      <datalist id="locations">{locations.map((l) => <option key={l.location} value={l.location} />)}</datalist>
      <datalist id="categories">{categories.map((c) => <option key={c.category} value={c.category!} />)}</datalist>

      <AddPanel label="Add something you own" open={totals.length === 0}>
        <form action={addItem} className="space-y-3">
          <ItemFields loc={loc} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      <form className="mb-4 flex gap-2">
        <input className="input" name="q" defaultValue={q} placeholder="🔎 Where's my…?" />
        {loc && <input type="hidden" name="loc" value={loc} />}
        <button className="btn">Search</button>
      </form>
      {locations.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link href="/inventory" className={`pill ${!loc ? "bg-brand-600 text-white" : "bg-stone-100 hover:bg-stone-200"}`}>All</Link>
          {locations.map((l) => (
            <Link key={l.location} href={`/inventory?loc=${encodeURIComponent(l.location)}`}
              className={`pill ${loc === l.location ? "bg-brand-600 text-white" : "bg-stone-100 hover:bg-stone-200"}`}>
              {l.location} · {l._count}
            </Link>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <Empty>{q || loc ? "Nothing matches that." : "Start with one room. Add a few things, then keep going."}</Empty>
      ) : (
        <div className="space-y-6">
          {[...byLocation.entries()].map(([location, list]) => (
            <section key={location}>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">📍 {location}</h2>
              <ul className="card divide-y divide-stone-100">
                {list.map((i) => (
                  <li key={i.id} className="px-4 py-3">
                    <details>
                      <summary className="flex cursor-pointer list-none items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm">{i.name}{i.quantity > 1 && <span className="text-stone-500"> × {i.quantity}</span>}</div>
                          <div className="truncate text-xs text-stone-500">{[i.category, i.notes].filter(Boolean).join(" · ")}</div>
                        </div>
                        {i.valueCents != null && <div className="text-xs text-stone-500">{money(i.valueCents * i.quantity)}</div>}
                      </summary>
                      <form action={updateItem} className="mt-3 space-y-3 rounded-xl bg-stone-50 p-3">
                        <input type="hidden" name="id" value={i.id} />
                        <ItemFields item={i} />
                        <div className="flex justify-between">
                          <button className="btn">Save</button>
                          <button formAction={deleteItem} className="btn-danger">Delete</button>
                        </div>
                      </form>
                    </details>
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
