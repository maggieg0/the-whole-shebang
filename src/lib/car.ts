import { db } from "./db";
import { addDays, today } from "./format";

export type DueItem = {
  vehicleId: string;
  vehicleName: string;
  service: string;
  nextDueDate: Date | null;
  nextDueMileage: number | null;
  milesLeft: number | null;
  status: "overdue" | "soon" | "later";
};

/** For each car and each kind of service, looks at the most recent record and works out what's next. */
export async function upcomingService(userId: string): Promise<DueItem[]> {
  const vehicles = await db.vehicle.findMany({
    where: { userId },
    include: { records: { orderBy: { date: "desc" } } },
  });
  const t = today();
  const soonDate = addDays(t, 30);
  const out: DueItem[] = [];
  for (const v of vehicles) {
    const seen = new Set<string>();
    for (const r of v.records) {
      const key = r.service.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (!r.nextDueDate && r.nextDueMileage == null) continue;
      const milesLeft = r.nextDueMileage != null && v.mileage != null ? r.nextDueMileage - v.mileage : null;
      const overdue = (r.nextDueDate && r.nextDueDate < t) || (milesLeft != null && milesLeft <= 0);
      const soon = (r.nextDueDate && r.nextDueDate <= soonDate) || (milesLeft != null && milesLeft <= 500);
      out.push({
        vehicleId: v.id,
        vehicleName: v.name,
        service: r.service,
        nextDueDate: r.nextDueDate,
        nextDueMileage: r.nextDueMileage,
        milesLeft,
        status: overdue ? "overdue" : soon ? "soon" : "later",
      });
    }
  }
  const rank = { overdue: 0, soon: 1, later: 2 };
  return out.sort((a, b) => rank[a.status] - rank[b.status] || (a.nextDueDate?.getTime() ?? Infinity) - (b.nextDueDate?.getTime() ?? Infinity));
}
