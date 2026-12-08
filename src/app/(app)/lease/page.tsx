import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCard } from "@/lib/infocard";
import { dateInput, money, parseDate, parseMoney, shortDate, startOfMonth, today } from "@/lib/format";
import { Card, Field, Kpi, PageHeader } from "@/components/ui";
import { saveInfoCard } from "../info-actions";
import { logRent } from "./actions";

const ordinal = (n: number) => `${n}${[, "st", "nd", "rd"][(n % 100 >> 3) ^ 1 && n % 10] || "th"}`;

export const metadata = { title: "Lease & Rent" };

export default async function LeasePage() {
  const user = await requireUser();
  const t = today();
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const [d, cat, search] = await Promise.all([
    getCard(user.id, "lease"),
    db.budgetCategory.findFirst({ where: { userId: user.id, name: "Rent & housing" } }),
    db.listItem.findMany({ where: { userId: user.id, list: "apartment-search", done: false }, orderBy: [{ rating: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], take: 6 }),
  ]);
  const payments = cat ? await db.transaction.findMany({ where: { userId: user.id, categoryId: cat.id }, orderBy: { date: "desc" }, take: 24 }) : [];
  const rent = parseMoney(d.rent ?? null);
  const paidYtd = payments.filter((p) => p.date >= yearStart).reduce((s, p) => s + p.amountCents, 0);
  const paidThisMonth = payments.some((p) => p.date >= startOfMonth(t));
  const end = parseDate(d.endDate ?? null);
  const daysLeft = end ? Math.round((end.getTime() - t.getTime()) / 86400000) : null;
  const f = (k: string, label: string, ph?: string, type = "text", span = "sm:col-span-2") => (
    <Field label={label} className={span}><input className="input" name={`f_${k}`} type={type} placeholder={ph} defaultValue={d[k] ?? ""} /></Field>
  );

  return (
    <>
      <PageHeader eyebrow="Home & Auto" title="Lease & Rent" subtitle="Your lease details, every rent payment, and the hunt for the next place" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Rent" value={rent ? money(rent) : "—"} sub={d.dueDay ? `due on the ${ordinal(Number(d.dueDay))}` : undefined} />
        <Kpi label="This month" value={paidThisMonth ? "Paid" : "Not yet"} tone={paidThisMonth ? "good" : "warn"} />
        <Kpi label="Paid this year" value={money(paidYtd)} />
        <Kpi label="Lease ends" value={end ? shortDate(end) : "—"} sub={daysLeft != null ? (daysLeft >= 0 ? `${daysLeft} days left` : "ended") : "month to month?"} tone={daysLeft != null && daysLeft < 60 ? "bad" : undefined} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Log a rent payment">
          <form action={logRent} className="grid gap-3 sm:grid-cols-6">
            <Field label="Amount" className="sm:col-span-2"><input className="input" name="amount" inputMode="decimal" required defaultValue={d.rent ?? ""} /></Field>
            <Field label="Date" className="sm:col-span-2"><input className="input" type="date" name="date" defaultValue={dateInput(t)} /></Field>
            <Field label="Note" className="sm:col-span-2"><input className="input" name="description" defaultValue={d.paidTo ? `Rent to ${d.paidTo}` : "Rent"} /></Field>
            <button className="btn sm:col-span-6 sm:justify-self-start">Log payment</button>
          </form>
          <ul className="mt-4 divide-y divide-line text-sm">
            {payments.length === 0 ? <li className="py-2 text-mocha">No payments logged yet.</li> : payments.slice(0, 12).map((p) => (
              <li key={p.id} className="flex justify-between py-1.5"><span>{shortDate(p.date)} · {p.description}</span><span className="num">{money(p.amountCents)}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-taupe">Payments also count toward your budget under "Rent &amp; housing".</p>
        </Card>

        <Card title="Lease details">
          <form action={saveInfoCard} className="grid gap-3 sm:grid-cols-6">
            <input type="hidden" name="key" value="lease" />
            {f("address", "Address", "", "text", "sm:col-span-6")}
            {f("paidTo", "Rent paid to", "Landlord or person")}
            {f("contact", "Landlord contact", "Phone or email")}
            {f("rent", "Monthly rent", "0.00")}
            {f("dueDay", "Due day", "1")}
            {f("startDate", "Lease start", "", "date")}
            {f("endDate", "Lease end", "", "date")}
            {f("deposit", "Deposit", "0.00")}
            {f("renewBy", "Notice needed by", "", "date")}
            {f("utilities", "Utilities included", "Water, trash…")}
            <Field label="Notes" className="sm:col-span-6"><textarea className="input" name="f_notes" rows={2} defaultValue={d.notes ?? ""} placeholder="Pet rules, parking, maintenance contact…" /></Field>
            <button className="btn sm:col-span-6 sm:justify-self-start">Save lease</button>
          </form>
        </Card>
      </div>

      <Card title="Apartment search" href="/lists/apartment-search" className="mt-5">
        {search.length === 0 ? <p className="text-sm text-mocha">Start a list of places to look at: rent, neighborhood, tour dates, links and your rating. <Link href="/lists/apartment-search" className="link">Add places</Link></p> : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {search.map((s) => (
              <li key={s.id} className="rounded-xl bg-linen p-3 text-sm">
                <div className="text-espresso">{s.title}{s.rating ? <span className="ml-2 text-xs text-gold">{"★".repeat(s.rating)}</span> : null}</div>
                <div className="text-xs text-mocha">{[s.extra && `${s.extra}/mo`, s.category, s.date && `Tour ${shortDate(s.date)}`].filter(Boolean).join(" · ")}</div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
