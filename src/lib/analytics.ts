// Creator analytics: which numbers we keep, and how they come in.
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { getCard, putCard } from "./infocard";

export const PLATFORMS = ["instagram", "tiktok", "youtube", "pinterest", "facebook"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABEL: Record<Platform, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", pinterest: "Pinterest", facebook: "Facebook" };

/** Daily activity. Stored in MetricLog as social-<platform>-<stat>; followers keep their own followers-<platform> tracker. */
export const STATS = ["views", "engagement", "profile", "clicks", "revenue"] as const;
export type Stat = (typeof STATS)[number];
export const statKey = (p: Platform, s: Stat) => `social-${p}-${s}`;

// Metricool's field ids. Several fields can add up to one of our numbers (likes + comments + shares = engagement).
const FIELDS: Record<string, string> = {
  IGEV01: "followers-instagram", IGEV05: statKey("instagram", "views"), IGEV38: statKey("instagram", "engagement"),
  FBEV17: "followers-facebook", FBEV49: statKey("facebook", "views"), FBEV34: statKey("facebook", "engagement"), FBEV03: statKey("facebook", "profile"),
  TKEV07: "followers-tiktok", TKEV12: statKey("tiktok", "views"), TKEV09: statKey("tiktok", "profile"),
  TKEV13: statKey("tiktok", "engagement"), TKEV14: statKey("tiktok", "engagement"), TKEV15: statKey("tiktok", "engagement"),
  PIEV09: "followers-pinterest", PIEV01: statKey("pinterest", "views"), PIEV04: statKey("pinterest", "engagement"), PIEV06: statKey("pinterest", "clicks"),
  YTEV01: "followers-youtube", YTEV02: statKey("youtube", "views"), YTEV03: statKey("youtube", "revenue"),
  YTEV14: statKey("youtube", "engagement"), YTEV16: statKey("youtube", "engagement"), YTEV18: statKey("youtube", "engagement"),
};

export type MetricoolReport = { headers?: { columns?: unknown; rowCount?: unknown }[]; rows?: unknown };
export type Point = { metric: string; date: Date; value: number };

/** Turns a Metricool report into one number per metric per day. Blank cells are skipped: blank means "not reported", not zero. */
export function readMetricool(report: MetricoolReport, latest: Date): Point[] {
  if (!Array.isArray(report?.headers) || !Array.isArray(report?.rows)) throw new Error("Expected a report with headers and rows");
  const out = new Map<string, Point>();
  let at = 0;
  for (const h of report.headers) {
    const cols = Array.isArray(h.columns) ? h.columns.map(String) : [];
    const count = Number(h.rowCount) || 0;
    const rows = report.rows.slice(at, at + count);
    at += count;
    const dateCol = cols.indexOf("evdate"), tiktokViews = cols.indexOf("TKEV12");
    if (dateCol < 0) continue;
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const m = String(row[dateCol]).match(/^(\d{4})(\d{2})(\d{2})$/);
      if (!m) continue;
      const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      if (isNaN(date.getTime()) || date > latest) continue;
      cols.forEach((c, i) => {
        const metric = FIELDS[c];
        if (!metric || row[i] == null || row[i] === "") return;
        const value = Number(row[i]);
        if (!Number.isFinite(value) || value < 0) return;
        // Until TikTok sends Metricool daily numbers, TKEV13 is all likes ever, not that day's. Those rows have no views.
        if (c === "TKEV13" && (tiktokViews < 0 || row[tiktokViews] == null)) return;
        // A follower count of 0 is what Metricool shows before an account is really linked.
        if (value === 0 && metric.startsWith("followers-")) return;
        const id = `${metric}|${date.getTime()}`;
        const had = out.get(id);
        if (had) had.value += value; else out.set(id, { metric, date, value });
      });
    }
  }
  return [...out.values()];
}

/** Saves points, replacing what was there for the same metric and day. */
export async function savePoints(userId: string, points: Point[]) {
  if (points.length === 0) return 0;
  await db.$transaction([
    db.metricLog.deleteMany({ where: { userId, OR: points.map((p) => ({ metric: p.metric, date: p.date })) } }),
    db.metricLog.createMany({ data: points.map((p) => ({ userId, metric: p.metric, date: p.date, value: p.value, note: "Metricool" })) }),
  ]);
  return points.length;
}

// The private link the daily update uses. Only a fingerprint of it is kept, and it can add analytics numbers and nothing else.
const CARD = "analytics-link";
const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createUpdateLink(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await putCard(userId, CARD, { hash: fingerprint(token) });
  return token;
}
export const getUpdateLink = (userId: string) => getCard(userId, CARD);
export const removeUpdateLink = (userId: string) => db.infoCard.deleteMany({ where: { userId, key: CARD } });

export async function updateLinkOwner(token: string) {
  if (token.length < 40) return null;
  const card = await db.infoCard.findFirst({ where: { key: CARD, data: { path: ["hash"], equals: fingerprint(token) } } });
  return card?.userId ?? null;
}
export async function markUpdated(userId: string) {
  await putCard(userId, CARD, { ...(await getCard(userId, CARD)), lastAt: new Date().toISOString() });
}
