import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dateInput, money, shortDate, today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { addGift, deleteGift, markGiven } from "./actions";

export const metadata = { title: "Gift History" };
const OCCASIONS = ["Birthday", "Christmas", "Anniversary", "Wedding", "Baby shower", "Graduation", "Mother's Day", "Father's Day", "Valentine's Day", "Thank you", "Just because"];

export default async function GiftsPage({ searchParams }: { searchParams: Promise<{ p?: string; o?: string; q?: string }> }) {
  const user = await requireUser();
  const { p, o, q } = await searchParams;
  const where: Prisma.GiftWhereInput = { userId: user.id };
  if (p) where.contactId = p;
  if (o) where.occasion = o;
  if (q) where.OR = ["item", "recipient", "occasion", "reaction"].map((f) => ({ [f]: { contains: q, mode: "insensitive" } }));
  const [gifts, people] = await Promise.all([
    db.gift.findMany({ where, orderBy: [{ given: "asc" }, { date: { sort: "desc", nulls: "first" } }] }),
    db.contact.findMany({ where: { userId: user.id }, select: { id: true, name: true, giftIdeas: true }, orderBy: { name: "asc" } }),
  ]);
  const person = p ? people.find((x) => x.id === p) : null;
  const ideas = gifts.filter((g) => !g.given), given = gifts.filter((g) => g.given);
  const year = today().getUTCFullYear();
  const spentThisYear = given.filter((g) => g.date && g.date.getUTCFullYear() === year).reduce((s, g) => s + (g.priceCents ?? 0), 0);
  const hits = given.filter((g) => g.reaction && /lov|favorite|hit|obsess|great/i.test(g.reaction));

  return (
    <>
      <PageHeader eyebrow="People" title={person ? `Gifts for ${person.name}` : "Gift History"} subtitle={person ? person.giftIdeas ? `Ideas from their card: ${person.giftIdeas}` : "Everything you've given and want to give them" : "Every gift you've given and every idea, to look back on for inspiration"}>
        {(p || o || q) && <Link href="/gifts" className="btn-ghost">All gifts</Link>}
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Gifts given" value={String(given.length)} />
        <Kpi label="Ideas saved" value={String(ideas.length)} />
        <Kpi label={`Spent in ${year}`} value={money(spentThisYear)} />
        <Kpi label="Big hits" value={String(hits.length)} sub="reactions you noted as loved" tone="good" />
      </div>
      <AddPanel label="Add a gift or idea" open={gifts.length === 0}>
        <form action={addGift} className="grid gap-3 sm:grid-cols-6">
          <Field label="For" className="sm:col-span-2">
            <select className="input" name="contactId" defaultValue={p ?? ""}><option value="">Someone not in People…</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </Field>
          <Field label="Or type a name" className="sm:col-span-2"><input className="input" name="recipient" /></Field>
          <Field label="Gift" className="sm:col-span-2"><input className="input" name="item" required /></Field>
          <Field label="Occasion" className="sm:col-span-2"><input className="input" name="occasion" list="occasions" /></Field>
          <Field label="Date" className="sm:col-span-1"><input className="input" type="date" name="date" defaultValue={dateInput(today())} /></Field>
          <Field label="Price" className="sm:col-span-1"><input className="input" name="price" inputMode="decimal" /></Field>
          <Field label="Link" className="sm:col-span-2"><input className="input" name="link" type="url" placeholder="https://" /></Field>
          <Field label="How it landed" className="sm:col-span-4"><input className="input" name="reaction" placeholder="She loved it, uses it daily…" /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="idea" className="h-4 w-4 accent-[#6f8571]" />Just an idea for now</label>
          <button className="btn sm:col-span-6 sm:justify-self-start">Save</button>
          <datalist id="occasions">{OCCASIONS.map((x) => <option key={x} value={x} />)}</datalist>
        </form>
      </AddPanel>
      <form className="mb-5 flex gap-2"><input type="hidden" name="p" value={p ?? ""} /><input className="input max-w-sm" name="q" defaultValue={q} placeholder="Search gifts: candle, books, Christmas…" /><button className="btn-soft">Search</button></form>
      {gifts.length === 0 ? <Empty>No gifts yet.</Empty> : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card title="Ideas to give">
            {ideas.length === 0 ? <p className="text-sm text-mocha">No ideas saved.</p> : (
              <ul className="space-y-2 text-sm">{ideas.map((g) => (
                <li key={g.id} className="rounded-lg bg-linen p-2">
                  <div>{g.item}</div><div className="text-xs text-mocha">for <Link className="hover:text-rosewood" href={g.contactId ? `/gifts?p=${g.contactId}` : "#"}>{g.recipient}</Link>{g.occasion ? ` · ${g.occasion}` : ""}{g.priceCents ? ` · ${money(g.priceCents)}` : ""}</div>
                  <form action={markGiven} className="mt-1 flex gap-1"><input type="hidden" name="id" value={g.id} /><input type="hidden" name="date" value={dateInput(today())} /><button className="btn-ghost text-xs">Gave it today</button></form>
                </li>
              ))}</ul>
            )}
          </Card>
          <Card title="Given" className="lg:col-span-2">
            <ul className="divide-y divide-line text-sm">
              {given.map((g) => (
                <li key={g.id} className="flex items-start gap-3 py-2">
                  <span className="w-20 shrink-0 text-xs text-mocha">{g.date ? shortDate(g.date) : "—"}</span>
                  <div className="min-w-0 flex-1">
                    <div>{g.item}{g.link && <a href={g.link} target="_blank" rel="noreferrer" className="link ml-2 text-xs">link</a>}</div>
                    <div className="text-xs text-mocha">
                      <Link href={g.contactId ? `/gifts?p=${g.contactId}` : "/gifts"} className="hover:text-rosewood">{g.recipient}</Link>
                      {g.occasion && <> · <Link href={`/gifts?o=${encodeURIComponent(g.occasion)}`} className="hover:text-rosewood">{g.occasion}</Link></>}
                      {g.priceCents ? ` · ${money(g.priceCents)}` : ""}{g.reaction ? ` · ${g.reaction}` : ""}
                    </div>
                  </div>
                  <form action={deleteGift}><input type="hidden" name="id" value={g.id} /><button aria-label="Delete" className="btn-danger">✕</button></form>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
