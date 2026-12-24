// Spotlights, discount codes and gifts, kept current from ShopMy's emails (read in connect/shopmy.ts).
import type { Prisma, ShopMyCode, ShopMySpotlight } from "@prisma/client";
import { db } from "./db";
import type { Alert } from "./alerts";
import type { CodeInWeek, Notice, SpotlightInWeek } from "./connect/shopmy-parse";
import { addDays, parseDate, shortDate, today, TZ } from "./format";
import { getCard, putCard } from "./infocard";

type Tx = Prisma.TransactionClient;

export const SHOPMY_LINKS = { codes: "https://shopmy.us/partners/codes", spotlights: "https://shopmy.us/partners/spotlights", gifting: "https://shopmy.us/partners/gifting" };
const WATCH_CARD = "shopmy-watch";
const ALERT_DAYS = 14;

/** The calendar day of a moment in the app's time zone, stored the way dates are (midnight UTC). */
export const localDay = (d: Date) => new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)}T00:00:00.000Z`);

/** When the app first started watching. Older emails are history, not news. */
export async function watchingSince(userId: string): Promise<Date> {
  const { since } = await getCard(userId, WATCH_CARD);
  if (since) return new Date(since);
  const now = new Date();
  await putCard(userId, WATCH_CARD, { since: now.toISOString() });
  return now;
}

// Weekly emails name a code's website and the others name its brand: "campgear.com" and "Camp Gear" are the same place.
const brandKey = (s: string) => {
  const site = s.toLowerCase().trim().replace(/^https?:\/\//, "");
  // The part before ".com" (or ".co.uk"), whatever comes in front of it: "us.campgear.com" is still "campgear".
  const name = /^(?:[a-z0-9-]+\.)*?([a-z0-9-]+)\.(?:(?:com?|org|net)\.[a-z]{2}|[a-z]{2,})$/.exec(site)?.[1] ?? site;
  return name.replace(/[^a-z0-9]/g, "");
};
export function sameBrand(a: string, b: string) {
  const [x, y] = [brandKey(a), brandKey(b)].sort((p, q) => p.length - q.length);
  return x === y || (x.length >= 4 && y.startsWith(x));
}

const ideaTitle = (c: Pick<ShopMyCode, "brand" | "code" | "offer">) => `Share my ${c.brand} code: ${c.code}${c.offer ? ` (${c.offer})` : ""}`;
const ideaNotes = (c: Pick<ShopMyCode, "code" | "offer" | "previousOffer" | "site">, changed: boolean) =>
  `${changed ? `This code changed from ${c.previousOffer} to ${c.offer}.` : "A discount code to share with your audience."}${c.offer ? "" : " Check the discount in ShopMy before you post."}${c.site ? ` Use it at ${c.site}.` : ""}`;

/** Puts a code in the pipeline's Ideas. An idea for it that's still untouched gets the new details instead of a twin. */
export async function addCodeIdea(tx: Tx, c: ShopMyCode, before?: ShopMyCode) {
  const changed = c.change === "CHANGED" && !!c.previousOffer;
  const data = { title: ideaTitle(c), notes: ideaNotes(c, changed) };
  const old = c.contentId ? await tx.contentItem.findFirst({ where: { id: c.contentId, userId: c.userId, status: "IDEA" } }) : null;
  if (old && (!before || old.title === ideaTitle(before))) {
    if (before) await tx.contentItem.update({ where: { id: old.id }, data });
    return;
  }
  const item = await tx.contentItem.create({ data: { ...data, userId: c.userId } });
  await tx.shopMyCode.update({ where: { id: c.id }, data: { contentId: item.id } });
}

export const isExpired = (c: Pick<ShopMyCode, "endsAt">) => !!c.endsAt && c.endsAt < today();

/** Records a code as given or still running. Returns its row. Leave the offer out when it isn't certain: a known one is kept. */
export async function saveCode(tx: Tx, userId: string, c: { code: string; brand: string; site?: string | null; offer: string | null; endsAt?: Date | null; at: Date; weekStart?: Date }, quiet: boolean): Promise<ShopMyCode> {
  const same = await tx.shopMyCode.findMany({ where: { userId, code: { equals: c.code, mode: "insensitive" } }, orderBy: { createdAt: "asc" } });
  const before = same.find((x) => sameBrand(x.brand, c.brand) || (x.site && sameBrand(x.site, c.brand)) || (x.site && c.site && sameBrand(x.site, c.site)));
  if (!before) {
    const row = await tx.shopMyCode.create({ data: { userId, code: c.code, brand: c.brand, site: c.site ?? null, offer: c.offer, endsAt: c.endsAt, changedAt: c.at, change: quiet ? null : "NEW" } });
    if (!quiet) await addCodeIdea(tx, row);
    return row;
  }
  // The week's email can still list a code that ended partway through that week.
  if (!before.active && c.weekStart && c.weekStart <= before.changedAt) return before;
  const back = !before.active || (!c.weekStart && isExpired(before));
  const changed = !back && !!c.offer && !!before.offer && c.offer.toLowerCase() !== before.offer.toLowerCase();
  const row = await tx.shopMyCode.update({
    where: { id: before.id },
    data: {
      ...(c.endsAt || (back && !c.weekStart) ? { endsAt: c.endsAt ?? null } : {}),
      active: true, offer: c.offer ?? before.offer, site: before.site ?? c.site,
      ...(before.brand === before.site && c.brand !== c.site ? { brand: c.brand } : {}), // swap the website for the brand's name once it's known
      ...(changed ? { previousOffer: quiet ? null : before.offer } : {}),
      ...(back || changed ? { changedAt: c.at, change: quiet ? null : back ? "NEW" : "CHANGED" } : {}),
    },
  });
  if (!quiet && (back || changed)) await addCodeIdea(tx, row, before);
  return row;
}

/** Marks a code ended, and takes its idea out of the pipeline if nothing has been done with it. */
export async function endCode(tx: Tx, c: ShopMyCode, at: Date, change: "REMOVED" | null) {
  if (!c.active) return;
  await tx.shopMyCode.update({ where: { id: c.id }, data: { active: false, changedAt: at, change } });
  if (c.contentId) await tx.contentItem.deleteMany({ where: { id: c.contentId, userId: c.userId, status: "IDEA", publishDate: null, link: null, seriesId: null, title: ideaTitle(c), notes: { in: [ideaNotes(c, false), ideaNotes(c, true)] } } });
}

type Week = { start: Date; end: Date; at: Date; day: Date; codes: CodeInWeek[]; spotlights: SpotlightInWeek[] };

export async function applyWeek(tx: Tx, userId: string, w: Week, quiet: boolean) {
  for (const c of w.codes) {
    // The recap's percentage isn't reliably the code's own discount (it has shown nearly double), so only its orders count here.
    const row = await saveCode(tx, userId, { code: c.code, brand: c.site, site: c.site, offer: null, at: w.at, weekStart: w.start }, quiet);
    if (row.weekEnd && row.weekEnd >= w.end) continue; // this week is already counted
    await tx.shopMyCode.update({ where: { id: row.id }, data: { orders: { increment: c.orders }, earnedCents: { increment: c.earnedCents }, weekEnd: w.end } });
  }
  for (const s of w.spotlights) {
    const last = (await tx.shopMySpotlight.findMany({ where: { userId, weekEnd: { lt: w.end } }, orderBy: { weekEnd: "desc" } })).find((x) => sameBrand(x.brand, s.brand));
    const isNew = !quiet && (!last || s.daysLive <= last.daysLive);
    const data = { clicks: s.clicks, orders: s.orders, earnedCents: s.earnedCents, liveSince: addDays(w.day, -s.daysLive) };
    await tx.shopMySpotlight.upsert({
      where: { userId_brand_weekEnd_daysLive: { userId, brand: s.brand, weekEnd: w.end, daysLive: s.daysLive } },
      create: { userId, brand: s.brand, weekEnd: w.end, daysLive: s.daysLive, isNew, ...data }, update: data,
    });
  }
}

/** Lists a Spotlight before the weekly email has it. Dated the day before it went live, so that week's numbers join it. */
export async function addSpotlight(userId: string, brand: string, liveSince: Date) {
  const weekEnd = addDays(liveSince, -1);
  await db.shopMySpotlight.createMany({ data: { userId, brand, weekEnd, liveSince, daysLive: 0, clicks: 0, orders: 0, earnedCents: 0, isNew: true }, skipDuplicates: true });
}

export async function applyNotice(tx: Tx, userId: string, messageId: string, n: Notice, at: Date, quiet: boolean) {
  const note = (data: Prisma.ShopMyEmailUpdateInput) => tx.shopMyEmail.update({ where: { userId_messageId: { userId, messageId } }, data: { ...data, open: !quiet } });
  if (n.kind === "CODE") {
    await saveCode(tx, userId, { ...n, at }, quiet);
  } else if (n.kind === "CODE_REMOVED") {
    const codes = await tx.shopMyCode.findMany({ where: { userId, active: true, code: { equals: n.code, mode: "insensitive" } } });
    const c = codes.find((x) => sameBrand(x.brand, n.brand) || (x.site && sameBrand(x.site, n.brand)));
    if (c) await endCode(tx, c, at, quiet ? null : "REMOVED");
    else await tx.shopMyCode.create({ data: { userId, code: n.code, brand: n.brand, active: false, changedAt: at, change: quiet ? null : "REMOVED" } });
  } else if (n.kind === "SPOTLIGHT") {
    await note({ brand: n.brand });
  } else {
    await note({ brand: n.brand, detail: n.lookbook, refId: quiet ? null : await saveGift(tx, userId, n, localDay(at)) });
  }
}

/** Adds a ShopMy gift to Brand Gifting, or moves the one that's already there along. */
async function saveGift(tx: Tx, userId: string, n: Extract<Notice, { lookbook: string | null }>, day: Date) {
  const shipped = n.kind === "GIFT_SHIPPED";
  const waiting = await tx.brandGift.findMany({ where: { userId, stage: { in: ["OFFERED", "SELECTED", "SHIPPED"] }, createdAt: { gte: addDays(day, -90) } }, orderBy: { createdAt: "desc" } });
  const mine = waiting.filter((x) => sameBrand(x.brand, n.brand));
  // An offer that's already listed, or a package she has already marked shipped, stays as she has it.
  const gift = shipped ? mine.find((x) => x.stage !== "SHIPPED") ?? mine[0] : mine.find((x) => x.stage === "OFFERED");
  if (gift) {
    if (shipped && gift.stage !== "SHIPPED") await tx.brandGift.update({ where: { id: gift.id }, data: { stage: "SHIPPED", shippedDate: day } });
    return gift.id;
  }
  const notes = `From ShopMy${n.lookbook ? `, lookbook: ${n.lookbook}` : ""}. ${shipped ? "The tracking link is in ShopMy's email." : "Pick what you'd like in ShopMy."}`;
  return (await tx.brandGift.create({ data: { userId, brand: n.brand, notes, ...(shipped ? { stage: "SHIPPED", shippedDate: day, items: n.lookbook } : { stage: "OFFERED", offeredDate: day }) } })).id;
}

export type SpotlightRun = { brand: string; latest: ShopMySpotlight; earnedCents: number; live: boolean };

/** Weekly numbers put together into one entry per Spotlight. Days live starts over when a brand runs another one. */
export function spotlightRuns(rows: ShopMySpotlight[], lastWeekEnd: Date | null): SpotlightRun[] {
  const runs: SpotlightRun[] = [];
  for (const r of [...rows].sort((a, b) => a.weekEnd.getTime() - b.weekEnd.getTime() || a.daysLive - b.daysLive)) {
    // Live if the latest email lists it, or if it was typed in and no email since could have.
    const live = r.daysLive === 0 ? !lastWeekEnd || lastWeekEnd <= r.liveSince : lastWeekEnd?.getTime() === r.weekEnd.getTime() && r.weekEnd >= addDays(today(), -14);
    const run = runs.find((x) => sameBrand(x.brand, r.brand) && x.latest.weekEnd < r.weekEnd && x.latest.daysLive < r.daysLive);
    if (run) Object.assign(run, { latest: r, earnedCents: run.earnedCents + r.earnedCents, live });
    else runs.push({ brand: r.brand, latest: r, earnedCents: r.earnedCents, live });
  }
  return runs.sort((a, b) => Number(b.live) - Number(a.live) || b.latest.weekEnd.getTime() - a.latest.weekEnd.getTime());
}

export async function shopMyAlerts(userId: string): Promise<Alert[]> {
  const from = addDays(today(), -ALERT_DAYS);
  const [ending, codes, emails, spotlights] = await Promise.all([
    db.shopMyCode.findMany({ where: { userId, active: true, endsAt: { gte: today(), lte: addDays(today(), 7) } } }),
    db.shopMyCode.findMany({ where: { userId, change: { not: null }, changedAt: { gte: from } } }),
    db.shopMyEmail.findMany({ where: { userId, open: true, at: { gte: from } } }),
    db.shopMySpotlight.findMany({ where: { userId, isNew: true, weekEnd: { gte: from } } }),
  ]);
  if (!ending.length && !codes.length && !emails.length && !spotlights.length) return [];
  const [ideas, gifts] = await Promise.all([
    db.contentItem.findMany({ where: { userId, status: "IDEA", id: { in: codes.flatMap((c) => c.contentId ?? []) } }, select: { id: true } }),
    db.brandGift.findMany({ where: { userId, id: { in: emails.flatMap((e) => e.refId ?? []) } }, select: { id: true, stage: true } }),
  ]);
  const out: Alert[] = [];
  const add = (a: Omit<Alert, "kind" | "href"> & Partial<Alert>) => out.push({ kind: "ShopMy", href: "/shopmy", ...a });
  for (const c of ending) add({ id: `ends-${c.id}`, level: "soon", title: `Code ending: ${c.brand}`, detail: `${c.code}${c.offer ? `, ${c.offer}` : ""}. Last day is ${shortDate(c.endsAt).replace(/^To/, "to")}.`, date: c.endsAt });
  for (const c of codes) {
    if (c.change !== "REMOVED" && isExpired(c)) continue;
    const date = localDay(c.changedAt), what = `${c.code}${c.offer ? `, ${c.offer}` : ""}`;
    if (c.change === "REMOVED") add({ id: `code-${c.id}`, level: "soon", title: `Code ended: ${c.brand}`, detail: `${c.code} no longer works, so don't share it`, date });
    // Filming, scheduling or deleting its idea settles it.
    else if (ideas.some((i) => i.id === c.contentId)) add({ id: `code-${c.id}`, level: "soon", title: `${c.change === "NEW" ? "New code to share" : "Code changed"}: ${c.brand}`, detail: `${what}${c.change === "CHANGED" && c.previousOffer ? ` (was ${c.previousOffer})` : ""}. It's in your content ideas.`, date });
  }
  for (const s of spotlights) add({ id: `spot-${s.id}`, level: "info", title: `Spotlight live: ${s.brand}`, detail: `Running since ${shortDate(s.liveSince).replace(/^[TY](?=o|e)/, (x) => x.toLowerCase())}`, date: s.liveSince });
  for (const e of emails) {
    const date = localDay(e.at), stage = gifts.find((g) => g.id === e.refId)?.stage;
    if (e.kind === "SPOTLIGHT") add({ id: `shopmy-${e.id}`, level: "soon", title: `Spotlight request${e.brand ? `: ${e.brand}` : ""}`, detail: "A brand wants to run your post as an ad. Answer it in ShopMy.", date });
    if (e.kind === "GIFT_OFFER" && stage === "OFFERED") add({ id: `shopmy-${e.id}`, kind: "Gifting", level: "soon", title: `Gift offer: ${e.brand}`, detail: `${e.detail ? `${e.detail}. ` : ""}Pick your items in ShopMy.`, date });
    if (e.kind === "GIFT_SHIPPED" && stage === "SHIPPED") add({ id: `shopmy-${e.id}`, kind: "Gifting", level: "info", title: `Gift on the way: ${e.brand}`, detail: `Shipped ${shortDate(date).replace(/^[TY](?=o|e)/, (x) => x.toLowerCase())}`, date });
  }
  return out;
}

export type PastedCode = { brand: string; code: string; offer: string | null; site: string | null; endsAt: Date | null };

/** One code per line: Brand | Code | Discount | Website | Last day. Only the first two are needed. */
export function parseCodes(text: string): PastedCode[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const [brand, code, offer, site, ends] = line.split(line.includes("\t") ? "\t" : "|").map((x) => x.trim());
    if (!brand || !code || /^brand$/i.test(brand)) return [];
    const d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ends ?? "");
    return [{
      brand, code: code.replace(/\s/g, ""), offer: offer ? (/^\d+(\.\d+)?%?$/.test(offer) ? `${offer.replace("%", "")}% off` : offer) : null,
      site: site ? site.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").replace(/\/.*$/, "") : null,
      endsAt: d ? new Date(Date.UTC(+d[3], +d[1] - 1, +d[2])) : parseDate(ends ?? null),
    }];
  });
}
