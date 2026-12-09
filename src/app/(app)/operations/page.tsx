import Link from "next/link";
import type { Repeat, Task } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AREAS, areaBySlug } from "@/lib/registry";
import { weekdayName } from "@/lib/format";
import { AddPanel, Card, Empty, PageHeader } from "@/components/ui";
import { TaskFields } from "@/components/TaskFields";
import { TaskRow } from "@/components/TaskRow";
import { addTask } from "../tasks/actions";

export const metadata = { title: "Operations" };

const CADENCES: { repeat: Repeat; label: string }[] = [
  { repeat: "DAILY", label: "Daily" },
  { repeat: "WEEKLY", label: "Weekly" },
  { repeat: "BIWEEKLY", label: "Every 2 weeks" },
  { repeat: "MONTHLY", label: "Monthly" },
  { repeat: "QUARTERLY", label: "Quarterly" },
  { repeat: "SEMIANNUAL", label: "Every 6 months" },
  { repeat: "YEARLY", label: "Yearly" },
  { repeat: "MONTH_END", label: "Month end" },
  { repeat: "FIRST_BUSINESS_DAY", label: "1st business day" },
  { repeat: "BUSINESS_1ST_AND_16TH", label: "Twice a month (business days)" },
];
const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIME_ORDER: Record<string, number> = { MORNING: 0, MIDDAY: 1, EVENING: 2 };

export default async function OperationsPage({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const user = await requireUser();
  const a = areaBySlug((await searchParams).a ?? "");
  const routines = await db.task.findMany({
    where: { userId: user.id, done: false, repeat: { not: "NONE" }, ...(a ? { area: a.taskArea } : {}) },
    orderBy: [{ dueDate: "asc" }],
  });
  const sortByTime = (l: Task[]) => [...l].sort((x, y) => (TIME_ORDER[x.timeOfDay ?? ""] ?? 3) - (TIME_ORDER[y.timeOfDay ?? ""] ?? 3));
  const by = (r: Repeat) => routines.filter((t) => t.repeat === r);
  const matrix = await db.task.groupBy({ by: ["area", "repeat"], where: { userId: user.id, done: false, repeat: { not: "NONE" } }, _count: true });
  const cell = (area: string, r: string) => matrix.find((m) => m.area === area && m.repeat === r)?._count ?? 0;

  return (
    <>
      <PageHeader title="Operations" subtitle="The routines that run your life, from daily to yearly, across every area">
        <div className="flex gap-2">
          <Link href="/routines" className="btn-soft">Morning, night & weekly routines</Link>
          <Link href="/errands" className="btn-soft">Errands</Link>
          <Link href="/review" className="btn-ghost">Review & Reset</Link>
        </div>
      </PageHeader>

      <div className="card mb-6 overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="eyebrow px-4 py-2.5 text-left">Area</th>
              {CADENCES.map((c) => <th key={c.repeat} className="eyebrow px-2 py-2.5 text-center">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {AREAS.map((ar) => (
              <tr key={ar.slug} className="border-b border-line last:border-0">
                <td className="px-4 py-2"><Link href={`/operations?a=${ar.slug}`} className="hover:text-rosewood">{ar.title}</Link></td>
                {CADENCES.map((c) => {
                  const n = cell(ar.taskArea, c.repeat);
                  return <td key={c.repeat} className={`num px-2 py-2 text-center ${n ? "text-espresso" : "text-oat"}`}>{n || "·"}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <Link href="/operations" className={`pill py-1 ${!a ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>All areas</Link>
        {AREAS.map((ar) => <Link key={ar.slug} href={`/operations?a=${ar.slug}`} className={`pill py-1 ${a?.slug === ar.slug ? "bg-olive text-linen" : "bg-champagne/60 hover:bg-champagne"}`}>{ar.title}</Link>)}
      </div>

      <AddPanel label="Add a routine" open={routines.length === 0}>
        <form action={addTask} className="space-y-3">
          <TaskFields areaPicker placeholder="e.g. Morning skincare, church, Wednesday leg day, change air filter" defaults={{ title: "", notes: "", dueDate: "", priority: 2, repeat: "DAILY" }} />
          <p className="text-xs text-taupe">For a day-of-the-week routine, pick "Every week" and set the first date to that weekday.</p>
          <button className="btn">Add routine</button>
        </form>
      </AddPanel>

      {routines.length === 0 ? <Empty>No routines yet. Add your morning and night routine, weekly chores, monthly bills check, yearly checkups…</Empty> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {by("DAILY").length > 0 && (
            <Card title="Daily" className="lg:col-span-2">
              <div className="grid gap-x-6 md:grid-cols-3">
                {(["MORNING", "MIDDAY", "EVENING", ""] as const).map((tod) => {
                  const list = by("DAILY").filter((x) => (x.timeOfDay ?? "") === tod);
                  if (!list.length) return null;
                  return (
                    <div key={tod || "any"}>
                      <div className="eyebrow mb-1">{tod === "MORNING" ? "Morning" : tod === "MIDDAY" ? "Midday" : tod === "EVENING" ? "Evening & night" : "Any time"}</div>
                      <ul className="-mx-4 divide-y divide-line">{list.map((x) => <TaskRow key={x.id} task={x} showArea={!a} />)}</ul>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {by("WEEKLY").length > 0 && (
            <Card title="Weekly, by day" className="lg:col-span-2">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
                {WEEK.map((day) => {
                  const list = sortByTime(by("WEEKLY").filter((x) => x.dueDate && weekdayName(x.dueDate) === day));
                  return (
                    <div key={day} className="rounded-xl bg-linen/70 p-2">
                      <div className="eyebrow mb-1 px-1">{day}</div>
                      {list.length ? <ul className="-mx-2 divide-y divide-line">{list.map((x) => <TaskRow key={x.id} task={x} showArea={!a} />)}</ul> : <div className="px-1 text-xs text-oat">Free</div>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {CADENCES.slice(2).map((c) => by(c.repeat).length > 0 && (
            <Card key={c.repeat} title={c.label}>
              <ul className="-mx-4 divide-y divide-line">{by(c.repeat).map((x) => <TaskRow key={x.id} task={x} showArea={!a} />)}</ul>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-taupe">Checking off a routine schedules the next one.</p>
    </>
  );
}
