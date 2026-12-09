import Link from "next/link";
import type { Sale, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { centsToInput, dateInput, money, shortDate, today } from "@/lib/format";
import { PLACES, SALE_CARRIERS, SALE_PLATFORMS, netCents } from "@/lib/errands";
import { AddPanel, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { FileChips, Files } from "@/components/Files";
import { FilePicker } from "@/components/FilePicker";
import { addSale, advanceSale, deleteSale, importResale, setSaleCarrier, updateSale } from "./actions";
import { SoldPrompt } from "@/components/SoldPrompt";

export const metadata = { title: "Resale" };

type Inv = { id: string; name: string; location: string; valueCents: number | null };
const LABEL: Record<SaleStatus, string> = { LISTED: "Listed", SOLD: "Sold, needs shipping", SHIPPED: "Shipped, waiting on payout", PAID: "Paid" };
const NEXT: Record<SaleStatus, string | null> = { LISTED: "Mark sold", SOLD: "Mark shipped", SHIPPED: "Mark paid", PAID: null };
const TONE: Record<SaleStatus, string> = { LISTED: "bg-mist text-olive", SOLD: "bg-blush text-burgundy", SHIPPED: "bg-champagne text-mocha", PAID: "bg-linen text-taupe" };

function SaleFields({ s, inventory }: { s?: Sale; inventory: Inv[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="From your inventory" className="sm:col-span-3">
        <select className="input" name="inventoryItemId" defaultValue={s?.inventoryItemId ?? ""}>
          <option value="">Not in inventory</option>
          {inventory.map((i) => <option key={i.id} value={i.id}>{i.name} · {i.location}</option>)}
        </select>
      </Field>
      <Field label="Item" className="sm:col-span-3"><input className="input" name="item" defaultValue={s?.item} placeholder="Or type it: Reformation midi dress" /></Field>
      <Field label="Selling on" className="sm:col-span-2"><input className="input" name="platform" list="platforms" defaultValue={s?.platform ?? ""} /></Field>
      <Field label="Stage" className="sm:col-span-2">
        <select className="input" name="status" defaultValue={s?.status ?? "LISTED"}>{(Object.keys(LABEL) as SaleStatus[]).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}</select>
      </Field>
      <Field label="Listed at" className="sm:col-span-1"><input className="input" name="listPrice" inputMode="decimal" defaultValue={centsToInput(s?.listPriceCents)} /></Field>
      <Field label="Sold for" className="sm:col-span-1"><input className="input" name="soldPrice" inputMode="decimal" defaultValue={centsToInput(s?.soldPriceCents)} /></Field>
      <Field label="Fees & shipping you paid" className="sm:col-span-2"><input className="input" name="fees" inputMode="decimal" defaultValue={centsToInput(s?.feesCents)} /></Field>
      <Field label="Carrier" className="sm:col-span-2"><input className="input" name="carrier" list="carriers" defaultValue={s?.carrier ?? ""} placeholder="USPS" /></Field>
      <Field label="Drop off at" className="sm:col-span-2"><input className="input" name="dropOff" list="places" defaultValue={s?.dropOff ?? ""} placeholder="Post Office" /></Field>
      <Field label="Ship by" className="sm:col-span-2"><input className="input" type="date" name="shipBy" defaultValue={dateInput(s?.shipBy)} /></Field>
      <Field label="Buyer" className="sm:col-span-2"><input className="input" name="buyer" defaultValue={s?.buyer ?? ""} /></Field>
      <Field label="Tracking" className="sm:col-span-2"><input className="input" name="tracking" defaultValue={s?.tracking ?? ""} /></Field>
      <Field label="Listing link" className="sm:col-span-2"><input className="input" type="url" name="link" defaultValue={s?.link ?? ""} placeholder="https://" /></Field>
      {s && <>
        <Field label="Listed" className="sm:col-span-1"><input className="input" type="date" name="listedDate" defaultValue={dateInput(s.listedDate)} /></Field>
        <Field label="Sold" className="sm:col-span-1"><input className="input" type="date" name="soldDate" defaultValue={dateInput(s.soldDate)} /></Field>
        <Field label="Shipped" className="sm:col-span-1"><input className="input" type="date" name="shippedDate" defaultValue={dateInput(s.shippedDate)} /></Field>
        <Field label="Paid" className="sm:col-span-1"><input className="input" type="date" name="paidDate" defaultValue={dateInput(s.paidDate)} /></Field>
      </>}
      <Field label="Target price" className="sm:col-span-1"><input className="input" name="target" inputMode="decimal" defaultValue={centsToInput(s?.targetCents)} /></Field>
      <Field label="Lowest you'll take" className="sm:col-span-1"><input className="input" name="min" inputMode="decimal" defaultValue={centsToInput(s?.minCents)} /></Field>
      <Field label="Notes" className={s ? "sm:col-span-2" : "sm:col-span-4"}><input className="input" name="notes" defaultValue={s?.notes ?? ""} /></Field>
      <Field label="Listing details" className="sm:col-span-6"><textarea className="input" name="details" rows={2} defaultValue={s?.details ?? ""} /></Field>
    </div>
  );
}

export default async function ResalePage({ searchParams }: { searchParams: Promise<{ s?: string; imported?: string; q?: string }> }) {
  const user = await requireUser();
  const { s: filter, imported, q } = await searchParams;
  const im = imported?.split(".").map(Number);
  const t = today();
  const [sales, inventory] = await Promise.all([
    db.sale.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: "desc" }] }),
    db.inventoryItem.findMany({ where: { userId: user.id, goneAt: null }, select: { id: true, name: true, location: true, valueCents: true }, orderBy: { name: "asc" } }),
  ]);
  const by = (st: SaleStatus) => sales.filter((x) => x.status === st);
  const year = t.getUTCFullYear();
  const earned = sales.filter((x) => x.status === "PAID" && (x.paidDate ?? x.soldDate ?? x.createdAt).getUTCFullYear() === year).reduce((sum, x) => sum + netCents(x), 0);
  const pending = [...by("SOLD"), ...by("SHIPPED")];
  const order: SaleStatus[] = ["SOLD", "SHIPPED", "LISTED", "PAID"];
  const match = (x: Sale) => !q || [x.item, x.ref, x.brand, x.buyer, x.platform].some((v) => v?.toLowerCase().includes(q.toLowerCase()));
  const shown = (filter ? sales.filter((x) => x.status === filter) : sales).filter(match).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  return (
    <>
      <PageHeader eyebrow="Finance" title="Resale" subtitle="What you're selling on Vinted, Marketplace and everywhere else, from listed to paid">
        <Link href="/errands?f=sale" className="btn-soft">Shipping errands</Link>
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Listed" value={String(by("LISTED").length)} sub={money(by("LISTED").reduce((x, y) => x + (y.listPriceCents ?? 0), 0)) + " asking"} />
        <Kpi label="Sold, to ship" value={String(by("SOLD").length)} tone={by("SOLD").some((x) => x.shipBy && x.shipBy < t) ? "bad" : by("SOLD").length ? "warn" : undefined} />
        <Kpi label="Waiting on payout" value={money(pending.reduce((x, y) => x + netCents(y), 0))} sub={`${pending.length} sold, paid out after delivery`} />
        <Kpi label={`Money in hand ${year}`} value={money(earned)} sub={`${by("PAID").length} completed, after fees`} tone="good" />
      </div>
      <datalist id="platforms">{SALE_PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>
      <datalist id="carriers">{SALE_CARRIERS.map((p) => <option key={p} value={p} />)}</datalist>
      <datalist id="places">{PLACES.map((p) => <option key={p} value={p} />)}</datalist>
      <AddPanel label="List something" open={sales.length === 0}>
        <form action={addSale} className="space-y-3"><SaleFields inventory={inventory} /><button className="btn">Save</button></form>
      </AddPanel>
      {im && im.length === 11 && (
        <div className="card mb-4 border-sage bg-mist/50 p-4 text-sm">
          <div className="serif text-lg text-espresso">Imported {im[0] + im[1]} items{im[1] ? ` (${im[0]} new, ${im[1]} updated)` : ""}{im[2] ? `, skipped ${im[2]}` : ""}</div>
          <div className="mt-1 text-mocha">Listed {im[3]} ({money(im[4])}) · To ship {im[5]} ({money(im[6])}) · In transit {im[7]} ({money(im[8])}) · Completed {im[9]} ({money(im[10])})</div>
          {im[5] > 0 && <Link className="link mt-1 inline-block" href="/errands?f=sale">Your {im[5]} shipping errands are on Errands</Link>}
        </div>
      )}
      <AddPanel label="Import from your tracker spreadsheet (CSV)">
        <form action={importResale} className="space-y-3">
          <p className="text-sm text-mocha">Upload the CSV with columns like Item ID, Item name, Brand, Listing URL, Current price, Status, Final price, Sale date, Ship by and Shipment status. Items are matched on Item ID, so you can upload an updated file any time to refresh prices, views and stages.</p>
          <input className="input" type="file" name="file" accept=".csv,text/csv" required />
          <button className="btn">Import</button>
        </form>
      </AddPanel>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/resale" className={!filter ? "btn text-xs" : "btn-ghost text-xs"}>All</Link>
        {order.map((st) => <Link key={st} href={`/resale?s=${st}`} className={filter === st ? "btn text-xs" : "btn-ghost text-xs"}>{LABEL[st]} ({by(st).length})</Link>)}
        <form className="ml-auto"><input type="hidden" name="s" value={filter ?? ""} /><input className="input max-w-xs" name="q" defaultValue={q} placeholder="Search item, ID, brand, buyer…" /></form>
      </div>
      {shown.length === 0 ? <Empty>Nothing here yet.</Empty> : (
        <ul className="card divide-y divide-line">
          {shown.map((x) => (
            <li key={x.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm">{x.item}{x.link && <a href={x.link} target="_blank" rel="noreferrer" className="link ml-2 text-xs">listing</a>}</div>
                  <div className="text-xs text-mocha">
                    {[x.ref, x.platform, x.size,
                      x.soldPriceCents != null ? `sold ${money(x.soldPriceCents)}${x.feesCents ? `, ${money(netCents(x))} after fees` : ""}` : x.listPriceCents != null ? `asking ${money(x.listPriceCents)}` : null,
                      x.status === "SOLD" && (x.dropOff || x.carrier) ? `drop at ${x.dropOff ?? x.carrier}` : null,
                      x.buyer && `to ${x.buyer}`,
                      x.inventoryItemId && "from inventory",
                      x.status === "LISTED" && x.views != null ? `${x.views} views, ${x.favorites ?? 0} favorites` : null,
                      x.notes,
                    ].filter(Boolean).join(" · ")}
                    {x.status === "SOLD" && x.shipBy && <span className={x.shipBy < t ? "text-burgundy" : "text-rosewood"}> · ship by {shortDate(x.shipBy)}</span>}
                  </div>
                  <FileChips owners={[{ kind: "sale", id: x.id }]} />
                </div>
                {x.status === "SOLD" && (
                  <div className="flex items-center gap-1" role="group" aria-label="Which label">
                    {["SpeedX", "USPS"].map((c) => (
                      <form key={c} action={setSaleCarrier}>
                        <input type="hidden" name="id" value={x.id} /><input type="hidden" name="carrier" value={c} />
                        <button aria-pressed={x.carrier === c} className={`rounded-lg border px-2 py-1 text-[11px] ${x.carrier === c ? "border-eucalyptus bg-eucalyptus text-white" : "border-oat text-mocha hover:border-taupe"}`}>{c}</button>
                      </form>
                    ))}
                  </div>
                )}
                {x.status === "SOLD" && <FilePicker kind="sale" ownerId={x.id} label="Shipping label or QR" />}
                <span className={`pill ${TONE[x.status]}`}>{LABEL[x.status]}</span>
                {x.status === "LISTED" ? <SoldPrompt id={x.id} listPrice={x.listPriceCents ? centsToInput(x.listPriceCents) : undefined} action={advanceSale} /> : NEXT[x.status] && (
                  <form action={advanceSale}><input type="hidden" name="id" value={x.id} /><button className="btn-soft text-xs">{NEXT[x.status]}</button></form>
                )}
              </div>
              <details className="mt-1">
                <summary className="cursor-pointer text-[11px] text-rosewood">Edit</summary>
                <form key={`${x.status}-${x.soldPriceCents}`} action={updateSale} className="mt-2 space-y-3 rounded-xl bg-linen p-3">
                  <input type="hidden" name="id" value={x.id} />
                  <SaleFields s={x} inventory={x.inventoryItemId ? [...inventory, ...(inventory.some((i) => i.id === x.inventoryItemId) ? [] : [{ id: x.inventoryItemId, name: x.item, location: "sold", valueCents: null }])] : inventory} />
                  <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteSale} className="btn-danger">Delete</button></div>
                </form>
                <div className="mt-2 rounded-xl bg-linen p-3"><Files kind="sale" ownerId={x.id} label="Label, QR code or photo" /></div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
