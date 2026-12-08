import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { monthSummary } from "@/lib/money";
import { upcomingService } from "@/lib/car";
import { addDays, money, monthLabel, shortDate, today, TZ } from "@/lib/format";
import { SECTIONS } from "@/lib/sections";
import { Card, ProgressBar } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { addTask } from "./tasks/actions";

export const metadata = { title: "Dashboard" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Dashboard() {
  const user = await requireUser();
  const t = today();
  const [focus, openByArea, bills, money_, content, nextPost, carDue, inventoryCount] = await Promise.all([
    db.task.findMany({
      where: { userId: user.id, done: false, OR: [{ dueDate: { lte: t } }, { priority: 1 }] },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }],
      take: 12,
    }),
    db.task.groupBy({ by: ["area"], where: { userId: user.id, done: false }, _count: true }),
    db.bill.findMany({ where: { userId: user.id, active: true, dueDate: { lte: addDays(t, 14) } }, orderBy: { dueDate: "asc" } }),
    monthSummary(user.id, t),
    db.contentItem.groupBy({ by: ["status"], where: { userId: user.id }, _count: true }),
    db.contentItem.findFirst({ where: { userId: user.id, status: { not: "POSTED" }, publishDate: { gte: t } }, orderBy: { publishDate: "asc" } }),
    upcomingService(user.id),
    db.inventoryItem.count({ where: { userId: user.id } }),
  ]);

  const areaCount = (a: string) => openByArea.find((r) => r.area === a)?._count ?? 0;
  const contentCount = (s: string) => content.find((r) => r.status === s)?._count ?? 0;
  const billsTotal = bills.reduce((s, b) => s + b.amountCents, 0);
  const counts: Record<string, string> = {
    "/tasks/work": `${areaCount("WORK")} open`,
    "/tasks/home": `${areaCount("HOME")} open`,
    "/tasks/personal": `${areaCount("PERSONAL")} open`,
    "/content": `${contentCount("IDEA")} ideas · ${contentCount("SCHEDULED")} scheduled`,
    "/money": `${money(money_.spent)} spent`,
    "/bills": bills.length ? `${bills.length} due soon` : "All clear",
    "/inventory": `${inventoryCount} things`,
    "/car": carDue.some((d) => d.status !== "later") ? `${carDue.filter((d) => d.status !== "later").length} coming up` : "All good",
  };
  const dateLine = new Date().toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" });

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-stone-500">{dateLine}</p>
        <h1 className="text-2xl font-bold tracking-tight">{greeting()}, {user.name} ☀️</h1>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href} className="card p-3 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xl">{s.emoji}</div>
            <div className="mt-1 text-sm font-semibold">{s.label}</div>
            <div className="text-xs text-stone-500">{counts[s.href]}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="🎯 Today's focus" action={<span className="text-xs text-stone-400">Overdue, due today and high priority</span>}>
            {focus.length === 0 ? (
              <p className="text-sm text-stone-500">Nothing urgent. Enjoy it, or pick something from a list.</p>
            ) : (
              <ul className="-mx-4 divide-y divide-stone-100">{focus.map((task) => <TaskRow key={task.id} task={task} showArea />)}</ul>
            )}
            <form action={addTask} className="mt-3 flex gap-2 border-t border-stone-100 pt-3">
              <input type="hidden" name="dueDate" value={t.toISOString().slice(0, 10)} />
              <input className="input" name="title" required placeholder="Quick add for today…" />
              <select className="input w-28 shrink-0 sm:w-32" name="area" defaultValue="PERSONAL">
                <option value="WORK">💼 Work</option>
                <option value="HOME">🏡 Home</option>
                <option value="PERSONAL">✨ Personal</option>
              </select>
              <button className="btn">Add</button>
            </form>
          </Card>

          <Card title={`💰 ${monthLabel(t)}`} href="/money">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-2xl font-semibold">{money(money_.spent)}</span>
              <span className="text-sm text-stone-500">spent this month</span>
            </div>
            {money_.budgeted > 0 && (
              <>
                <ProgressBar value={money_.budgetSpent} max={money_.budgeted} />
                <p className="mt-1 text-xs text-stone-500">{money(money_.budgetSpent)} of {money(money_.budgeted)} budgeted · {money(money_.budgeted - money_.budgetSpent)} left</p>
              </>
            )}
            <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {money_.categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 6).map((c) => (
                <li key={c.id} className="flex justify-between">
                  <span className="text-stone-600">{c.name}</span>
                  <span className={c.monthlyLimitCents && c.spent > c.monthlyLimitCents ? "text-rose-600" : ""}>{money(c.spent)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="🧾 Bills, next 2 weeks" href="/bills">
            {bills.length === 0 ? (
              <p className="text-sm text-stone-500">Nothing due.</p>
            ) : (
              <>
                <ul className="space-y-1.5 text-sm">
                  {bills.map((b) => (
                    <li key={b.id} className="flex justify-between">
                      <span>{b.name} <span className={`text-xs ${b.dueDate < t ? "font-medium text-rose-600" : "text-stone-500"}`}>· {b.dueDate < t ? "overdue" : shortDate(b.dueDate)}</span></span>
                      <span>{money(b.amountCents)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex justify-between border-t border-stone-100 pt-2 text-sm font-semibold"><span>Total</span><span>{money(billsTotal)}</span></div>
              </>
            )}
          </Card>

          <Card title="🎬 Content" href="/content">
            <div className="grid grid-cols-4 gap-1 text-center">
              {[["IDEA", "Ideas"], ["DRAFTING", "Drafting"], ["READY", "Ready"], ["SCHEDULED", "Sched."]].map(([s, l]) => (
                <div key={s} className="rounded-lg bg-violet-50 py-2">
                  <div className="text-lg font-semibold text-violet-700">{contentCount(s)}</div>
                  <div className="text-[11px] text-violet-700/70">{l}</div>
                </div>
              ))}
            </div>
            {nextPost && <p className="mt-3 text-sm">Next up: <b>{nextPost.title}</b> <span className="text-stone-500">· {shortDate(nextPost.publishDate)}</span></p>}
          </Card>

          <Card title="🚗 Car" href="/car">
            {carDue.length === 0 ? (
              <p className="text-sm text-stone-500">Log a service with a “next due” to get reminders here.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {carDue.slice(0, 4).map((d, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span><span className={`mr-2 inline-block h-2 w-2 rounded-full ${d.status === "overdue" ? "bg-rose-500" : d.status === "soon" ? "bg-amber-500" : "bg-emerald-500"}`} />{d.service}</span>
                    <span className="text-xs text-stone-500">{d.nextDueDate ? shortDate(d.nextDueDate) : `${d.milesLeft?.toLocaleString() ?? "?"} mi`}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
