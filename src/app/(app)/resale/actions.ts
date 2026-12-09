"use server";
import { revalidatePath } from "next/cache";
import type { Sale, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, str, today } from "@/lib/format";
import { defaultDropOff, syncShipErrand } from "@/lib/errands";
import { importTracker } from "@/lib/resale-import";
import { redirect } from "next/navigation";

const STATUSES: SaleStatus[] = ["LISTED", "SOLD", "SHIPPED", "PAID"];

/** Keep the inventory item in step: sold means it's gone; back to listed brings it back. */
async function syncInventory(sale: Sale) {
  if (!sale.inventoryItemId) return;
  const gone = sale.status !== "LISTED";
  await db.inventoryItem.updateMany({
    where: { id: sale.inventoryItemId, userId: sale.userId },
    data: gone ? { goneAt: sale.soldDate ?? today(), goneNote: `Sold${sale.platform ? ` on ${sale.platform}` : ""}` } : { goneAt: null, goneNote: null },
  });
}

/** Fill in the date for each stage reached, and clear dates for stages undone. */
function stamp(status: SaleStatus, prev: Partial<Sale>, input: Partial<Sale>) {
  const t = today();
  const i = STATUSES.indexOf(status);
  return {
    soldDate: i >= 1 ? input.soldDate ?? prev.soldDate ?? t : null,
    shippedDate: i >= 2 ? input.shippedDate ?? prev.shippedDate ?? t : null,
    paidDate: i >= 3 ? input.paidDate ?? prev.paidDate ?? t : null,
  };
}

async function fields(form: FormData, userId: string) {
  const inv = optStr(form.get("inventoryItemId"));
  const item = await (inv ? db.inventoryItem.findFirst({ where: { id: inv, userId } }) : null);
  const status = STATUSES.includes(str(form.get("status")) as SaleStatus) ? (str(form.get("status")) as SaleStatus) : "LISTED";
  return {
    item: str(form.get("item")) || item?.name || "",
    inventoryItemId: item?.id ?? null,
    platform: optStr(form.get("platform")),
    status,
    listPriceCents: parseMoney(form.get("listPrice")),
    soldPriceCents: parseMoney(form.get("soldPrice")),
    feesCents: parseMoney(form.get("fees")),
    buyer: optStr(form.get("buyer")),
    carrier: optStr(form.get("carrier")),
    dropOff: optStr(form.get("dropOff")),
    tracking: optStr(form.get("tracking")),
    shipBy: parseDate(form.get("shipBy")),
    link: optStr(form.get("link")),
    notes: optStr(form.get("notes")),
    targetCents: parseMoney(form.get("target")),
    minCents: parseMoney(form.get("min")),
    details: optStr(form.get("details")),
    listedDate: parseDate(form.get("listedDate")),
    soldDate: parseDate(form.get("soldDate")),
    shippedDate: parseDate(form.get("shippedDate")),
    paidDate: parseDate(form.get("paidDate")),
  };
}

async function after(sale: Sale) {
  await syncInventory(sale);
  await syncShipErrand(sale);
  revalidatePath("/", "layout");
}

export async function addSale(form: FormData) {
  const user = await requireUser();
  const f = await fields(form, user.id);
  if (!f.item) return;
  const sale = await db.sale.create({ data: { ...f, ...stamp(f.status, {}, f), listedDate: f.listedDate ?? today(), userId: user.id } });
  await after(sale);
}

export async function updateSale(form: FormData) {
  const user = await requireUser();
  const prev = await db.sale.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!prev) return;
  const f = await fields(form, user.id);
  if (!f.item) return;
  if (prev.inventoryItemId && prev.inventoryItemId !== f.inventoryItemId) {
    await db.inventoryItem.updateMany({ where: { id: prev.inventoryItemId, userId: user.id }, data: { goneAt: null, goneNote: null } });
  }
  const sale = await db.sale.update({ where: { id: prev.id }, data: { ...f, ...stamp(f.status, prev, f) } });
  await after(sale);
}

/** One tap to the next stage: Listed → Sold → Shipped → Paid. */
export async function advanceSale(form: FormData) {
  const user = await requireUser();
  const prev = await db.sale.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!prev) return;
  const status = STATUSES[Math.min(STATUSES.indexOf(prev.status) + 1, 3)];
  const typed = parseMoney(form.get("soldPrice"));
  if (status === "SOLD" && typed == null) return; // always ask what it actually sold for
  const soldPriceCents = typed ?? prev.soldPriceCents;
  // Which label it ships with decides the stop: SpeedX drop-off or the Post Office.
  const carrier = optStr(form.get("carrier"));
  const ship = carrier ? { carrier, dropOff: defaultDropOff(carrier) } : {};
  const sale = await db.sale.update({ where: { id: prev.id }, data: { status, soldPriceCents, ...ship, ...stamp(status, prev, {}) } });
  await after(sale);
}

export async function deleteSale(form: FormData) {
  const user = await requireUser();
  await db.attachment.deleteMany({ where: { userId: user.id, kind: "sale", ownerId: str(form.get("id")) } });
  const sale = await db.sale.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!sale) return;
  await db.errand.deleteMany({ where: { saleId: sale.id, userId: user.id, done: false } });
  await db.errand.updateMany({ where: { saleId: sale.id, userId: user.id }, data: { saleId: null } });
  if (sale.inventoryItemId) await db.inventoryItem.updateMany({ where: { id: sale.inventoryItemId, userId: user.id }, data: { goneAt: null, goneNote: null } });
  await db.sale.delete({ where: { id: sale.id } });
  revalidatePath("/", "layout");
}

/** Upload your tracker spreadsheet (CSV). Matching Item IDs update; new ones are added. */
export async function importResale(form: FormData) {
  const user = await requireUser();
  const file = form.get("file");
  const text = file instanceof File && file.size ? await file.text() : str(form.get("csv"));
  if (!text.trim()) return;
  const s = await importTracker(user.id, text);
  revalidatePath("/", "layout");
  const b = s.byStatus;
  redirect(`/resale?imported=${[s.created, s.updated, s.skipped, b.LISTED.count, b.LISTED.cents, b.SOLD.count, b.SOLD.cents, b.SHIPPED.count, b.SHIPPED.cents, b.PAID.count, b.PAID.cents].join(".")}`);
}

/** Switch a sold item between a SpeedX and a USPS label; its Ship errand moves stops. */
export async function setSaleCarrier(form: FormData) {
  const user = await requireUser();
  const carrier = str(form.get("carrier"));
  const prev = await db.sale.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!prev || !carrier) return;
  const sale = await db.sale.update({ where: { id: prev.id }, data: { carrier, dropOff: defaultDropOff(carrier) } });
  await after(sale);
}
