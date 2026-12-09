import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getAlerts } from "@/lib/alerts";
import { monthSummary } from "@/lib/money";
import { upcomingService } from "@/lib/car";
import { dayKey, eventsBetween, KIND_STYLE } from "@/lib/calendar";
import { nextBirthday } from "@/lib/people";
import { fmtMetric, trackerByKey } from "@/lib/trackers";
import { addDays, money, monthLabel, shortDate, startOfMonth, today, TZ } from "@/lib/format";
import { AREAS } from "@/lib/registry";
import { Dot, ProgressBar } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { addTask } from "../tasks/actions";

export const metadata = { title: "Executive Dashboard" };

function Box({ title, href, className = "", children }: { title: string; href?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card flex flex-col p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="serif text-xl font-medium text-espresso">{title}</h2>
        {href && <Link href={href} className="font-label text-[11px] font-semibold uppercase tracking-wider text-rosewood hover:underline">Open</Link>}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className={`num mt-0.5 text-lg font-semibold ${tone ?? "text-espresso"}`}>{value}</div>
    </div>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Executive() {
  const user = await requireUser();
  const t = today();
  const d14 = addDays(t, 14);
  const d30 = addDays(t, 30);
  const errands = await db.errand.findMany({ where: { userId: user.id, done: false }, select: { place: true, dueDate: true } });
  const stopCount = new Map<string, number>();
  for (const e of errands) stopCount.set(e.place ?? "Anywhere", (stopCount.get(e.place ?? "Anywhere") ?? 0) + 1);
  const errandStops = [...stopCount.entries()].sort((a, b) => b[1] - a[1]);
  const [alerts, focus, routinesToday, openByArea, bills, pending, m, content, owed, events, contacts, car, metrics] = await Promise.all([
    getAlerts(user.id),
    db.task.findMany({ where: { userId: user.id, done: false, repeat: "NONE", OR: [{ dueDate: { lte: t } }, { priority: 1 }] }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }], take: 8 }),
    db.task.count({ where: { userId: user.id, done: false, repeat: { not: "NONE" }, dueDate: { lte: t } } }),
    db.task.groupBy({ by: ["area"], where: { userId: user.id, done: false }, _count: true }),
    db.bill.findMany({ where: { userId: user.id, active: true, dueDate: { lte: d30 } }, orderBy: { dueDate: "asc" } }),
    db.transaction.aggregate({ where: { userId: user.id, pending: true }, _sum: { amountCents: true }, _count: true }),
    monthSummary(user.id, startOfMonth(t)),
    db.contentItem.groupBy({ by: ["status"], where: { userId: user.id }, _count: true }),
    db.receivable.aggregate({ where: { userId: user.id, receivedDate: null }, _sum: { amountCents: true }, _count: true }),
    eventsBetween(user.id, t, addDays(t, 7)),
    db.contact.findMany({ where: { userId: user.id, birthday: { not: null } }, select: { id: true, name: true, birthday: true } }),
    upcomingService(user.id),
    db.metricLog.findMany({ where: { userId: user.id, date: t } }),
  ]);
  const upcomingRoutines = await db.task.findMany({ where: { userId: user.id, done: false, repeat: { notIn: ["NONE", "DAILY"] }, dueDate: { gt: t, lte: d30 } }, orderBy: { dueDate: "asc" }, take: 5 });
  const sum = (l: { amountCents: number }[]) => l.reduce((s, b) => s + b.amountCents, 0);
  const overdueBills = bills.filter((b) => b.dueDate < t);
  const bills14 = bills.filter((b) => b.dueDate >= t && b.dueDate <= d14);
  const bills30 = bills.filter((b) => b.dueDate > d14);
  const cc = (s: string) => content.find((c) => c.status === s)?._count ?? 0;
  const needs = alerts.filter((a) => a.level !== "info");
  const bdays = contacts.map((c) => ({ ...c, next: nextBirthday(c.birthday!) })).filter((c) => c.next <= d30).sort((a, b) => a.next.getTime() - b.next.getTime());
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i));
  const metric = (k: string) => metrics.find((x) => x.metric === k)?.value;
  const areaCount = (a: string) => openByArea.find((o) => o.area === a)?._count ?? 0;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Executive Dashboard · {new Date().toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" })}</div>
          <h1 className="text-4xl font-medium text-espresso">{greeting()}, {user.name}</h1>
        </div>
        <div className="card flex flex-wrap gap-x-8 gap-y-2 px-5 py-3">
          <Stat label="Needs you" value={String(needs.length)} tone={needs.length ? "text-rosewood" : "text-eucalyptus"} />
          <Stat label="Routines today" value={String(routinesToday)} />
          <Stat label="Bills next 14 days" value={money(sum(bills14))} />
          <Stat label="Spent this month" value={money(m.spent)} />
        </div>
      </div>

      <div className="grid grid-flow-row-dense grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12">
        <Box title="Needs you" href="/notifications" className="md:col-span-6 xl:col-span-4 xl:row-span-2">
          {needs.length === 0 ? <p className="text-sm text-mocha">All clear. Nothing urgent.</p> : (
            <ul className="space-y-2.5">
              {needs.slice(0, 9).map((a) => (
                <li key={a.id}><Link href={a.href} className="flex gap-2.5 text-sm hover:text-rosewood"><span className="mt-1.5"><Dot level={a.level} /></span><span className="min-w-0"><span className="block truncate text-espresso">{a.title}</span><span className="block truncate text-xs text-mocha">{a.detail}</span></span></Link></li>
              ))}
              {needs.length > 9 && <li className="text-xs text-taupe">+{needs.length - 9} more</li>}
            </ul>
          )}
        </Box>

        <Box title="Today's focus" href="/my-day" className="md:col-span-6 xl:col-span-5 xl:row-span-2">
          {focus.length === 0 ? <p className="text-sm text-mocha">Nothing due. {routinesToday ? `${routinesToday} routines on My Day.` : ""}</p> : <ul className="-mx-4 divide-y divide-line">{focus.map((x) => <TaskRow key={x.id} task={x} showArea />)}</ul>}
          <form action={addTask} className="mt-3 flex gap-2 border-t border-line pt-3">
            <input type="hidden" name="dueDate" value={dayKey(t)} />
            <input className="input" name="title" required placeholder="Quick add for today…" />
            <select className="input w-28 shrink-0 sm:w-36" name="area" defaultValue="PERSONAL">{AREAS.map((a) => <option key={a.slug} value={a.taskArea}>{a.title}</option>)}</select>
            <button className="btn">Add</button>
          </form>
        </Box>

        <Box title="This week" href="/calendar" className="md:col-span-6 xl:col-span-3 xl:row-span-2">
          <ul className="space-y-2.5">
            {days.map((d) => {
              const list = (events.get(dayKey(d)) ?? []).filter((e) => !e.done);
              return (
                <li key={dayKey(d)} className="flex gap-3">
                  <div className={`w-10 shrink-0 text-center ${d.getTime() === t.getTime() ? "text-rosewood" : "text-mocha"}`}>
                    <div className="eyebrow text-[10px]">{d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })}</div>
                    <div className="num text-lg leading-none">{d.getUTCDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5 pt-0.5">
                    {list.length === 0 ? <div className="text-xs text-oat">Open</div> : list.slice(0, 3).map((e, i) => <Link key={i} href={e.href} className={`block truncate rounded px-1.5 py-0.5 text-[11px] ${KIND_STYLE[e.kind]}`}>{e.title}</Link>)}
                    {list.length > 3 && <div className="text-[11px] text-taupe">+{list.length - 3} more</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Box>

        <Box title={`Money · ${monthLabel(t)}`} href="/money" className="md:col-span-6 xl:col-span-4">
          <div className="mb-2 flex items-baseline justify-between"><span className="num text-2xl font-semibold">{money(m.spent)}</span><span className="text-xs text-mocha">income {money(m.income)}</span></div>
          {m.budgeted > 0 && <><ProgressBar value={m.budgetSpent} max={m.budgeted} /><p className="mt-1 text-xs text-mocha">{money(m.budgeted - m.budgetSpent)} left of {money(m.budgeted)} budget</p></>}
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            {m.categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 6).map((c) => (
              <li key={c.id} className="flex justify-between"><span className="text-mocha">{c.name}</span><span className={`num ${c.monthlyLimitCents && c.spent > c.monthlyLimitCents ? "text-rosewood" : ""}`}>{money(c.spent)}</span></li>
            ))}
          </ul>
        </Box>

        <Box title="Accounts payable" href="/bills" className="md:col-span-3 xl:col-span-3">
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Overdue" value={money(sum(overdueBills))} tone={overdueBills.length ? "text-rosewood" : "text-eucalyptus"} />
            <Stat label="Next 14 days" value={money(sum(bills14))} />
            <Stat label="15–30 days" value={money(sum(bills30))} />
            <Stat label="Pending" value={money(pending._sum.amountCents)} />
          </dl>
        </Box>

        <Box title="Consumer Core" href="/a/consumer" className="md:col-span-3 xl:col-span-3">
          <div className="grid grid-cols-4 gap-1 text-center">
            {[["IDEA", "Ideas"], ["DRAFTING", "Draft"], ["READY", "Ready"], ["SCHEDULED", "Sched."]].map(([s, l]) => (
              <Link key={s} href="/content" className="rounded-lg bg-blush/60 py-1.5"><div className="num text-base font-semibold text-burgundy">{cc(s)}</div><div className="text-[10px] text-rosewood">{l}</div></Link>
            ))}
          </div>
          <p className="mt-3 text-xs text-mocha">Owed to you: <Link href="/receivables" className="num text-espresso hover:text-rosewood">{money(owed._sum.amountCents)}</Link> · {owed._count} payments</p>
        </Box>

        <Box title="Check-in" href="/a/health" className="md:col-span-2 xl:col-span-2">
          <ul className="space-y-1.5 text-sm">
            {["energy", "mood", "steps", "water"].map((k) => {
              const cfg = trackerByKey(k)!;
              return <li key={k} className="flex justify-between"><Link href={`/track/${k}`} className="text-mocha hover:text-rosewood">{cfg.title}</Link><span className="num text-xs">{fmtMetric(cfg, metric(k))}</span></li>;
            })}
          </ul>
        </Box>

        <Box title="Birthdays" href="/people" className="md:col-span-2 xl:col-span-3">
          {bdays.length === 0 ? <p className="text-sm text-mocha">None in the next 30 days.</p> : (
            <ul className="space-y-1.5 text-sm">{bdays.slice(0, 5).map((b) => <li key={b.id} className="flex justify-between"><span>{b.name}</span><span className="num text-xs text-mocha">{shortDate(b.next)}</span></li>)}</ul>
          )}
        </Box>

        <Box title="Car" href="/car" className="md:col-span-2 xl:col-span-3">
          {car.length === 0 ? <p className="text-sm text-mocha">Log a service with a next-due date to see it here.</p> : (
            <ul className="space-y-1.5 text-sm">{car.slice(0, 3).map((d, i) => <li key={i} className="flex justify-between gap-2"><span className="flex items-center gap-2"><Dot level={d.status === "overdue" ? "urgent" : d.status === "soon" ? "soon" : "ok"} />{d.service}</span><span className="num text-xs text-mocha">{d.nextDueDate ? shortDate(d.nextDueDate) : `${d.milesLeft?.toLocaleString() ?? "?"} mi`}</span></li>)}</ul>
          )}
        </Box>

        <Box title="Errands" href="/errands" className="md:col-span-3 xl:col-span-3">
          {errands.length === 0 ? <p className="text-sm text-mocha">Nothing to run out for.</p> : (
            <ul className="space-y-1.5 text-sm">
              {errandStops.slice(0, 4).map(([place, n]) => <li key={place} className="flex justify-between gap-2"><span className="truncate">{place}</span><span className="num shrink-0 text-xs text-mocha">{n}</span></li>)}
              {errands.some((e) => e.dueDate && e.dueDate <= t) && <li className="flex items-center gap-2 text-xs text-burgundy"><Dot level="urgent" />{errands.filter((e) => e.dueDate && e.dueDate <= t).length} due today or late</li>}
            </ul>
          )}
        </Box>

        <Box title="Coming up in Operations" href="/operations" className="md:col-span-3 xl:col-span-3">
          {upcomingRoutines.length === 0 ? <p className="text-sm text-mocha">No weekly-or-longer routines in the next 30 days.</p> : (
            <ul className="space-y-1.5 text-sm">{upcomingRoutines.map((r) => <li key={r.id} className="flex justify-between gap-2"><span className="truncate">{r.title}</span><span className="num shrink-0 text-xs text-mocha">{shortDate(r.dueDate)}</span></li>)}</ul>
          )}
        </Box>

        <section className="md:col-span-6 xl:col-span-12">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {AREAS.map((a) => (
              <Link key={a.slug} href={`/a/${a.slug}`} className="card px-4 py-3 transition hover:border-dusty">
                <div className="serif text-lg text-espresso">{a.title}</div>
                <div className="num text-[11px] uppercase tracking-wider text-taupe">{areaCount(a.taskArea)} open</div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
