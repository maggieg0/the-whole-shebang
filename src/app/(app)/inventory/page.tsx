import Link from "next/link";
import type { InventoryItem, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { centsToInput, dateInput, money, shortDate } from "@/lib/format";
import { AddPanel, Empty, Field, PageHeader } from "@/components/ui";
import { addItem, deleteItem, updateItem } from "./actions";
import { addListItem } from "../lists/actions";

function splitLocation(l: string) {
  return l.split(/\s*(?:›|>|\/)\s*/).filter(Boolean);
}

export const metadata = { title: "Inventory" };

function ItemFields({ item, loc }: { item?: InventoryItem; loc?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Item" className="sm:col-span-3">
        <input className="input" name="name" required defaultValue={item?.name} placeholder="e.g. KitchenAid mixer" />
      </Field>
      <Field label="Where it is" className="sm:col-span-3">
        <input className="input" name="location" list="locations" required defaultValue={item?.location ?? loc} placeholder="Room › spot, e.g. Kitchen › top cabinet" />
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

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; loc?: string; room?: string; view?: string }> }) {
  const user = await requireUser();
  const { q = "", loc = "", room = "", view = "" } = await searchParams;
  const where: Prisma.InventoryItemWhereInput = { userId: user.id, goneAt: view === "gone" ? { not: null } : null };
  if (loc) where.location = loc;
  else if (room) where.location = { startsWith: room };
  if (q) {
    where.OR = ["name", "location", "category", "notes"].map((f) => ({ [f]: { contains: q, mode: "insensitive" } }));
  }
  const [items, locations, categories, totals, goneCount] = await Promise.all([
    db.inventoryItem.findMany({ where, orderBy: [{ location: "asc" }, { name: "asc" }] }),
    db.inventoryItem.groupBy({ by: ["location"], where: { userId: user.id, goneAt: null }, _count: true, orderBy: { location: "asc" } }),
    db.inventoryItem.findMany({ where: { userId: user.id, category: { not: null } }, distinct: ["category"], select: { category: true } }),
    db.inventoryItem.findMany({ where: { userId: user.id, goneAt: null }, select: { quantity: true, valueCents: true } }),
    db.inventoryItem.count({ where: { userId: user.id, goneAt: { not: null } } }),
  ]);
  const roomList = await db.listItem.findMany({ where: { userId: user.id, list: "rooms" }, orderBy: { createdAt: "asc" } });
  const lending = await db.listItem.findMany({ where: { userId: user.id, list: "lending", done: false, refId: { not: null }, category: "Lent to" } });
  const lent = new Map(lending.map((l) => [l.refId!, l.extra ?? "someone"]));
  const showMap = !q && !loc && !room && view !== "list" && view !== "gone";
  // Build the map: room → spot → count. "Kitchen › top cabinet" is room Kitchen, spot top cabinet.
  const rooms = new Map<string, { id?: string; spots: Map<string, number>; count: number }>();
  for (const r of roomList) rooms.set(r.title, { id: r.id, spots: new Map((r.notes ?? "").split(",").map((x) => x.trim()).filter(Boolean).map((x) => [x, 0])), count: 0 });
  for (const l of locations) {
    const [rm, ...rest] = splitLocation(l.location);
    const entry = rooms.get(rm) ?? { spots: new Map(), count: 0 };
    entry.count += l._count;
    if (rest.length) entry.spots.set(rest.join(" › "), (entry.spots.get(rest.join(" › ")) ?? 0) + l._count);
    rooms.set(rm, entry);
  }
  const totalValue = totals.reduce((s, i) => s + (i.valueCents ?? 0) * i.quantity, 0);
  const byLocation = new Map<string, InventoryItem[]>();
  for (const i of items) byLocation.set(i.location, [...(byLocation.get(i.location) ?? []), i]);

  return (
    <>
      <PageHeader
        eyebrow="Home & Auto"
        title="Inventory"
        subtitle={`${totals.length} things in ${locations.length} places${totalValue ? ` · about ${money(totalValue)} total` : ""}`}
      />
      {(goneCount > 0 || view === "gone") && (
        <div className="mb-4 text-sm">{view === "gone" ? <Link className="link" href="/inventory">Back to everything you have</Link> : <Link className="link" href="/inventory?view=gone">{goneCount} sold or gone</Link>}</div>
      )}
      <datalist id="locations">{locations.map((l) => <option key={l.location} value={l.location} />)}</datalist>
      <datalist id="categories">{categories.map((c) => <option key={c.category} value={c.category!} />)}</datalist>

      <AddPanel label="Add something you own" open={totals.length === 0}>
        <form action={addItem} className="space-y-3">
          <ItemFields loc={loc} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href="/inventory" className={`pill py-1 ${showMap ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>Apartment map</Link>
        <Link href="/inventory?view=list" className={`pill py-1 ${!showMap ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>All items</Link>
        {room && <span className="pill bg-blush py-1 text-burgundy">Room: {room}</span>}
      </div>
      <form className="mb-4 flex gap-2">
        <input className="input" name="q" defaultValue={q} placeholder="Where's my…?" />
        {loc && <input type="hidden" name="loc" value={loc} />}
        <button className="btn">Search</button>
      </form>
      {showMap ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[...rooms.entries()].map(([name, r]) => (
              <section key={name} className="card flex min-h-40 flex-col p-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <Link href={`/inventory?room=${encodeURIComponent(name)}`} className="serif text-2xl text-espresso hover:text-rosewood">{name}</Link>
                  <span className="num text-xs text-taupe">{r.count} item{r.count === 1 ? "" : "s"}</span>
                </div>
                <div className="grid flex-1 grid-cols-2 gap-2">
                  {[...r.spots.entries()].map(([spot, n]) => (
                    <Link key={spot} href={`/inventory?loc=${encodeURIComponent(`${name} › ${spot}`)}`} className="rounded-lg border border-dashed border-oat bg-linen/60 px-2.5 py-2 text-xs text-mocha hover:border-dusty hover:text-espresso">
                      <span className="block truncate">{spot}</span><span className="num text-[10px] text-taupe">{n}</span>
                    </Link>
                  ))}
                  {r.spots.size === 0 && <span className="col-span-2 text-xs text-taupe">No spots yet. Add items as "{name} › closet".</span>}
                </div>
              </section>
            ))}
            <form action={addListItem} className="flex min-h-40 flex-col justify-center gap-2 rounded-2xl border border-dashed border-oat p-4">
              <input type="hidden" name="list" value="rooms" />
              <span className="eyebrow">Add a room</span>
              <input className="input" name="title" required placeholder="e.g. Bedroom" />
              <input className="input" name="notes" placeholder="Spots, comma separated: closet, nightstand, dresser" />
              <button className="btn-soft">Add room</button>
            </form>
          </div>
          <p className="mt-3 text-xs text-taupe">Name an item's spot as "Room › spot" and it lands on the map. Tap a room or spot to see what's there. <Link href="/lists/rooms" className="link">Edit rooms</Link></p>
        </>
      ) : <>
      {locations.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link href="/inventory" className={`pill ${!loc ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>All</Link>
          {locations.map((l) => (
            <Link key={l.location} href={`/inventory?loc=${encodeURIComponent(l.location)}`}
              className={`pill ${loc === l.location ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>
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
              <h2 className="mb-2 text-sm font-semibold text-mocha">{location}</h2>
              <ul className="card divide-y divide-line">
                {list.map((i) => (
                  <li key={i.id} className="px-4 py-3">
                    <details>
                      <summary className="flex cursor-pointer list-none items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm">{i.name}{i.quantity > 1 && <span className="text-mocha"> × {i.quantity}</span>}{lent.get(i.id) && <Link href="/lists/lending" className="pill ml-2 bg-blush text-burgundy">Lent to {lent.get(i.id)}</Link>}</div>
                          <div className="truncate text-xs text-mocha">{[i.goneAt && `Gone ${shortDate(i.goneAt)}${i.goneNote ? `: ${i.goneNote}` : ""}`, i.category, i.notes].filter(Boolean).join(" · ")}</div>
                        </div>
                        {i.valueCents != null && <div className="text-xs text-mocha">{money(i.valueCents * i.quantity)}</div>}
                      </summary>
                      <form action={updateItem} className="mt-3 space-y-3 rounded-xl bg-linen p-3">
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
      </>}
    </>
  );
}
