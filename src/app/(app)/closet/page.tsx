import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dateInput, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, PageHeader } from "@/components/ui";
import { PhotoInput } from "@/components/PhotoInput";
import { addOutfit, addPiece, deleteOutfit, woreToday } from "./actions";

export const metadata = { title: "Closet & Outfits" };

const CLOSET = ["Clothes", "Tops", "Bottoms", "Dresses", "Outerwear", "Activewear", "Shoes", "Purses", "Bags", "Jewelry", "Accessories"];

export default async function ClosetPage() {
  const user = await requireUser();
  const [pieces, outfits] = await Promise.all([
    db.inventoryItem.findMany({ where: { userId: user.id, goneAt: null, category: { in: CLOSET, mode: "insensitive" } }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.outfit.findMany({ where: { userId: user.id }, orderBy: [{ date: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] }),
  ]);
  const byId = new Map(pieces.map((p) => [p.id, p]));
  // Pieces that show up together in outfits you liked.
  const pairs = new Map<string, Map<string, number>>();
  for (const o of outfits) {
    const w = (o.rating ?? 3) >= 4 ? 2 : 1;
    for (const a of o.pieceIds) for (const b of o.pieceIds) if (a !== b) {
      const m = pairs.get(a) ?? new Map(); m.set(b, (m.get(b) ?? 0) + w); pairs.set(a, m);
    }
  }
  const wornCount = new Map<string, number>();
  for (const o of outfits) for (const id of o.pieceIds) wornCount.set(id, (wornCount.get(id) ?? 0) + 1);
  const groups = [...new Set(pieces.map((p) => p.category ?? "Clothes"))];

  return (
    <>
      <PageHeader eyebrow="Home & Auto · Inventory" title="Closet & Outfits" subtitle="Your pieces, the outfits you make with them, and what goes well together">
        <Link href="/inventory" className="btn-ghost">Full inventory</Link>
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-2">
        <AddPanel label="Log an outfit" open={outfits.length === 0 && pieces.length > 0}>
          <form action={addOutfit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-6">
              <Field label="Name" className="sm:col-span-3"><input className="input" name="name" placeholder="e.g. Sunday church, brunch" /></Field>
              <Field label="Occasion" className="sm:col-span-3"><input className="input" name="occasion" list="occasions" /></Field>
              <Field label="Worn on" className="sm:col-span-3"><input className="input" type="date" name="date" defaultValue={dateInput(today())} /></Field>
              <Field label="Loved it?" className="sm:col-span-3"><select className="input" name="rating" defaultValue=""><option value="">—</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}</select></Field>
            </div>
            <datalist id="occasions">{["Work", "Church", "Date night", "Brunch", "Event", "Travel", "Content shoot", "Casual"].map((o) => <option key={o} value={o} />)}</datalist>
            <div>
              <div className="label">Pieces</div>
              {pieces.length === 0 ? <p className="text-xs text-mocha">Add pieces first.</p> : (
                <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg bg-linen p-2">
                  {groups.map((g) => (
                    <div key={g}><div className="eyebrow mb-1">{g}</div>
                      <div className="flex flex-wrap gap-1.5">{pieces.filter((p) => (p.category ?? "Clothes") === g).map((p) => (
                        <label key={p.id} className="cursor-pointer"><input type="checkbox" name="pieces" value={p.id} className="peer sr-only" /><span className="pill bg-paper py-1 text-mocha peer-checked:bg-eucalyptus peer-checked:text-linen">{p.name}</span></label>
                      ))}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <Field label="Notes"><input className="input" name="notes" placeholder="What made it work" /></Field>
            <PhotoInput label="Add a mirror pic (optional)" />
            <button className="btn">Save outfit</button>
          </form>
        </AddPanel>
        <AddPanel label="Add a piece" open={pieces.length === 0}>
          <form action={addPiece} className="grid gap-3 sm:grid-cols-6">
            <Field label="Piece" className="sm:col-span-3"><input className="input" name="name" required placeholder="e.g. Cream cable-knit sweater" /></Field>
            <Field label="Kind" className="sm:col-span-3"><select className="input" name="category">{CLOSET.slice(1).map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Where it lives" className="sm:col-span-3"><input className="input" name="location" defaultValue="Bedroom › closet" /></Field>
            <Field label="Color, brand, size" className="sm:col-span-3"><input className="input" name="notes" /></Field>
            <button className="btn sm:col-span-6 sm:justify-self-start">Add piece</button>
          </form>
          <p className="mt-2 text-[11px] text-taupe">Pieces are saved in your inventory too, so you can find them on the apartment map.</p>
        </AddPanel>
      </div>

      <h2 className="eyebrow mb-3 mt-2">Outfits</h2>
      {outfits.length === 0 ? <Empty>Log what you wear and the app learns which pieces you love together.</Empty> : (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {outfits.map((o) => (
            <section key={o.id} className="card overflow-hidden">
              {o.photoId && <img src={`/api/photos/${o.photoId}`} alt={o.name} className="h-56 w-full object-cover" />}
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2"><h3 className="serif text-lg text-espresso">{o.name}</h3>{o.rating && <span className="text-xs text-gold">{"★".repeat(o.rating)}</span>}</div>
                <div className="mb-2 text-xs text-mocha">{[o.occasion, o.date && `worn ${shortDate(o.date)}`].filter(Boolean).join(" · ")}</div>
                <div className="flex flex-wrap gap-1">{o.pieceIds.map((id) => byId.get(id) && <span key={id} className="pill bg-champagne/60 text-mocha">{byId.get(id)!.name}</span>)}</div>
                {o.notes && <p className="mt-2 text-xs text-mocha">{o.notes}</p>}
                <div className="mt-3 flex gap-2">
                  <form action={woreToday}><input type="hidden" name="id" value={o.id} /><button className="btn-soft py-1 text-xs">Wore it today</button></form>
                  <form action={deleteOutfit}><input type="hidden" name="id" value={o.id} /><button className="btn-danger">Delete</button></form>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      <Card title="Your pieces and what they go with">
        {pieces.length === 0 ? <p className="text-sm text-mocha">No clothes, shoes or accessories in your inventory yet.</p> : (
          <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
            {pieces.map((p) => {
              const partners = [...(pairs.get(p.id)?.entries() ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => byId.get(id)?.name).filter(Boolean);
              return (
                <li key={p.id} className="border-b border-line py-1.5 text-sm">
                  <div className="flex justify-between gap-2"><span>{p.name} <span className="text-xs text-taupe">· {p.category}</span></span><span className="text-xs text-mocha">{wornCount.get(p.id) ? `in ${wornCount.get(p.id)} outfit${wornCount.get(p.id)! > 1 ? "s" : ""}` : "not worn yet"}</span></div>
                  {partners.length > 0 && <div className="text-xs text-eucalyptus">Goes with {partners.join(", ")}</div>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
