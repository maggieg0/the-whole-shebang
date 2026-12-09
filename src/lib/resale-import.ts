// Import a resale tracker spreadsheet (CSV) into Resale. Rows are matched on Item ID,
// so the same file can be uploaded again later to update prices, views and stages.
import type { SaleStatus } from "@prisma/client";
import { db } from "./db";
import { syncShipErrand } from "./errands";

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const pick = (r: Record<string, string>, ...names: string[]) => {
  for (const n of names) if (r[n]) return r[n];
  return "";
};
export function cents(v: string): number | null {
  const m = v.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Math.round(parseFloat(m[0]) * 100) : null;
}
const day = (v: string) => {
  const m = v.match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
};
const int = (v: string) => (/^\d+$/.test(v) ? Number(v) : null);

function statusOf(raw: string): SaleStatus | "SKIP" {
  const s = raw.toLowerCase();
  if (/removed|deleted|kept|not selling/.test(s)) return "SKIP";
  if (/complete|paid|done/.test(s)) return "PAID";
  if (/shipped|in transit|delivered/.test(s)) return "SHIPPED";
  if (/sold|awaiting|to ship/.test(s)) return "SOLD";
  return "LISTED";
}

function platformOf(ref: string, raw: string, url: string) {
  if (raw) return raw;
  if (/vinted\./i.test(url)) return "Vinted";
  if (/^FB/i.test(ref)) return "Facebook Marketplace";
  if (/^OT/i.test(ref)) return "Sold by Mom";
  return "Vinted";
}

export type ImportSummary = { created: number; updated: number; skipped: number; byStatus: Record<SaleStatus, { count: number; cents: number }> };

export async function importTracker(userId: string, text: string): Promise<ImportSummary> {
  const rows = parseCsv(text);
  const sum: ImportSummary = { created: 0, updated: 0, skipped: 0, byStatus: { LISTED: { count: 0, cents: 0 }, SOLD: { count: 0, cents: 0 }, SHIPPED: { count: 0, cents: 0 }, PAID: { count: 0, cents: 0 } } };
  for (const r of rows) {
    const ref = pick(r, "item id", "id", "sku") || null;
    const brand = pick(r, "brand");
    const name = pick(r, "item name", "item", "name", "title");
    if (!name) { sum.skipped++; continue; }
    const status = statusOf(pick(r, "status", "stage"));
    if (status === "SKIP") { sum.skipped++; continue; }
    const url = pick(r, "listing url", "link", "url");
    const ship = pick(r, "shipment status");
    const buyer = ship.match(/buyer\s+([^\s,;)]+)/i)?.[1] ?? (pick(r, "buyer") || null);
    // Things to do before it goes in the box ("sign out of iCloud + erase first").
    const prep = ship.split(/[;)]/).map((x) => x.trim()).filter((x) => /first|erase|reset|deregister|sign out/i.test(x)).join("; ");
    const shippedOn = ship.match(/shipped\s+([A-Z][a-z]{2})\s+(\d{1,2})/);
    const saleDate = day(pick(r, "sale date", "sold date"));
    // Short, readable name: drop (parentheticals), anything after a colon, and "Unbranded".
    let short = name.replace(/\s*\([^)]*\)/g, "").replace(/^unbranded\s+/i, "").trim();
    if (short.includes(":") && short.indexOf(":") > 15) short = short.slice(0, short.indexOf(":")).trim();
    const comma = short.indexOf(", ");
    if (comma >= 12) short = short.slice(0, comma);
    short = short.replace(/[,;]\s*$/, "") || name;
    const cleanBrand = brand.replace(/\s*\([^)]*\)/g, "").trim();
    const b = /^(unbranded|none|n\/a)$/i.test(cleanBrand) ? "" : cleanBrand;
    const first = (x: string) => x.toLowerCase().split(/\s+/)[0];
    const item = b && !short.toLowerCase().includes(b.toLowerCase()) && first(short) !== first(b) ? `${b} ${short}` : short;
    const data = {
      item,
      brand: b || null,
      size: pick(r, "size") || null,
      condition: pick(r, "condition") || null,
      platform: platformOf(ref ?? "", pick(r, "platform", "where", "sold on"), url),
      status,
      link: url || null,
      listPriceCents: cents(pick(r, "current price", "price", "list price", "initial price")),
      soldPriceCents: status === "LISTED" ? null : cents(pick(r, "final price", "sold for", "earnings")),
      feesCents: null,
      targetCents: cents(pick(r, "target price")),
      minCents: cents(pick(r, "minimum price (internal)", "minimum price")),
      views: int(pick(r, "views")),
      favorites: int(pick(r, "favorites")),
      buyer,
      carrier: /speedx/i.test(ship) ? "SpeedX" : /usps/i.test(ship) ? "USPS" : null,
      dropOff: status === "SOLD" ? (/usps/i.test(ship) ? "Post Office" : "SpeedX") : null,
      shipBy: status === "SOLD" ? day(pick(r, "ship by")) : null,
      notes: [prep && `Before shipping: ${prep}`, status === "SHIPPED" && ship.replace(/\s*\(buyer[^)]*\)/i, "")].filter(Boolean).join(" · ") || null,
      details: [item !== name ? name : "", pick(r, "notes")].filter(Boolean).join("\n\n") || null,
      listedDate: day(pick(r, "date listed")),
      soldDate: status === "LISTED" ? null : saleDate,
      shippedDate: status === "SHIPPED" || status === "PAID" ? (shippedOn ? new Date(Date.UTC(saleDate?.getUTCFullYear() ?? new Date().getUTCFullYear(), "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(shippedOn[1]) / 3, +shippedOn[2])) : saleDate) : null,
      paidDate: status === "PAID" ? saleDate : null,
    };
    if (data.platform !== "Vinted") data.dropOff = null;
    const existing = ref ? await db.sale.findUnique({ where: { userId_ref: { userId, ref } } }) : null;
    const sale = existing
      ? await db.sale.update({ where: { id: existing.id }, data: { ...data, inventoryItemId: existing.inventoryItemId, dropOff: existing.dropOff ?? data.dropOff } })
      : await db.sale.create({ data: { ...data, ref, userId } });
    existing ? sum.updated++ : sum.created++;
    await syncShipErrand(sale);
    sum.byStatus[status].count++;
    sum.byStatus[status].cents += (status === "LISTED" ? data.listPriceCents : data.soldPriceCents) ?? 0;
  }
  return sum;
}
