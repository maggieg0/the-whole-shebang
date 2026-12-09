// Brand gifting pipeline: offer -> items -> shipping -> unboxing video -> using/wearing video.
import type { BrandGift, GiftStage, VideoStage } from "@prisma/client";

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
];
export const CARRIERS = ["UPS", "USPS", "FedEx", "DHL", "Amazon", "OnTrac"];

export const offerOf = (g: Pick<BrandGift, "stage">): GiftStage => (g.stage === "OFFERED" ? "OFFERED" : "SELECTED");
export const shipOf = (g: Pick<BrandGift, "stage">) => (g.stage === "SHIPPED" || g.stage === "DELIVERED" ? g.stage : "NONE");
export const isDone = (g: Pick<BrandGift, "unboxing" | "usingVideo">) => g.unboxing === "POSTED" && g.usingVideo === "POSTED";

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
    case "dhl": return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${t}`;
    case "ontrac": return `https://www.ontrac.com/tracking/?number=${t}`;
    default: return `https://www.google.com/search?q=${t}`;
  }
}

/** Parse pasted rows (from a spreadsheet, a note or an email list) into gifts. */
export type PastedGift = { brand: string; items: string | null; itemsUnknown: boolean; tracking: string | null; date: string | null };
export function parsePasted(text: string): PastedGift[] {
  const out: PastedGift[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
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
    out.push({ brand, items: items && /^(unknown|\?|tbd|surprise)$/i.test(items) ? null : items, itemsUnknown: !items || /^(unknown|\?|tbd|surprise)$/i.test(items), tracking, date });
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
