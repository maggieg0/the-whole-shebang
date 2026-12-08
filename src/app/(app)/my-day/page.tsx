import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dayKey, eventsBetween, KIND_STYLE } from "@/lib/calendar";
import { addDays, longDate, today } from "@/lib/format";
import { fmtMetric, trackerByKey } from "@/lib/trackers";
import { Card, ProgressBar } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { addTask } from "../tasks/actions";
import { logMetric } from "../track/actions";
import { AREAS } from "@/lib/registry";

export const metadata = { title: "My Day" };

export default async function MyDay() {
  const user = await requireUser();
  const t = today();
  const [routines, todos, upcoming, events, metrics] = await Promise.all([
    db.task.findMany({ where: { userId: user.id, done: false, repeat: { not: "NONE" }, dueDate: { lte: t } } }),
    db.task.findMany({ where: { userId: user.id, done: false, repeat: "NONE", OR: [{ dueDate: { lte: t } }, { priority: 1, dueDate: null }] }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }] }),
    db.task.findMany({ where: { userId: user.id, done: false, dueDate: { gt: t, lte: addDays(t, 3) } }, orderBy: { dueDate: "asc" }, take: 8 }),
    eventsBetween(user.id, t, addDays(t, 1)),
    db.metricLog.findMany({ where: { userId: user.id, date: t, metric: { in: ["water", "steps", "mood", "sleep"] } } }),
  ]);
  const doneToday = await db.task.count({ where: { userId: user.id, done: true, doneAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } } });
  const schedule = (events.get(dayKey(t)) ?? []).filter((e) => e.kind !== "Task");
  const times = [["MORNING", "Morning"], ["MIDDAY", "Midday"], ["EVENING", "Evening & night"], ["", "Any time"]] as const;
  const total = routines.length + todos.length + doneToday;
  const m = (k: string) => metrics.find((x) => x.metric === k)?.value;

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{longDate(t)}</div>
          <h1 className="text-4xl font-medium text-espresso">My Day</h1>
          <p className="text-sm text-mocha">{routines.length} routines and {todos.length} to-dos across your life</p>
        </div>
        {total > 0 && (
          <div className="w-56">
            <div className="mb-1 flex justify-between text-xs text-mocha"><span>Done today</span><span className="num">{doneToday} of {total}</span></div>
            <ProgressBar value={doneToday} max={total} />
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Routines today" href="/operations">
            {routines.length === 0 ? <p className="text-sm text-mocha">No routines today. Set them up in <Link className="link" href="/operations">Operations</Link>.</p> : (
              <div className="grid gap-x-6 md:grid-cols-2">
                {times.map(([k, label]) => {
                  const list = routines.filter((r) => (r.timeOfDay ?? "") === k);
                  if (!list.length) return null;
                  return (<div key={label}><div className="eyebrow mb-1">{label}</div><ul className="-mx-4 divide-y divide-line">{list.map((r) => <TaskRow key={r.id} task={r} showArea />)}</ul></div>);
                })}
              </div>
            )}
          </Card>
          <Card title="To-dos">
            {todos.length === 0 ? <p className="text-sm text-mocha">Nothing due today.</p> : <ul className="-mx-4 divide-y divide-line">{todos.map((x) => <TaskRow key={x.id} task={x} showArea />)}</ul>}
            <form action={addTask} className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              <input type="hidden" name="dueDate" value={dayKey(t)} />
              <input className="input min-w-48 flex-1" name="title" required placeholder="Add something for today…" />
              <select className="input w-44" name="area" defaultValue="PERSONAL">{AREAS.map((a) => <option key={a.slug} value={a.taskArea}>{a.title}</option>)}</select>
              <button className="btn">Add</button>
            </form>
          </Card>
          {upcoming.length > 0 && (
            <Card title="Next few days">
              <ul className="-mx-4 divide-y divide-line">{upcoming.map((x) => <TaskRow key={x.id} task={x} showArea />)}</ul>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card title="Schedule" href="/calendar">
            {schedule.length === 0 ? <p className="text-sm text-mocha">Nothing else on the calendar today.</p> : (
              <div className="space-y-1">{schedule.map((e, i) => <Link key={i} href={e.href} className={`block rounded-lg px-2 py-1.5 text-sm ${KIND_STYLE[e.kind]}`}>{e.title}</Link>)}</div>
            )}
            <p className="mt-3 text-xs text-taupe">Google and Outlook calendar sync is coming soon.</p>
          </Card>
          <Card title="Check-in">
            <div className="space-y-3">
              {(["water", "steps", "sleep"] as const).map((k) => {
                const cfg = trackerByKey(k)!;
                return (
                  <form key={k} action={logMetric} className="flex items-end gap-2">
                    <input type="hidden" name="metric" value={k} />
                    <label className="flex-1"><span className="label">{cfg.title}{m(k) != null ? ` · ${fmtMetric(cfg, m(k))}` : ""}</span><input className="input num" name="value" inputMode="decimal" placeholder={cfg.unit} defaultValue={m(k) ?? ""} /></label>
                    <button className="btn-soft">Save</button>
                  </form>
                );
              })}
              <form action={logMetric}>
                <input type="hidden" name="metric" value="mood" />
                <span className="label">Mood{m("mood") ? ` · ${fmtMetric(trackerByKey("mood")!, m("mood"))}` : ""}</span>
                <div className="grid grid-cols-5 gap-1">
                  {trackerByKey("mood")!.scale!.map((s, i) => (
                    <button key={s} name="value" value={i + 1} className={`rounded-lg border px-1 py-1.5 text-[11px] ${m("mood") === i + 1 ? "border-rosewood bg-blush text-burgundy" : "border-oat text-mocha hover:border-taupe"}`}>{s}</button>
                  ))}
                </div>
              </form>
            </div>
          </Card>
          <Card title="Email">
            <p className="text-sm text-mocha">Coming soon: your important email from every inbox, with promos and newsletters filtered out.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
