// Errands: things you physically go do. Sales you need to ship become errands on their own.
import type { Sale } from "@prisma/client";
import { db } from "./db";
import { addDays, today } from "./format";

export const PLACES = ["Post Office", "UPS Store", "FedEx Office", "Dry cleaners", "Bank", "Pharmacy", "Target", "Grocery store", "Returns drop-off", "DMV", "Tailor", "Car wash", "Library", "Mall"];
export const SALE_PLATFORMS = ["Vinted", "Facebook Marketplace", "Poshmark", "eBay", "Mercari", "Depop", "Etsy", "ThredUp", "The RealReal", "OfferUp", "Instagram", "In person"];
export const SALE_CARRIERS = ["USPS", "UPS", "FedEx", "DHL", "InPost", "Local pickup"];
export const SALE_TAG = "Shipping a sale";

/** Where to drop a package for a carrier when you haven't said. */
export function defaultDropOff(carrier: string | null): string | null {
  switch ((carrier ?? "").toLowerCase()) {
    case "usps": return "Post Office";
    case "ups": return "UPS Store";
    case "fedex": return "FedEx Office";
    case "local pickup": return "Meet the buyer";
    default: return carrier;
  }
}

/** Create or refresh the "Ship: item" errand for a sold item. */
export async function syncShipErrand(sale: Sale) {
  const existing = await db.errand.findUnique({ where: { saleId: sale.id } });
  if (sale.status === "LISTED") {
    if (existing && !existing.done) await db.errand.delete({ where: { id: existing.id } });
    return;
  }
  const shipped = sale.status === "SHIPPED" || sale.status === "PAID";
  if (sale.carrier === "Local pickup" && !existing) return; // nothing to drop off
  if (shipped && !existing) return; // already out the door, no errand needed
  const data = {
    title: `Ship: ${sale.item}`,
    place: sale.dropOff ?? defaultDropOff(sale.carrier),
    dueDate: sale.shipBy ?? addDays(sale.soldDate ?? today(), 3),
    notes: [sale.notes, sale.ref && `ID ${sale.ref}`, sale.platform && `Sold on ${sale.platform}`, sale.buyer && `to ${sale.buyer}`, sale.carrier && `via ${sale.carrier}`].filter(Boolean).join(" · ") || null,
    done: shipped,
    doneAt: shipped ? existing?.doneAt ?? sale.shippedDate ?? today() : null,
  };
  if (existing) await db.errand.update({ where: { id: existing.id }, data });
  else await db.errand.create({ data: { ...data, userId: sale.userId, area: "FINANCE", saleId: sale.id } });
}

export const netCents = (s: Pick<Sale, "soldPriceCents" | "feesCents">) => (s.soldPriceCents ?? 0) - (s.feesCents ?? 0);
