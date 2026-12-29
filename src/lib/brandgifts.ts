// Brand gifting pipeline: offer -> items -> shipping -> unboxing video -> using/wearing video.
import type { BrandGift, GiftStage, GiftVideo, Prisma, VideoStage } from "@prisma/client";

export const OFFER_STAGES: { value: GiftStage; label: string }[] = [
  { value: "OFFERED", label: "Offered" },
  { value: "SELECTED", label: "Selected" },
];
export const SHIP_STAGES: { value: GiftStage | "NONE"; label: string }[] = [
  { value: "NONE", label: "Not shipped" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
];
export const VIDEO_STAGES: { value: VideoStage; label: string }[] = [
  { value: "NOT_STARTED", label: "Not started" },
  { value: "RECORDED", label: "Recorded" },
  { value: "EDITED", label: "Edited" },
  { value: "POSTED", label: "Posted" },
  { value: "SKIPPED", label: "Not making it" },
];
/** Nothing left to do on this video: it's posted, or it was deleted because she isn't making it. */
export const isOver = (v: VideoStage) => v === "POSTED" || v === "SKIPPED";
/** Gifts with a video still to post. */
export const videosLeft = { OR: [{ unboxing: { notIn: ["POSTED", "SKIPPED"] } }, { usingVideo: { notIn: ["POSTED", "SKIPPED"] } }] } satisfies Prisma.BrandGiftWhereInput;
/** What deleting one of a package's videos leaves, in plain words. */
export const afterDeleting = (g: Pick<BrandGift, "unboxing" | "usingVideo">, video: GiftVideo) => {
  const other = video === "UNBOXING" ? g.usingVideo : g.unboxing;
  if (isOver(other)) return "It's the last video for this package.";
  if (video === "UNBOXING" && other === "NOT_STARTED") return "The using / wearing video takes its place.";
  return `The ${video === "UNBOXING" ? "using / wearing" : "unboxing"} video stays.`;
};
export const CARRIERS = ["UPS", "USPS", "FedEx", "DHL", "DHL eCommerce", "Amazon", "OnTrac", "ShipBob", "OSM", "Vanlo"];

export const offerOf = (g: Pick<BrandGift, "stage">): GiftStage => (g.stage === "OFFERED" ? "OFFERED" : "SELECTED");
export const shipOf = (g: Pick<BrandGift, "stage">) => (g.stage === "SHIPPED" || g.stage === "DELIVERED" ? g.stage : "NONE");
export const isDone = (g: Pick<BrandGift, "unboxing" | "usingVideo">) => isOver(g.unboxing) && isOver(g.usingVideo);

/** Where the gift is now, in plain words. */
export function phaseOf(g: BrandGift): "offer" | "shipping" | "videos" | "done" {
  if (isDone(g)) return "done";
  if (g.stage === "DELIVERED") return "videos";
  if (g.stage === "SHIPPED" || g.stage === "SELECTED") return "shipping";
  return "offer";
}

/** Guess the carrier from the tracking number when it isn't picked. */
export function guessCarrier(tracking: string): string | null {
  const t = tracking.replace(/\s/g, "").toUpperCase();
  if (/^1Z[0-9A-Z]{16}$/.test(t)) return "UPS";
  if (/^TBA\d+/.test(t)) return "Amazon";
  if (/^(94|93|92|95|82)\d{18,24}$/.test(t) || /^[A-Z]{2}\d{9}US$/.test(t)) return "USPS";
  if (/^\d{12}$|^\d{15}$/.test(t)) return "FedEx";
  if (/^\d{10}$/.test(t)) return "DHL";
  return null;
}

export function trackingUrl(carrier: string | null, tracking: string | null): string | null {
  if (!tracking) return null;
  const t = encodeURIComponent(tracking.replace(/\s/g, ""));
  switch ((carrier ?? guessCarrier(tracking) ?? "").toLowerCase()) {
    case "ups": return `https://www.ups.com/track?tracknum=${t}`;
    case "usps": return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${t}`;
    case "fedex": return `https://www.fedex.com/fedextrack/?trknbr=${t}`;
    case "dhl ecommerce": case "dhle": return `https://www.dhl.com/us-en/home/tracking/tracking-ecommerce.html?tracking-id=${t}`;
    case "dhl": return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${t}`;
    case "ontrac": return `https://www.ontrac.com/tracking/?number=${t}`;
    default: return `https://www.google.com/search?q=${t}`;
  }
}

/** Parse pasted rows (from a spreadsheet, a note or an email list) into gifts. */
export type PastedGift = { brand: string; items: string | null; itemsUnknown: boolean; tracking: string | null; date: string | null; carrier?: string | null; stage?: GiftStage | null; notes?: string | null; valueCents?: number | null };

const UNKNOWN = /^(unknown|\?|tbd|surprise)$/i;

/** "Delivered", "Out for delivery", "Shipped", "Order placed"… -> a pipeline stage. */
export function stageFromText(s: string | null | undefined): GiftStage | null {
  const t = (s ?? "").toLowerCase();
  if (!t) return null;
  if (/deliver(ed)?$|^delivered|received|arrived/.test(t) && !/out for/.test(t)) return "DELIVERED";
  if (/ship|transit|out for delivery|on the way/.test(t)) return "SHIPPED";
  if (/placed|selected|ordered|chose|accepted|confirmed/.test(t)) return "SELECTED";
  if (/offer|pitch|invite/.test(t)) return "OFFERED";
  return null;
}

/** "$49.99", "~$51", "120" -> cents. */
function moneyCell(v: string | null): number | null {
  if (!v) return null;
  const n = Number(v.replace(/[~$,\s]|approx\.?|usd/gi, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

/** A list with a header row (Brand | Items | Status | Carrier | Tracking | Notes, any order, tabs or "|"). */
function parseWithHeader(lines: string[]): PastedGift[] | null {
  const sep = lines[0].includes("\t") ? "\t" : lines[0].includes("|") ? "|" : null;
  if (!sep) return null;
  const head = lines[0].split(sep).map((c) => c.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h.startsWith(n)));
  const c = { brand: col("brand"), items: col("item", "product"), status: col("status", "stage"), carrier: col("carrier", "shipping by", "shipped by"), tracking: col("tracking"), date: col("date"), notes: col("note", "commission"), value: col("value", "price", "worth", "retail") };
  if (c.brand < 0 || (c.items < 0 && c.tracking < 0 && c.status < 0)) return null;
  const out: PastedGift[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(sep).map((x) => x.trim());
    const get = (i: number) => (i >= 0 ? cells[i] || null : null);
    const brand = get(c.brand);
    if (!brand) continue;
    const items = get(c.items);
    const tracking = get(c.tracking)?.replace(/^#/, "").replace(/\s/g, "") || null;
    out.push({
      brand, items: items && UNKNOWN.test(items) ? null : items, itemsUnknown: !items || UNKNOWN.test(items),
      tracking, date: get(c.date), carrier: get(c.carrier) ?? (tracking ? guessCarrier(tracking) : null), stage: stageFromText(get(c.status)), notes: get(c.notes), valueCents: moneyCell(get(c.value)),
    });
  }
  return out;
}

export function parsePasted(text: string): PastedGift[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  if (/^brand\b/i.test(lines[0])) {
    const withHeader = parseWithHeader(lines);
    if (withHeader) return withHeader;
  }
  const out: PastedGift[] = [];
  for (const line of lines) {
    const cells = (line.includes("\t") ? line.split("\t") : line.split(/\s*[,|;]\s*|\s+[-–]\s+/)).map((c) => c.trim()).filter(Boolean);
    if (!cells.length) continue;
    if (/^brand$/i.test(cells[0])) continue; // header row
    const [brand, ...rest] = cells;
    let tracking: string | null = null, date: string | null = null;
    const words: string[] = [];
    for (const c of rest) {
      if (!tracking && guessCarrier(c)) tracking = c.replace(/\s/g, "");
      else if (!date && /^\d{1,4}[/-]\d{1,2}([/-]\d{2,4})?$/.test(c)) date = c;
      else words.push(c);
    }
    const items = words.join(", ") || null;
    out.push({ brand, items: items && UNKNOWN.test(items) ? null : items, itemsUnknown: !items || UNKNOWN.test(items), tracking, date });
  }
  return out;
}

/** "12/3", "12/3/26", "2026-12-03" -> Date at midnight UTC. */
export function looseDate(s: string | null, now: Date): Date | null {
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = s.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
  if (!m) return null;
  let y = m[3] ? +m[3] : now.getUTCFullYear();
  if (y < 100) y += 2000;
  return new Date(Date.UTC(y, +m[1] - 1, +m[2]));
}
