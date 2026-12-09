import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addMonths, longDate, shortDate, today } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Memory Book" };

export default async function MemoriesPage({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  const user = await requireUser();
  const t = today();
  const y = Number((await searchParams).y) || t.getUTCFullYear();
  const [entries, photos, answered] = await Promise.all([
    db.journalEntry.findMany({ where: { userId: user.id }, orderBy: { date: "asc" } }),
    db.photo.findMany({ where: { userId: user.id, kind: "JOURNAL" }, select: { id: true, refDate: true }, orderBy: { refDate: "asc" } }),
    db.listItem.findMany({ where: { userId: user.id, list: "prayers", done: true }, orderBy: { date: "desc" }, take: 50 }),
  ]);
  const md = (d: Date) => `${d.getUTCMonth()}-${d.getUTCDate()}`;
  const onThisDay = entries.filter((e) => md(e.date) === md(t) && e.date.getUTCFullYear() < t.getUTCFullYear());
  const monthAgo = entries.find((e) => e.date.getTime() === addMonths(t, -1).getTime());
  const sixMonths = entries.find((e) => e.date.getTime() === addMonths(t, -6).getTime());
  const flashbacks = [...onThisDay.map((e) => ({ e, label: `${t.getUTCFullYear() - e.date.getUTCFullYear()} year${t.getUTCFullYear() - e.date.getUTCFullYear() > 1 ? "s" : ""} ago today` })), ...(sixMonths ? [{ e: sixMonths, label: "6 months ago" }] : []), ...(monthAgo ? [{ e: monthAgo, label: "1 month ago" }] : [])];
  const years = [...new Set(entries.map((e) => e.date.getUTCFullYear()))].sort((a, b) => b - a);
  const inYear = entries.filter((e) => e.date.getUTCFullYear() === y && (e.high || e.low));
  const photosOn = (d: Date) => photos.filter((p) => p.refDate?.getTime() === d.getTime());
  const months = Array.from({ length: 12 }, (_, m) => ({ m, list: inYear.filter((e) => e.date.getUTCMonth() === m) })).filter((x) => x.list.length).reverse();
  const yearPhotos = photos.filter((p) => p.refDate?.getUTCFullYear() === y);

  return (
    <>
      <PageHeader eyebrow="Personal & Leisure · Journal" title="Memory Book" subtitle="Your highs and lows, photos, and flashbacks to this day in years past">
        <div className="flex flex-wrap gap-1">{(years.length ? years : [y]).map((yy) => <Link key={yy} href={`/memories?y=${yy}`} className={`pill py-1 ${yy === y ? "bg-eucalyptus text-linen" : "bg-champagne/60 text-mocha"}`}>{yy}</Link>)}</div>
      </PageHeader>

      <Card title="On this day" className="mb-6">
        {flashbacks.length === 0 ? <p className="text-sm text-mocha">Nothing from this day yet. Keep jotting a high or low now and then, and next year this fills with flashbacks.</p> : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {flashbacks.map(({ e, label }) => (
              <article key={e.id} className="rounded-xl bg-blush/40 p-3">
                <div className="eyebrow text-rosewood">{label} · {shortDate(e.date)}</div>
                {e.high && <p className="mt-1 text-sm">{e.high}</p>}
                {e.note && <p className="serif mt-1 italic text-espresso">{e.note}</p>}
                {e.answer && <p className="mt-1 text-sm"><span className="italic text-mocha">{e.prompt}</span> {e.answer}</p>}
                {photosOn(e.date).map((p) => <img key={p.id} src={`/api/photos/${p.id}`} alt="" className="mt-2 h-40 w-full rounded-lg object-cover" />)}
              </article>
            ))}
          </div>
        )}
      </Card>

      {yearPhotos.length > 0 && (
        <Card title={`Photos from ${y}`} className="mb-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {yearPhotos.map((p) => <a key={p.id} href={`/journal?d=${p.refDate!.toISOString().slice(0, 10)}`}><img src={`/api/photos/${p.id}`} alt="" className="aspect-square w-full rounded-lg object-cover" /><span className="text-[11px] text-mocha">{shortDate(p.refDate)}</span></a>)}
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {months.length === 0 ? <Empty>No highs or lows saved for {y} yet.</Empty> : months.map(({ m, list }) => (
            <Card key={m} title={new Date(Date.UTC(y, m, 1)).toLocaleDateString("en-US", { timeZone: "UTC", month: "long" })}>
              <ul className="space-y-2 text-sm">
                {list.map((e) => (
                  <li key={e.id} className="grid grid-cols-[4.5rem_1fr] gap-2">
                    <Link href={`/journal?d=${e.date.toISOString().slice(0, 10)}`} className="text-xs text-mocha hover:text-rosewood">{longDate(e.date).split(",")[0]} {e.date.getUTCDate()}</Link>
                    <div>{e.high && <p><span className="mr-1.5 text-[11px] font-semibold uppercase text-eucalyptus">High</span>{e.high}</p>}{e.low && <p className="text-mocha"><span className="mr-1.5 text-[11px] font-semibold uppercase text-rosewood">Low</span>{e.low}</p>}</div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
        <Card title="Answered prayers">
          {answered.length === 0 ? <p className="text-sm text-mocha">Prayers you mark answered collect here.</p> : <ul className="space-y-1.5 text-sm">{answered.map((a) => <li key={a.id}>{a.title}{a.category ? <span className="text-xs text-taupe"> · {a.category}</span> : null}</li>)}</ul>}
        </Card>
      </div>
    </>
  );
}
