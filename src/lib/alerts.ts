// Notifications are worked out live from your data, so they're never stale.
import { db } from "./db";
import { addDays, money, shortDate, startOfMonth, today } from "./format";
import { upcomingService } from "./car";
import { monthSummary } from "./money";
import { areaByTask } from "./registry";
import { nextBirthday } from "./people";

export type Alert = {
  id: string;
  kind: "Task" | "Bill" | "Spending" | "Car" | "Birthday" | "Money in" | "Content" | "Pending";
  level: "urgent" | "soon" | "info";
  title: string;
  detail: string;
  href: string;
  date?: Date | null;
};

export async function getAlerts(userId: string): Promise<Alert[]> {
  const t = today();
  const week = addDays(t, 7);
  const [tasks, bills, pending, bigSpends, receivables, content, contacts, car, month] = await Promise.all([
    db.task.findMany({ where: { userId, done: false, dueDate: { lte: t } }, orderBy: { dueDate: "asc" } }),
    db.bill.findMany({ where: { userId, active: true, dueDate: { lte: week } }, orderBy: { dueDate: "asc" } }),
    db.transaction.findMany({ where: { userId, pending: true, date: { lte: addDays(t, -5) } } }),
    db.transaction.findMany({ where: { userId, type: "EXPENSE", billId: null, pending: false, amountCents: { gte: 50000 }, date: { gte: addDays(t, -7) } } }),
    db.receivable.findMany({ where: { userId, receivedDate: null, expectedDate: { lt: t } } }),
    db.contentItem.findMany({ where: { userId, status: { not: "POSTED" }, publishDate: { gte: t, lte: addDays(t, 1) } } }),
    db.contact.findMany({ where: { userId, birthday: { not: null } } }),
    upcomingService(userId),
    monthSummary(userId, startOfMonth(t)),
  ]);

  const out: Alert[] = [];
  for (const b of bills) {
    const overdue = b.dueDate < t;
    out.push({
      id: `bill-${b.id}`, kind: "Bill", level: overdue ? "urgent" : b.autopay ? "info" : "soon",
      title: overdue ? `Past due: ${b.name}` : b.autopay ? `${b.name} drafts ${shortDate(b.dueDate)}` : `Pay ${b.name} by ${shortDate(b.dueDate)}`,
      detail: `${money(b.amountCents)}${b.autopay ? " · autopay" : " · you pay this one manually"}`, href: "/bills", date: b.dueDate,
    });
  }
  for (const task of tasks) {
    const overdue = task.dueDate! < t;
    out.push({
      id: `task-${task.id}`, kind: "Task", level: overdue ? "urgent" : "soon",
      title: overdue ? `Overdue: ${task.title}` : `Due today: ${task.title}`,
      detail: `${areaByTask(task.area).title}${overdue ? ` · was due ${shortDate(task.dueDate)}` : ""}`,
      href: `/tasks/${areaByTask(task.area).slug}`, date: task.dueDate,
    });
  }
  for (const c of month.categories) {
    if (c.monthlyLimitCents > 0 && c.spent > c.monthlyLimitCents) {
      out.push({ id: `cat-${c.id}`, kind: "Spending", level: "urgent", title: `Over budget: ${c.name}`, detail: `${money(c.spent)} of ${money(c.monthlyLimitCents)} this month`, href: "/money" });
    } else if (c.monthlyLimitCents > 0 && c.spent > c.monthlyLimitCents * 0.9) {
      out.push({ id: `cat-${c.id}`, kind: "Spending", level: "soon", title: `Almost at budget: ${c.name}`, detail: `${money(c.spent)} of ${money(c.monthlyLimitCents)} this month`, href: "/money" });
    }
  }
  for (const s of bigSpends) out.push({ id: `big-${s.id}`, kind: "Spending", level: "info", title: `Big purchase: ${s.description}`, detail: `${money(s.amountCents)} on ${shortDate(s.date)}. Just checking it looks right.`, href: "/money", date: s.date });
  for (const p of pending) out.push({ id: `pend-${p.id}`, kind: "Pending", level: "soon", title: `Still pending: ${p.description}`, detail: `${money(p.amountCents)} since ${shortDate(p.date)}. Has it cleared?`, href: "/bills", date: p.date });
  for (const r of receivables) out.push({ id: `ar-${r.id}`, kind: "Money in", level: "soon", title: `Not paid yet: ${r.source}`, detail: `${money(r.amountCents)} was expected ${shortDate(r.expectedDate)}`, href: "/receivables", date: r.expectedDate });
  for (const c of content) out.push({ id: `content-${c.id}`, kind: "Content", level: "info", title: `Posting ${shortDate(c.publishDate).toLowerCase()}: ${c.title}`, detail: c.platform ?? "Consumer Core", href: "/content", date: c.publishDate });
  for (const d of car.filter((x) => x.status !== "later")) out.push({ id: `car-${d.vehicleId}-${d.service}`, kind: "Car", level: d.status === "overdue" ? "urgent" : "soon", title: `${d.status === "overdue" ? "Overdue" : "Coming up"}: ${d.service}`, detail: d.vehicleName, href: "/car", date: d.nextDueDate });
  for (const c of contacts) {
    const next = nextBirthday(c.birthday!);
    if (next <= week) out.push({ id: `bday-${c.id}`, kind: "Birthday", level: next.getTime() === t.getTime() ? "soon" : "info", title: `${c.name}'s birthday ${shortDate(next).toLowerCase() === "today" ? "is today" : shortDate(next)}`, detail: c.giftIdeas ? `Gift ideas: ${c.giftIdeas}` : "Add gift ideas on their card", href: "/people", date: next });
  }
  const rank = { urgent: 0, soon: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
}
