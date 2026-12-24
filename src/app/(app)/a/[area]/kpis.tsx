import { db } from "@/lib/db";
import { addDays, money, startOfMonth, today } from "@/lib/format";
import { monthSummary } from "@/lib/money";
import { giftsToFilm } from "@/lib/gift-content";
import { upcomingService } from "@/lib/car";
import { Kpi } from "@/components/ui";

/** Two headline numbers that matter for each area. */
export async function AreaKpis({ slug, userId }: { slug: string; userId: string }) {
  const t = today();
  switch (slug) {
    case "consumer": {
      const [inPipeline, giftVideos, scheduled, clients, owed] = await Promise.all([
        db.contentItem.count({ where: { userId, status: { in: ["IDEA", "VIDEOED", "READY"] }, NOT: { status: "IDEA", giftId: { not: null } } } }),
        db.brandGift.count({ where: giftsToFilm(userId) }),
        db.contentItem.count({ where: { userId, status: "SCHEDULED" } }),
        db.client.count({ where: { userId, status: "ACTIVE" } }),
        db.receivable.aggregate({ where: { userId, receivedDate: null }, _sum: { amountCents: true } }),
      ]);
      return (<><Kpi label="In the pipeline" value={String(inPipeline + giftVideos)} sub={`${giftVideos ? `${giftVideos} gifted to film · ` : ""}${scheduled} scheduled`} /><Kpi label="Owed to you" value={money(owed._sum.amountCents)} sub={`${clients} active clients`} /></>);
    }
    case "finance": {
      const [m, due] = await Promise.all([
        monthSummary(userId, startOfMonth(t)),
        db.bill.aggregate({ where: { userId, active: true, dueDate: { lte: addDays(t, 14) } }, _sum: { amountCents: true }, _count: true }),
      ]);
      return (<><Kpi label="Spent this month" value={money(m.spent)} sub={m.budgeted ? `${money(m.budgeted - m.budgetSpent)} left in budget` : undefined} /><Kpi label="Bills next 2 weeks" value={money(due._sum.amountCents)} sub={`${due._count} bills`} /></>);
    }
    case "home": {
      const [items, car] = await Promise.all([db.inventoryItem.count({ where: { userId } }), upcomingService(userId)]);
      const soon = car.filter((c) => c.status !== "later").length;
      return (<><Kpi label="Things inventoried" value={String(items)} /><Kpi label="Car service" value={soon ? `${soon} due` : "All good"} tone={soon ? "warn" : "good"} /></>);
    }
    case "health": {
      const [steps, water] = await Promise.all([
        db.metricLog.findFirst({ where: { userId, metric: "steps", date: t } }),
        db.metricLog.findFirst({ where: { userId, metric: "water", date: t } }),
      ]);
      return (<><Kpi label="Steps today" value={steps ? Math.round(steps.value).toLocaleString() : "—"} /><Kpi label="Water today" value={water ? `${water.value} oz` : "—"} /></>);
    }
    case "personal": {
      const [lists, done] = await Promise.all([
        db.listItem.count({ where: { userId, done: false, list: { in: ["books", "movies", "shows"] } } }),
        db.listItem.count({ where: { userId, list: "places", done: false } }),
      ]);
      return (<><Kpi label="To read & watch" value={String(lists)} /><Kpi label="Places to go" value={String(done)} /></>);
    }
    default: {
      const week = await db.task.count({ where: { userId, area: "WORK", done: false, dueDate: { gte: t, lte: addDays(t, 7) } } });
      const doneWeek = await db.task.count({ where: { userId, area: "WORK", done: true, doneAt: { gte: addDays(new Date(), -7) } } });
      return (<><Kpi label="Due this week" value={String(week)} /><Kpi label="Done last 7 days" value={String(doneWeek)} tone="good" /></>);
    }
  }
}
