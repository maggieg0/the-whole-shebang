import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { longDate, parseDate, today } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";
import { JournalForm } from "@/components/JournalForm";

export const metadata = { title: "Journal" };

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const user = await requireUser();
  const day = parseDate((await searchParams).d ?? null) ?? today();
  const [entry, entries] = await Promise.all([
    db.journalEntry.findUnique({ where: { userId_date: { userId: user.id, date: day } } }),
    db.journalEntry.findMany({ where: { userId: user.id }, orderBy: { date: "desc" }, take: 120 }),
  ]);
  return (
    <>
      <PageHeader eyebrow="Personal & Leisure" title="Journal" subtitle="A high, a low, or anything memorable. Write when you feel like it, skip when you don't." />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card title={longDate(day)}>
          <form className="mb-3 flex gap-2"><input className="input" type="date" name="d" defaultValue={day.toISOString().slice(0, 10)} /><button className="btn-soft">Go</button></form>
          <JournalForm entry={entry} date={day} />
        </Card>
        <div className="space-y-3">
          {entries.length === 0 ? <Empty>Your entries will collect here, like a little scrapbook of your days.</Empty> : entries.map((e) => (
            <article key={e.id} className="card p-4">
              <a href={`/journal?d=${e.date.toISOString().slice(0, 10)}`} className="eyebrow hover:text-rosewood">{longDate(e.date)}</a>
              <div className="mt-2 space-y-1.5 text-sm">
                {e.high && <p><span className="mr-2 font-label text-[11px] font-semibold uppercase tracking-wider text-eucalyptus">High</span>{e.high}</p>}
                {e.low && <p><span className="mr-2 font-label text-[11px] font-semibold uppercase tracking-wider text-rosewood">Low</span>{e.low}</p>}
                {e.note && <p className="serif text-lg italic leading-snug text-espresso">{e.note}</p>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
