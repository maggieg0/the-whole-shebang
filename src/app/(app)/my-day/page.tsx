import { ErrandRow } from "@/components/ErrandRow";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dayKey, eventsBetween, KIND_STYLE } from "@/lib/calendar";
import { addDays, longDate, shortDate, today } from "@/lib/format";
import { fmtMetric, trackerByKey } from "@/lib/trackers";
import { Card, ProgressBar } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { addTask } from "../tasks/actions";
import { logMetric } from "../track/actions";
import { AREAS } from "@/lib/registry";
import { findCity, getWeather, PLACE_SELECT, weatherPlace } from "@/lib/weather";
import { travelCityFor } from "@/lib/connect/travel";
import { Icon } from "@/components/Icon";
import { CityForm } from "@/components/CityForm";
import { endTravel } from "./actions";
import { JournalForm } from "@/components/JournalForm";
import { DailyBrief } from "@/components/connect/DailyBrief";

export const metadata = { title: "My Day" };

export default async function MyDay() {
  const user = await requireUser();
  const t = today();
  const [routines, todos, upcoming, events, metrics] = await Promise.all([
    db.task.findMany({ where: { userId: user.id, done: false, repeat: { not: "NONE" }, dueDate: { lte: t } } }),
    db.task.findMany({ where: { userId: user.id, done: false, repeat: "NONE", OR: [{ dueDate: { lte: t } }, { priority: 1, dueDate: null }] }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }] }),
    db.task.findMany({ where: { userId: user.id, done: false, dueDate: { gt: t, lte: addDays(t, 3) } }, orderBy: { dueDate: "asc" }, take: 8 }),
    eventsBetween(user.id, t, addDays(t, 1)),
    db.metricLog.findMany({ where: { userId: user.id, date: t, metric: { in: ["water", "steps", "mood", "sleep", "energy"] } } }),
  ]);
  const [me, entry, errands, errandCount] = await Promise.all([
    db.user.findUnique({ where: { id: user.id }, select: PLACE_SELECT }),
    db.journalEntry.findUnique({ where: { userId_date: { userId: user.id, date: t } } }),
    db.errand.findMany({ where: { userId: user.id, OR: [{ done: false, dueDate: { lte: addDays(t, 2) } }, { done: true, doneAt: t }] }, orderBy: [{ done: "asc" }, { dueDate: "asc" }], take: 8 }),
    db.errand.count({ where: { userId: user.id, done: false } }),
  ]);
  let place = weatherPlace(me, t);
  let tripNote: string | null = null;
  if (!place.traveling) {
    // No trip typed in: check the connected calendars for one.
    const trip = await travelCityFor(user.id).catch(() => null);
    const found = trip?.away ? await findCity(trip.city) : null;
    if (found) { place = { name: found.name, latitude: found.latitude, longitude: found.longitude, traveling: false, until: null }; tripNote = trip!.reason; }
  }
  const weather = await getWeather(place.latitude, place.longitude);
  const doneToday = await db.task.count({ where: { userId: user.id, done: true, doneAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } } });
  const schedule = (events.get(dayKey(t)) ?? []).filter((e) => e.kind !== "Task" && e.kind !== "Meeting"); // meetings are in the daily brief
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
        <div className="flex flex-wrap items-end gap-6">
        {weather && (
          <div className={`card flex items-center gap-3 px-4 py-2.5 ${weather.severe ? "border-rosewood bg-blush/50" : ""}`}>
            <Icon name={weather.icon} size={28} className={weather.severe ? "text-burgundy" : "text-eucalyptus"} />
            <div>
              <div className="num text-lg font-semibold text-espresso">{weather.high}° <span className="text-sm font-normal text-mocha">/ {weather.low}°</span></div>
              <div className="text-xs text-mocha">{weather.label}{weather.rainChance ? ` · ${weather.rainChance}% rain` : ""}{` · ${place.name.split(",")[0]}`}</div>
            </div>
          </div>
        )}
        {total > 0 && (
          <div className="w-56">
            <div className="mb-1 flex justify-between text-xs text-mocha"><span>Done today</span><span className="num">{doneToday} of {total}</span></div>
            <ProgressBar value={doneToday} max={total} />
          </div>
        )}
        </div>
      </div>

      <div className="mb-5"><DailyBrief userId={user.id} /></div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Routines today" href="/routines">
            {routines.length === 0 ? <p className="text-sm text-mocha">No routines today. Set them up in <Link className="link" href="/routines">Routines</Link>.</p> : (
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
              {(["energy", "mood"] as const).map((k) => (
              <form key={k} action={logMetric}>
                <input type="hidden" name="metric" value={k} />
                <span className="label">{trackerByKey(k)!.title}{m(k) ? ` · ${fmtMetric(trackerByKey(k)!, m(k))}` : ""}</span>
                <div className="grid grid-cols-5 gap-1">
                  {trackerByKey(k)!.scale!.map((sc, i) => (
                    <button key={sc} name="value" value={i + 1} className={`rounded-lg border px-0.5 py-1.5 text-[10px] ${m(k) === i + 1 ? "border-rosewood bg-blush text-burgundy" : "border-oat text-mocha hover:border-taupe"}`}>{sc}</button>
                  ))}
                </div>
              </form>
              ))}
            </div>
          </Card>
          <Card title="Errands" href="/errands">
            {errands.length === 0 ? <p className="text-sm text-mocha">{errandCount ? `Nothing due today. ${errandCount} errand${errandCount > 1 ? "s" : ""} on the list whenever you're out.` : "No errands. Add one on the Errands page."}</p> : (
              <>
                <ul className="divide-y divide-line">{errands.map((e) => <ErrandRow key={e.id} e={e} t={t} showPlace />)}</ul>
                {errandCount > errands.filter((e) => !e.done).length && <Link href="/errands" className="link mt-2 inline-block text-xs">{errandCount - errands.filter((e) => !e.done).length} more on the list</Link>}
              </>
            )}
          </Card>
          <Card title="Journal" href="/journal">
            <JournalForm entry={entry} date={t} />
          </Card>
          <Card title="Weather">
            <p className="mb-3 text-sm text-mocha">
              {weather ? "Showing" : "Weather is unavailable right now for"} {place.name}
              {tripNote ? <> for your trip on the calendar ({tripNote}).</> : place.traveling ? <> while you're traveling, through {shortDate(place.until)}. Back to {weatherPlace({ ...me!, travelCity: null }, t).name.split(",")[0]} after that.</> : "."}
            </p>
            {place.traveling && <form action={endTravel} className="mb-3"><button className="btn-ghost text-xs">I'm home, switch back</button></form>}
            <CityForm mode="travel" />
            <p className="mt-2 text-[11px] text-taupe">Trips on your connected calendars switch the city on their own. Use this for anything that isn't on a calendar.</p>
            <details className="mt-2 text-xs text-mocha"><summary className="cursor-pointer">Change home city</summary><div className="mt-2"><CityForm current={weatherPlace({ ...me!, travelCity: null }, t).name} /></div></details>
          </Card>
        </div>
      </div>
    </>
  );
}
