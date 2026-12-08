import "server-only";
// Works out which city Maggie is in on a given day, from her calendars, for the weather.
// Default is home (HOME_CITY, or Birmingham, AL). A trip shows up as an all-day or multi-day
// event with a location (hotel, flight, conference) or a title like "Trip to Nashville".
import { db } from "../db";
import { localDay } from "./classify";
import { zonedStart } from "./brief";

export const HOME_CITY = process.env.HOME_CITY || "Birmingham, AL";
const LOCAL = /\b(birmingham|hoover|vestavia|homewood|mountain brook|trussville|pelham|irondale|helena|alabaster)\b/i;
const VIRTUAL = /(zoom|teams|meet\.google|webex|https?:|microsoft teams|phone|call|conference room|room \w+|suite \d+|floor|office)/i;
const TRAVEL_WORDS = /\b(trip|travel|vacation|holiday|flight|fly(ing)?|hotel|airbnb|conference|summit|retreat|getaway|visit(ing)?|cruise|stay|check[- ]in|wedding)\b/i;

/** "Hilton, 123 Main St, Nashville, TN 37201, USA" -> "Nashville, TN". */
export function cityFromLocation(loc: string | null | undefined): string | null {
  if (!loc || VIRTUAL.test(loc)) return null;
  const us = [...loc.matchAll(/([A-Z][A-Za-z.' -]{1,30}),\s*([A-Z]{2})\b(?:\s+\d{5})?/g)].pop();
  if (us) return `${us[1].trim().replace(/^\d+\s+/, "")}, ${us[2]}`;
  const parts = loc.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) return parts.slice(-3, -1).filter((p) => !/\d/.test(p)).join(", ") || null;
  if (parts.length === 2 && !/\d/.test(loc)) return loc.trim();
  if (parts.length === 1 && loc.length <= 30 && !/\d/.test(loc)) return loc.trim();
  return null;
}

export function cityFromTitle(title: string): string | null {
  const m = title.match(/\b(?:to|in|at)\s+([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,2}(?:,\s*[A-Z]{2})?)/) || title.match(/^([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+)?)\s+(?:trip|vacation|getaway)\b/i);
  return m ? m[1].trim() : null;
}

export async function travelCityFor(userId: string, day: Date = localDay(new Date())): Promise<{ city: string; reason: string; away: boolean }> {
  const from = zonedStart(day);
  const to = zonedStart(new Date(day.getTime() + 86_400_000));
  const events = await db.externalEvent.findMany({
    where: { account: { userId }, OR: [{ allDay: false, start: { lt: to }, end: { gt: from } }, { allDay: true, start: { lte: day }, end: { gt: day } }] },
  });
  let best: { city: string; reason: string; span: number } | null = null;
  for (const e of events) {
    const span = e.end.getTime() - e.start.getTime();
    const long = e.allDay || span >= 6 * 3_600_000;
    const travelly = TRAVEL_WORDS.test(e.title);
    if (!long && !travelly) continue;
    const city = cityFromLocation(e.location) ?? (travelly ? cityFromTitle(e.title) : null);
    if (!city || LOCAL.test(city)) continue;
    if (!best || span > best.span) best = { city, reason: e.title, span };
  }
  return best ? { city: best.city, reason: best.reason, away: true } : { city: HOME_CITY, reason: "Home", away: false };
}
