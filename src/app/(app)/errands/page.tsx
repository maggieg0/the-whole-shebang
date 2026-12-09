import Link from "next/link";
import type { Errand, Prisma, TaskArea } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AREAS, areaByTask } from "@/lib/registry";
import { dateInput, shortDate, today } from "@/lib/format";
import { PLACES, SALE_TAG } from "@/lib/errands";
import { AddPanel, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { addErrand, addReturn, deleteErrand, finishPlace, updateErrand } from "./actions";
import { ErrandRow } from "@/components/ErrandRow";
import { QuickDate } from "@/components/QuickDate";
import { Files } from "@/components/Files";
import { FilePicker } from "@/components/FilePicker";

export const metadata = { title: "Errands" };

function ErrandFields({ e, area }: { e?: Errand; area?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Errand" className="sm:col-span-3"><input className="input" name="title" required defaultValue={e?.title} placeholder="Drop off the black dress" /></Field>
      <Field label="Where" className="sm:col-span-3"><input className="input" name="place" list="places" defaultValue={e?.place ?? ""} placeholder="Dry cleaners" /></Field>
      <Field label="Area" className="sm:col-span-2">
        <select className="input" name="area" defaultValue={e?.area ?? area ?? "PERSONAL"}>{AREAS.map((a) => <option key={a.slug} value={a.taskArea}>{a.title}</option>)}</select>
      </Field>
      <Field label="By when (optional)" group className="sm:col-span-4"><QuickDate defaultValue={dateInput(e?.dueDate)} /></Field>
      <Field label="Notes" className="sm:col-span-6"><input className="input" name="notes" defaultValue={e?.notes ?? ""} placeholder="Ticket #, hours, what to bring" /></Field>
    </div>
  );
}

export default async function ErrandsPage({ searchParams }: { searchParams: Promise<{ a?: string; f?: string }> }) {
  const user = await requireUser();
  const { a, f } = await searchParams;
  const t = today();
  const where: Prisma.ErrandWhereInput = { userId: user.id };
  if (a) where.area = a as TaskArea;
  if (f === "sale") where.saleId = { not: null };
  if (f === "returns") where.returnId = { not: null };
  const [open, done] = await Promise.all([
    db.errand.findMany({ where: { ...where, done: false }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] }),
    db.errand.findMany({ where: { ...where, done: true }, orderBy: { doneAt: "desc" }, take: 15 }),
  ]);
  const returns = open.filter((e) => e.returnId);
  const places = new Map<string, Errand[]>();
  for (const e of open.filter((x) => !x.returnId)) places.set(e.place ?? "", [...(places.get(e.place ?? "") ?? []), e]);
  const stops = [...places.entries()].sort(([pa, la], [pb, lb]) => (pa === "" ? 1 : pb === "" ? -1 : 0) || lb.length - la.length || (la[0].dueDate?.getTime() ?? Infinity) - (lb[0].dueDate?.getTime() ?? Infinity));
  const dueNow = open.filter((e) => e.dueDate && e.dueDate <= t).length;
  const sales = open.filter((e) => e.saleId).length;
  const chip = (href: string, label: string, on: boolean) => <Link key={href} href={href} className={on ? "btn text-xs" : "btn-ghost text-xs"}>{label}</Link>;

  return (
    <>
      <PageHeader eyebrow="Operations" title="Errands" subtitle="Everything you have to go out and do, grouped by stop so one trip covers it all" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="To do" value={String(open.length)} />
        <Kpi label="Stops" value={String(stops.filter(([p]) => p).length)} sub="places to go" />
        <Kpi label="Due today or late" value={String(dueNow)} tone={dueNow ? "bad" : undefined} />
        <Kpi label="Sales to ship" value={String(sales)} sub={sales ? "from your resale tracker" : undefined} />
      </div>
      <datalist id="places">{PLACES.map((p) => <option key={p} value={p} />)}</datalist>
      <form action={addErrand} className="card mb-3 flex flex-wrap items-center gap-2 p-3">
        <input className="input min-w-48 flex-[2]" name="title" required placeholder="Add an errand: drop off the black dress…" aria-label="New errand" />
        <input className="input min-w-36 flex-1" name="place" list="places" placeholder="Where" aria-label="Where" />
        <input type="hidden" name="area" value={a ?? "PERSONAL"} />
        <QuickDate compact label="By when" />
        <button className="btn">Add</button>
      </form>
      <AddPanel label="More options: area and notes">
        <form action={addErrand} className="space-y-3"><ErrandFields area={a} /><button className="btn">Add</button></form>
      </AddPanel>
      <div className="mb-5 flex flex-wrap gap-2">
        {chip("/errands", "All", !a && !f)}
        {chip("/errands?f=returns", "Returns to make", f === "returns")}
        {chip("/errands?f=sale", SALE_TAG, f === "sale")}
        {AREAS.map((x) => chip(`/errands?a=${x.taskArea}`, x.title, a === x.taskArea))}
      </div>
      {(f === "returns" || (!f && !a) || returns.length > 0) && f !== "sale" && (
        <section className="card mb-5 p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="serif text-xl text-espresso">Returns to make</h2>
            <Link href="/lists/returns" className="font-label text-[11px] font-semibold uppercase tracking-wider text-rosewood hover:underline">Returns & Warranties</Link>
          </div>
          <form action={addReturn} className="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-linen p-2">
            <input className="input min-w-44 flex-[2]" name="title" required placeholder="What's going back: Target pillows…" aria-label="Item to return" />
            <input className="input min-w-32 flex-1" name="place" list="places" placeholder="Store or drop-off" aria-label="Store or drop-off" />
            <select className="input w-28" name="kind" aria-label="Return or exchange"><option>Return</option><option>Exchange</option></select>
            <QuickDate compact label="Return by" />
            <button className="btn">Add return</button>
          </form>
          {returns.length === 0 ? <p className="text-sm text-mocha">Nothing to take back.</p> : (
            <ul className="divide-y divide-line">{[...returns].sort((x, y) => (x.dueDate?.getTime() ?? Infinity) - (y.dueDate?.getTime() ?? Infinity)).map((e) => <ErrandRow key={e.id} e={e} t={t} showPlace />)}</ul>
          )}
          <p className="mt-1 text-[11px] text-taupe">Returns you add here, or on Returns & Warranties, show up in both places. Check one off and it&apos;s marked handled.</p>
        </section>
      )}
      {stops.length === 0 ? (returns.length ? null : <Empty>No errands. Enjoy staying in.</Empty>) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stops.map(([place, list]) => (
            <section key={place || "none"} className="card p-4">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h2 className="serif text-xl text-espresso">{place || "Anywhere / not set"}</h2>
                <span className="num text-xs text-taupe">{list.length} errand{list.length > 1 ? "s" : ""}</span>
              </div>
              <ul className="divide-y divide-line">{list.map((e) => (
                <div key={e.id}>
                  <ErrandRow e={e} t={t} />
                  {e.saleId && <div className="-mt-1 mb-1 ml-8"><FilePicker kind="sale" ownerId={e.saleId} label="Shipping label or QR" /></div>}
                  <details className="-mt-1 mb-2 ml-8">
                    <summary className="cursor-pointer text-[11px] text-rosewood">Edit</summary>
                    <form action={updateErrand} className="mt-2 space-y-2 rounded-xl bg-linen p-3">
                      <input type="hidden" name="id" value={e.id} /><ErrandFields e={e} />
                      <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteErrand} className="btn-danger">Delete</button></div>
                    </form>
                    <div className="mt-2 rounded-xl bg-linen p-3"><Files kind="errand" ownerId={e.id} /></div>
                  </details>
                </div>
              ))}</ul>
              {place && list.length > 1 && (
                <form action={finishPlace} className="mt-2"><input type="hidden" name="place" value={place} /><button className="btn-soft text-xs">Did them all at {place}</button></form>
              )}
            </section>
          ))}
        </div>
      )}
      {done.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm text-mocha">Recently done ({done.length})</summary>
          <ul className="card mt-2 divide-y divide-line px-4">{done.map((e) => <ErrandRow key={e.id} e={e} t={t} showPlace />)}</ul>
        </details>
      )}
    </>
  );
}
