import "server-only";
// What the daily brief shows, read from the synced copy in the database.
import type { ExternalEvent } from "@prisma/client";
import { db } from "../db";
import { localDay } from "./classify";

const TZ = () => process.env.APP_TIMEZONE || "America/Chicago";

/** The real moment a local calendar day starts (e.g. 6:00 UTC for midnight in Chicago). */
export function zonedStart(day: Date) {
  const guess = new Date(day.getTime());
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ(), hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asLocal = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return new Date(day.getTime() - (asLocal - guess.getTime()));
}

/** Events (from connected calendars) that touch a local day, all-day ones first. */
export async function eventsOnDay(userId: string, day: Date): Promise<(ExternalEvent & { accountEmail: string })[]> {
  const from = zonedStart(day);
  const to = zonedStart(new Date(day.getTime() + 86_400_000));
  const rows = await db.externalEvent.findMany({
    where: { account: { userId }, OR: [{ allDay: false, start: { lt: to }, end: { gt: from } }, { allDay: true, start: { lte: day }, end: { gt: day } }] },
    include: { account: { select: { email: true } } },
    orderBy: [{ allDay: "desc" }, { start: "asc" }],
  });
  // The same meeting often sits on two calendars (work invite + personal copy).
  const seen = new Set<string>();
  return rows.filter((e) => {
    const k = `${e.title.toLowerCase()}|${e.allDay ? "d" : e.start.getTime()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).map(({ account, ...e }) => ({ ...e, accountEmail: account.email }));
}

export async function getBrief(userId: string, today = localDay(new Date())) {
  const day = 86_400_000;
  const [accounts, events, deadlines, urgent] = await Promise.all([
    db.mailAccount.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { id: true, provider: true, email: true, status: true, lastError: true, lastSyncAt: true } }),
    eventsOnDay(userId, today),
    db.mailMessage.findMany({
      where: { account: { userId }, done: false, dueDate: { gte: new Date(today.getTime() - 7 * day), lte: new Date(today.getTime() + 14 * day) } },
      orderBy: [{ dueDate: "asc" }, { receivedAt: "desc" }], take: 12, include: { account: { select: { email: true, provider: true } } },
    }),
    db.mailMessage.findMany({
      where: { account: { userId }, done: false, urgent: true, receivedAt: { gte: new Date(Date.now() - 5 * day) } },
      orderBy: { receivedAt: "desc" }, take: 12, include: { account: { select: { email: true, provider: true } } },
    }),
  ]);
  const dueIds = new Set(deadlines.map((d) => d.id));
  return { accounts, events, deadlines, urgent: urgent.filter((u) => !dueIds.has(u.id) || u.urgentWhy !== "Due very soon"), today };
}

export type Brief = Awaited<ReturnType<typeof getBrief>>;
