import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, addMonths, dateInput, monthLabel, parseDate, startOfMonth, today } from "@/lib/format";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Content Calendar" };

const TONE: Record<string, string> = {
  IDEA: "bg-linen text-mocha", DRAFTING: "bg-champagne text-mocha", READY: "bg-mist text-olive", SCHEDULED: "bg-blush text-burgundy", POSTED: "bg-eucalyptus text-linen",
};

export default async function ContentCalendar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const t = today();
  const month = startOfMonth(parseDate((await searchParams).m ?? null) ?? t);
  const gridStart = addDays(month, -month.getUTCDay());
  const items = await db.contentItem.findMany({ where: { userId: user.id, publishDate: { gte: gridStart, lt: addDays(gridStart, 42) } }, orderBy: { publishDate: "asc" } });
  const unscheduled = await db.contentItem.count({ where: { userId: user.id, publishDate: null, status: { not: "POSTED" } } });
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const key = (d: Date) => d.toISOString().slice(0, 10);

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Content Calendar" subtitle={`${monthLabel(month)} · everything planned, scheduled and posted`}>
        <div className="flex items-center gap-1">
          <Link className="btn-ghost" href={`/content/calendar?m=${dateInput(addMonths(month, -1))}`}>‹</Link>
          <Link className="btn-soft py-1 text-xs" href="/content/calendar">Today</Link>
          <Link className="btn-ghost" href={`/content/calendar?m=${dateInput(addMonths(month, 1))}`}>›</Link>
          <Link className="btn-soft ml-2" href="/content">Pipeline{unscheduled ? ` · ${unscheduled} without a date` : ""}</Link>
        </div>
      </PageHeader>
      <div className="mb-3 flex flex-wrap gap-2 text-[11px]">{Object.entries(TONE).map(([k, c]) => <span key={k} className={`pill ${c}`}>{k[0] + k.slice(1).toLowerCase()}</span>)}</div>
      <div className="card overflow-x-auto">
        <div className="grid min-w-[760px] grid-cols-7">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="eyebrow border-b border-line px-2 py-2">{d}</div>)}
          {days.map((d) => {
            const list = items.filter((i) => i.publishDate && key(i.publishDate) === key(d));
            const out = d.getUTCMonth() !== month.getUTCMonth();
            return (
              <div key={key(d)} className={`min-h-28 border-b border-r border-line p-1.5 ${out ? "bg-linen/50" : ""} ${key(d) === key(t) ? "bg-mist/40" : ""}`}>
                <div className={`num mb-1 text-xs ${out ? "text-oat" : "text-mocha"}`}>{d.getUTCDate()}</div>
                <div className="space-y-1">{list.map((i) => <Link key={i.id} href="/content" title={`${i.title} · ${i.platform ?? ""} · ${i.status}`} className={`block truncate rounded px-1.5 py-0.5 text-[11px] ${TONE[i.status]}`}>{i.platform ? `${i.platform.slice(0, 2).toUpperCase()} · ` : ""}{i.title}</Link>)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
