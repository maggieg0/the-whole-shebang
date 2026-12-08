import Link from "next/link";
import type { Task } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AREAS } from "@/lib/registry";
import { today } from "@/lib/format";
import { AddPanel, Card, Empty, Field, PageHeader } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { addRoutine } from "./actions";

export const metadata = { title: "Routines" };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIMES = [["MORNING", "Morning"], ["MIDDAY", "Midday"], ["EVENING", "Night"], ["", "Any time"]] as const;
const ORDER: Record<string, number> = { MORNING: 0, MIDDAY: 1, EVENING: 2 };

export default async function RoutinesPage() {
  const user = await requireUser();
  const all = await db.task.findMany({ where: { userId: user.id, done: false, repeat: { in: ["DAILY", "WEEKLY", "BIWEEKLY"] } }, orderBy: { createdAt: "asc" } });
  const daily = all.filter((t) => t.repeat === "DAILY");
  const weekly = all.filter((t) => t.repeat !== "DAILY");
  const sort = (l: Task[]) => [...l].sort((a, b) => (ORDER[a.timeOfDay ?? ""] ?? 3) - (ORDER[b.timeOfDay ?? ""] ?? 3));
  const todayIdx = today().getUTCDay();

  return (
    <>
      <PageHeader eyebrow="Operations" title="Routines" subtitle="Morning and night routines, and the things that happen on certain days. Today's show up on My Day.">
        <Link href="/operations" className="btn-ghost">All of Operations</Link>
      </PageHeader>

      <AddPanel label="Add a routine" open={all.length === 0}>
        <form action={addRoutine} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-6">
            <Field label="Routine" className="sm:col-span-3"><input className="input" name="title" required placeholder="e.g. Skincare, church, workout, take vitamins" /></Field>
            <Field label="Time of day" className="sm:col-span-1">
              <select className="input" name="timeOfDay" defaultValue="MORNING">{TIMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </Field>
            <Field label="Area" className="sm:col-span-2">
              <select className="input" name="area" defaultValue="PERSONAL">{AREAS.map((a) => <option key={a.slug} value={a.taskArea}>{a.title}</option>)}</select>
            </Field>
          </div>
          <div>
            <div className="label mb-1.5">Which days? Leave all off for every day</div>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <label key={d} className="cursor-pointer"><input type="checkbox" name="days" value={i} className="peer sr-only" /><span className="pill bg-champagne/60 py-1.5 peer-checked:bg-eucalyptus peer-checked:text-linen">{d.slice(0, 3)}</span></label>
              ))}
            </div>
          </div>
          <Field label="Steps or notes"><input className="input" name="notes" placeholder="Cleanser, vitamin C, moisturizer, SPF" /></Field>
          <button className="btn">Add routine</button>
        </form>
      </AddPanel>

      {all.length === 0 ? <Empty>No routines yet. Try a morning skincare routine, a night wind-down, Sunday church or a Wednesday workout.</Empty> : (
        <div className="space-y-5">
          <Card title="Every day">
            {daily.length === 0 ? <p className="text-sm text-mocha">Nothing daily yet.</p> : (
              <div className="grid gap-x-6 md:grid-cols-3">
                {TIMES.map(([v, l]) => {
                  const list = daily.filter((x) => (x.timeOfDay ?? "") === v);
                  if (!list.length) return null;
                  return (
                    <div key={v || "any"}>
                      <div className="eyebrow mb-1">{l}</div>
                      <ul className="-mx-4 divide-y divide-line">{list.map((x) => <TaskRow key={x.id} task={x} />)}</ul>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
          <Card title="By day of the week">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
              {DAYS.map((day, i) => {
                const list = sort(weekly.filter((x) => x.dueDate && x.dueDate.getUTCDay() === i));
                return (
                  <div key={day} className={`rounded-xl p-2 ${i === todayIdx ? "bg-mist/70 ring-1 ring-sage" : "bg-linen/70"}`}>
                    <div className="eyebrow mb-1 px-1">{day}{i === todayIdx ? " · today" : ""}</div>
                    {list.length ? <ul className="-mx-2 divide-y divide-line">{list.map((x) => <TaskRow key={x.id} task={x} />)}</ul> : <div className="px-1 text-xs text-oat">Free</div>}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
      <p className="mt-4 text-xs text-taupe">Checking off a routine schedules the next one. Monthly, quarterly and yearly routines live in <Link className="link" href="/operations">Operations</Link>.</p>
    </>
  );
}
