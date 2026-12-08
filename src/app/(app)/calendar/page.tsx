import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { dayKey, eventsBetween, KIND_STYLE } from "@/lib/calendar";
import { addDays, addMonths, monthLabel, startOfMonth, today } from "@/lib/format";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Calendar" };
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const mParam = (d: Date) => d.toISOString().slice(0, 7);

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const m = (await searchParams).m;
  const month = m && /^\d{4}-\d{2}$/.test(m) ? new Date(`${m}-01T00:00:00Z`) : startOfMonth(today());
  const gridStart = addDays(month, -month.getUTCDay());
  const next = addMonths(month, 1);
  const gridEnd = addDays(next, (7 - next.getUTCDay()) % 7);
  const events = await eventsBetween(user.id, gridStart, gridEnd);
  const days: Date[] = [];
  for (let d = gridStart; d < gridEnd; d = addDays(d, 1)) days.push(d);
  const t = today();
  const inMonth = days.filter((d) => d.getUTCMonth() === month.getUTCMonth() && events.get(dayKey(d))?.length);

  return (
    <>
      <PageHeader title="Calendar" subtitle="To-dos, bills, posts, birthdays, car service and payments, all in one place">
        <div className="flex items-center gap-1">
          <Link className="btn-ghost" href={`/calendar?m=${mParam(addMonths(month, -1))}`}>‹</Link>
          <span className="serif min-w-44 text-center text-xl">{monthLabel(month)}</span>
          <Link className="btn-ghost" href={`/calendar?m=${mParam(addMonths(month, 1))}`}>›</Link>
          <Link className="btn-soft ml-2 py-1 text-xs" href="/calendar">Today</Link>
        </div>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(KIND_STYLE).map(([k, c]) => <span key={k} className={`pill ${c}`}>{k}</span>)}
        <span className="pill bg-paper text-taupe">Google / Outlook calendar sync coming soon</span>
      </div>

      <div className="card hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-line bg-champagne/30">
          {DOW.map((d) => <div key={d} className="eyebrow px-2 py-2 text-center">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const list = events.get(dayKey(d)) ?? [];
            const other = d.getUTCMonth() !== month.getUTCMonth();
            const isToday = d.getTime() === t.getTime();
            return (
              <div key={dayKey(d)} className={`min-h-28 border-b border-r border-line p-1.5 ${other ? "bg-linen/60" : ""}`}>
                <div className={`num mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs ${isToday ? "bg-rosewood text-white" : other ? "text-taupe" : "text-mocha"}`}>{d.getUTCDate()}</div>
                <div className="space-y-0.5">
                  {list.slice(0, 4).map((e, i) => (
                    <Link key={i} href={e.href} className={`block truncate rounded px-1.5 py-0.5 text-[11px] ${KIND_STYLE[e.kind]} ${e.done ? "line-through opacity-60" : ""}`}>{e.title}</Link>
                  ))}
                  {list.length > 4 && <div className="px-1 text-[11px] text-taupe">+{list.length - 4} more</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 md:hidden">
        {inMonth.length === 0 && <p className="text-sm text-mocha">Nothing on the calendar this month.</p>}
        {inMonth.map((d) => (
          <div key={dayKey(d)} className="card p-3">
            <div className={`eyebrow mb-2 ${d.getTime() === t.getTime() ? "text-rosewood" : ""}`}>{d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" })}</div>
            <div className="space-y-1">
              {events.get(dayKey(d))!.map((e, i) => <Link key={i} href={e.href} className={`block rounded-lg px-2 py-1 text-sm ${KIND_STYLE[e.kind]} ${e.done ? "line-through opacity-60" : ""}`}>{e.title}</Link>)}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
