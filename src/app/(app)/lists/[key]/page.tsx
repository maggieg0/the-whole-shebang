import { notFound } from "next/navigation";
import Link from "next/link";
import type { ListItem } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { listByKey, type ListConfig } from "@/lib/lists";
import { areaBySlug } from "@/lib/registry";
import { addDays, dateInput, shortDate, today } from "@/lib/format";
import { AddPanel, Empty, Field, PageHeader } from "@/components/ui";
import { addListItem, deleteListItem, toggleListItem, updateListItem } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  return { title: listByKey((await params).key)?.title ?? "List" };
}

function ItemFields({ cfg, item }: { cfg: ListConfig; item?: ListItem }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label={cfg.itemLabel} className="sm:col-span-3"><input className="input" name="title" required defaultValue={item?.title} /></Field>
      <Field label={cfg.categoryLabel ?? "Category"} className="sm:col-span-3">
        <input className="input" name="category" list={`cat-${cfg.key}`} defaultValue={item?.category ?? ""} />
      </Field>
      {cfg.withLink && <Field label={cfg.linkLabel ?? "Link"} className="sm:col-span-3"><input className="input" name="link" type="url" placeholder="https://" defaultValue={item?.link ?? ""} /></Field>}
      {cfg.extraLabel && <Field label={cfg.extraLabel} className="sm:col-span-3"><input className="input" name="extra" autoComplete="off" defaultValue={item?.extra ?? ""} /></Field>}
      {cfg.link2Label && <Field label={cfg.link2Label} className="sm:col-span-3"><input className="input" name="link2" placeholder="https:// or app link" defaultValue={item?.link2 ?? ""} /></Field>}
      {cfg.withRating && (
        <Field label="Rating" className="sm:col-span-1">
          <select className="input" name="rating" defaultValue={item?.rating ?? ""}>
            <option value="">—</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
          </select>
        </Field>
      )}
      {cfg.dateLabel && <Field label={cfg.dateLabel} className="sm:col-span-2"><input className="input" type="date" name="date" defaultValue={dateInput(item?.date ?? (cfg.key === "prayers" && !item ? today() : null))} /></Field>}
      <Field label="Notes" className={cfg.withLink || cfg.dateLabel ? "sm:col-span-2" : "sm:col-span-6"}><input className="input" name="notes" defaultValue={item?.notes ?? ""} /></Field>
    </div>
  );
}

export default async function ListPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ c?: string }> }) {
  const cfg = listByKey((await params).key);
  if (!cfg) notFound();
  const { c = "" } = await searchParams;
  const user = await requireUser();
  const all = await db.listItem.findMany({
    where: { userId: user.id, list: cfg.key },
    orderBy: cfg.warnDays ? [{ done: "asc" }, { date: { sort: "asc", nulls: "last" } }] : [{ done: "asc" }, { category: "asc" }, { createdAt: "desc" }],
  });
  const t = today();
  const cats = [...new Set([...(cfg.categories ?? []), ...all.map((i) => i.category).filter(Boolean) as string[]])];
  const items = c ? all.filter((i) => i.category === c) : all;
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const area = areaBySlug(cfg.area);

  const row = (i: ListItem) => (
    <li key={i.id} className="flex items-start gap-3 px-4 py-3">
      {cfg.doneLabel && (
        <form action={toggleListItem}>
          <input type="hidden" name="id" value={i.id} />
          <button aria-label={i.done ? "Undo" : cfg.doneLabel} title={i.done ? "Undo" : `Mark ${cfg.doneLabel.toLowerCase()}`}
            className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] ${i.done ? "border-eucalyptus bg-eucalyptus text-white" : "border-oat hover:border-eucalyptus"}`}>{i.done ? "✓" : ""}</button>
        </form>
      )}
      <details className="min-w-0 flex-1">
        <summary className="cursor-pointer list-none">
          <div className={`text-sm ${i.done ? "text-taupe line-through" : "text-espresso"}`}>{i.title}{i.rating ? <span className="ml-2 text-xs text-gold">{"★".repeat(i.rating)}</span> : null}</div>
          <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-mocha">
            {i.category && <span className="pill bg-champagne/60">{i.category}</span>}
            {i.extra && <span>{i.extra}</span>}
            {i.date && cfg.dateLabel && (
              <span className={cfg.warnDays && !i.done && i.date < t ? "font-medium text-rosewood" : cfg.warnDays && !i.done && i.date <= addDays(t, cfg.warnDays) ? "font-medium text-gold" : ""}>
                {cfg.warnDays ? (!i.done && i.date < t ? `${cfg.pastLabel ?? "Past due"} ` : `${cfg.dateLabel} `) : cfg.key === "prayers" ? "" : `${cfg.dateLabel} `}{shortDate(i.date)}
              </span>
            )}
            {i.notes && <span className="truncate">{i.notes}</span>}
          </div>
        </summary>
        {i.link && <a href={i.link} target="_blank" rel="noreferrer" className="link mt-2 block truncate text-xs">{i.link}</a>}
        {i.link2 && <a href={i.link2} target="_blank" rel="noreferrer" className="link mt-1 block truncate text-xs">{cfg.link2Label}</a>}
        <form action={updateListItem} className="mt-3 space-y-3 rounded-xl bg-linen p-3">
          <input type="hidden" name="id" value={i.id} />
          <ItemFields cfg={cfg} item={i} />
          <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteListItem} className="btn-danger">Delete</button></div>
        </form>
      </details>
    </li>
  );

  return (
    <>
      <PageHeader eyebrow={area?.title} title={cfg.title} subtitle={cfg.blurb} />
      {cfg.note && <p className="mb-4 rounded-xl bg-blush/50 px-4 py-2.5 text-sm text-burgundy">{cfg.note}</p>}
      <datalist id={`cat-${cfg.key}`}>{cats.map((x) => <option key={x} value={x} />)}</datalist>
      <AddPanel label={`Add ${cfg.itemLabel.toLowerCase()}`} open={all.length === 0}>
        <form action={addListItem} className="space-y-3">
          <input type="hidden" name="list" value={cfg.key} />
          <ItemFields cfg={cfg} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      {cats.length > 0 && all.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Link href={`/lists/${cfg.key}`} className={`pill py-1 ${!c ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>All</Link>
          {cats.filter((x) => all.some((i) => i.category === x)).map((x) => (
            <Link key={x} href={`/lists/${cfg.key}?c=${encodeURIComponent(x)}`} className={`pill py-1 ${c === x ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>{x}</Link>
          ))}
        </div>
      )}

      {items.length === 0 ? <Empty>Nothing here yet.</Empty> : (
        <>
          {open.length > 0 && <ul className="card divide-y divide-line">{open.map(row)}</ul>}
          {done.length > 0 && (
            <details className="mt-6" open={open.length === 0}>
              <summary className="cursor-pointer text-sm font-medium text-mocha">{cfg.doneLabel} ({done.length})</summary>
              <ul className="card mt-3 divide-y divide-line">{done.map(row)}</ul>
            </details>
          )}
        </>
      )}
    </>
  );
}
