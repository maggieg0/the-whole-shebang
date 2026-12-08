import { db } from "./db";
import { money } from "./format";
import { areaByTask } from "./registry";

export type CalEvent = { date: Date; title: string; kind: "Task" | "Bill" | "Content" | "Birthday" | "Car" | "Money in"; href: string; done?: boolean };

const key = (d: Date) => d.toISOString().slice(0, 10);

/** Everything with a date between from (inclusive) and to (exclusive). */
export async function eventsBetween(userId: string, from: Date, to: Date): Promise<Map<string, CalEvent[]>> {
  const range = { gte: from, lt: to };
  const [tasks, bills, content, contacts, records, receivables] = await Promise.all([
    db.task.findMany({ where: { userId, dueDate: range }, orderBy: { priority: "asc" } }),
    db.bill.findMany({ where: { userId, active: true, dueDate: range } }),
    db.contentItem.findMany({ where: { userId, publishDate: range } }),
    db.contact.findMany({ where: { userId, birthday: { not: null } } }),
    db.maintenanceRecord.findMany({ where: { vehicle: { userId }, nextDueDate: range }, include: { vehicle: true } }),
    db.receivable.findMany({ where: { userId, receivedDate: null, expectedDate: range } }),
  ]);
  const out = new Map<string, CalEvent[]>();
  const add = (e: CalEvent) => out.set(key(e.date), [...(out.get(key(e.date)) ?? []), e]);
  for (const t of tasks) add({ date: t.dueDate!, title: t.title, kind: "Task", href: `/tasks/${areaByTask(t.area).slug}`, done: t.done });
  for (const b of bills) add({ date: b.dueDate, title: `${b.name} ${money(b.amountCents)}`, kind: "Bill", href: "/bills" });
  for (const c of content) add({ date: c.publishDate!, title: c.title, kind: "Content", href: "/content", done: c.status === "POSTED" });
  for (const r of records) add({ date: r.nextDueDate!, title: `${r.service} · ${r.vehicle.name}`, kind: "Car", href: "/car" });
  for (const r of receivables) add({ date: r.expectedDate!, title: `${r.source} ${money(r.amountCents)}`, kind: "Money in", href: "/receivables" });
  for (let y = from.getUTCFullYear(); y <= to.getUTCFullYear(); y++) {
    for (const c of contacts) {
      const d = new Date(Date.UTC(y, c.birthday!.getUTCMonth(), c.birthday!.getUTCDate()));
      if (d >= from && d < to) add({ date: d, title: `${c.name}'s birthday`, kind: "Birthday", href: "/people" });
    }
  }
  return out;
}

export const KIND_STYLE: Record<CalEvent["kind"], string> = {
  Task: "bg-mist text-olive",
  Bill: "bg-champagne text-mocha",
  Content: "bg-blush text-burgundy",
  Birthday: "bg-dusty/40 text-burgundy",
  Car: "bg-oat/60 text-espresso",
  "Money in": "bg-sage/40 text-olive",
};

export { key as dayKey };
