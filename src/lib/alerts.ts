// Notifications are worked out live from your data, so they're never stale.
import { db } from "./db";
import { addDays, money, parseDate, shortDate, startOfMonth, today } from "./format";
import { isPenciled, numberedTitle } from "./content";
import { getCard } from "./infocard";
import { shopMyAlerts } from "./shopmy";
import { upcomingService } from "./car";
import { monthSummary } from "./money";
import { areaByTask } from "./registry";
import { nextBirthday } from "./people";
import { LISTS, listByKey } from "./lists";
import { CADENCES, dueCadenceForMonth } from "./week";

const LIST_ALERT: Record<string, { kind: Alert["kind"]; past: string; soon: string }> = {
  pantry: { kind: "Kitchen", past: "Expired", soon: "Use soon" },
  returns: { kind: "Return", past: "Deadline passed", soon: "Deadline coming" },
  packages: { kind: "Package", past: "Late package", soon: "Arriving" },
  renewals: { kind: "Renewal", past: "Expired", soon: "Renew soon" },
  lending: { kind: "Reminder", past: "Not back yet", soon: "Due back" },
};

export type Alert = {
  id: string;
  kind: "Task" | "Bill" | "Spending" | "Car" | "Birthday" | "Money in" | "Content" | "Pending" | "Kitchen" | "Review" | "Return" | "Package" | "Renewal" | "Gifting" | "Inbox" | "Reminder" | "Price drop" | "Lease" | "Insurance" | "Errand" | "ShopMy";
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
    db.transaction.findMany({ where: { userId, type: "EXPENSE", billId: null, pending: false, amountCents: { gte: 50000 }, date: { gte: addDays(t, -7) }, NOT: { category: { name: "Rent & housing" } } } }),
    db.receivable.findMany({ where: { userId, receivedDate: null, expectedDate: { lt: t } } }),
    db.contentItem.findMany({ where: { userId, status: { not: "POSTED" }, publishDate: { gte: t, lte: addDays(t, 1) } }, orderBy: { number: "asc" } }),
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
    if (task.repeat === "DAILY" && !overdue) continue; // today's daily routines live on My Day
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
  for (const c of content) out.push({ id: `content-${c.id}`, kind: "Content", level: "info", title: `${isPenciled(c.status) ? "Penciled in for" : "Posting"} ${shortDate(c.publishDate).toLowerCase()}: ${numberedTitle(c)}`, detail: c.platform ?? "Consumer Core", href: "/content", date: c.publishDate });
  for (const d of car.filter((x) => x.status !== "later")) out.push({ id: `car-${d.vehicleId}-${d.service}`, kind: "Car", level: d.status === "overdue" ? "urgent" : "soon", title: `${d.status === "overdue" ? "Overdue" : "Coming up"}: ${d.service}`, detail: d.vehicleName, href: "/car", date: d.nextDueDate });
  for (const c of contacts) {
    const next = nextBirthday(c.birthday!);
    if (next <= week) out.push({ id: `bday-${c.id}`, kind: "Birthday", level: next.getTime() === t.getTime() ? "soon" : "info", title: `${c.name}'s birthday ${shortDate(next).toLowerCase() === "today" ? "is today" : shortDate(next)}`, detail: c.giftIdeas ? `Gift ideas: ${c.giftIdeas}` : "Add gift ideas on their card", href: "/people", date: next });
  }
  const monthStart = startOfMonth(t);
  const monthCadence = dueCadenceForMonth(t);
  const dated = LISTS.filter((l) => l.warnDays);
  const [listItems, weekly, monthly, inbox] = await Promise.all([
    db.listItem.findMany({ where: { userId, list: { in: dated.map((l) => l.key) }, done: false, date: { not: null, lte: addDays(t, Math.max(...dated.map((l) => l.warnDays!))) } }, orderBy: { date: "asc" } }),
    t.getUTCDay() === 0 ? db.weeklyReview.findUnique({ where: { userId_cadence_weekStart: { userId, cadence: "WEEK", weekStart: t } } }) : Promise.resolve(true),
    t.getUTCDate() <= 5 ? db.weeklyReview.findUnique({ where: { userId_cadence_weekStart: { userId, cadence: monthCadence, weekStart: monthStart } } }) : Promise.resolve(true),
    db.inboxItem.count({ where: { userId } }),
  ]);
  for (const p of listItems) {
    const cfg = listByKey(p.list)!;
    if (p.date! > addDays(t, cfg.warnDays!)) continue;
    const past = p.date! < t;
    const k = LIST_ALERT[p.list] ?? { kind: "Reminder" as const, past: "Past due", soon: "Coming up" };
    out.push({ id: `list-${p.id}`, kind: k.kind, level: past ? (p.list === "pantry" ? "soon" : "urgent") : p.date! <= addDays(t, 3) ? "soon" : "info", title: `${past ? k.past : k.soon}: ${p.title}`, detail: `${p.category ? `${p.category} · ` : ""}${cfg.dateLabel} ${shortDate(p.date)}`, href: `/lists/${p.list}`, date: p.date });
  }
  if (!weekly) out.push({ id: "review", kind: "Review", level: "info", title: "It's Sunday: time for your weekly review & reset", detail: "Look back at last week, clear the inbox and set up the week ahead", href: "/review" });
  if (!monthly) out.push({ id: "review-m", kind: "Review", level: "info", title: `New month: time for your ${CADENCES[monthCadence].label.toLowerCase()} review & reset`, detail: "Money check-in, subscriptions, inbox and a fresh plan", href: `/review?c=${monthCadence}` });
  if (inbox >= 10) out.push({ id: "inbox", kind: "Inbox", level: "info", title: `${inbox} things waiting in your Quick Add Inbox`, detail: "Sort them into to-dos, notes or lists", href: "/inbox" });
  const [drops, lease, policies, gifts, errands] = await Promise.all([
    db.listItem.findMany({ where: { userId, list: "wishlist", done: false, priceCents: { not: null }, targetCents: { not: null } } }),
    getCard(userId, "lease"),
    db.insurancePolicy.findMany({ where: { userId, active: true, endDate: { gte: t, lte: addDays(t, 30) } } }),
    db.brandGift.findMany({ where: { userId, OR: [{ unboxing: { not: "POSTED" } }, { usingVideo: { not: "POSTED" } }], AND: [{ OR: [{ postBy: { lte: addDays(t, 3) } }, { stage: "SHIPPED", shippedDate: { lte: addDays(t, -10) } }] }] } }),
    db.errand.findMany({ where: { userId, done: false, returnId: null, dueDate: { lte: addDays(t, 1) } }, orderBy: { dueDate: "asc" } }),
  ]);
  for (const e of errands) {
    const past = e.dueDate! < t;
    out.push({ id: `errand-${e.id}`, kind: "Errand", level: past ? "urgent" : "soon", title: `${past ? "Errand overdue" : e.dueDate!.getTime() === t.getTime() ? "Errand today" : "Errand tomorrow"}: ${e.title}`, detail: `${e.place ?? "Errand"}${past ? ` · was due ${shortDate(e.dueDate)}` : ""}`, href: e.saleId ? "/errands?f=sale" : "/errands", date: e.dueDate });
  }
  for (const d of drops.filter((x) => x.priceCents! <= x.targetCents!)) out.push({ id: `drop-${d.id}`, kind: "Price drop", level: "soon", title: `Price drop: ${d.title}`, detail: `${money(d.priceCents)} (you wanted ${money(d.targetCents)})`, href: "/lists/wishlist" });
  const leaseEnd = parseDate(lease.endDate ?? null);
  if (leaseEnd && leaseEnd >= t && leaseEnd <= addDays(t, 60)) out.push({ id: "lease-end", kind: "Lease", level: leaseEnd <= addDays(t, 30) ? "soon" : "info", title: `Lease ends ${shortDate(leaseEnd)}`, detail: "Renew or plan the move. Your apartment search list is ready.", href: "/lease", date: leaseEnd });
  for (const p of policies) out.push({ id: `ins-${p.id}`, kind: "Insurance", level: "info", title: `${p.carrier} renews ${shortDate(p.endDate)}`, detail: "Check the price and coverage before it renews", href: `/insurance/${p.id}`, date: p.endDate });
  for (const g of gifts) {
    if (g.postBy && g.postBy <= addDays(t, 3)) {
      const past = g.postBy < t;
      out.push({ id: `gift-${g.id}`, kind: "Gifting", level: past ? "urgent" : "soon", title: `${past ? "Post overdue" : "Post due"}: ${g.brand}`, detail: `${g.unboxing !== "POSTED" ? "Unboxing" : "Using/wearing"} video · post by ${shortDate(g.postBy)}`, href: "/brand-gifts?v=videos", date: g.postBy });
    } else if (g.stage === "SHIPPED") {
      out.push({ id: `gift-ship-${g.id}`, kind: "Gifting", level: "info", title: `${g.brand} package still not delivered`, detail: `Shipped ${shortDate(g.shippedDate)}. Check the tracking or mark it delivered.`, href: "/brand-gifts?v=shipping", date: g.shippedDate });
    }
  }
  out.push(...(await shopMyAlerts(userId)));
  const rank = { urgent: 0, soon: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
}
