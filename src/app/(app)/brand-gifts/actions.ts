"use server";
import { revalidatePath } from "next/cache";
import type { GiftStage, Prisma, VideoStage } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, str, today } from "@/lib/format";
import { addVideosToFilm, contentFromGift } from "@/lib/gift-content";
import { VIDEO_STAGES, guessCarrier, looseDate, parsePasted } from "@/lib/brandgifts";

const VIDEO: string[] = VIDEO_STAGES.map((s) => s.value);
const video = (v: FormDataEntryValue | null): VideoStage => (VIDEO.includes(str(v)) ? (str(v) as VideoStage) : "NOT_STARTED");

function fields(form: FormData, userId: string) {
  const tracking = optStr(form.get("tracking"))?.replace(/\s/g, "") ?? null;
  const offer: GiftStage = str(form.get("offer")) === "OFFERED" ? "OFFERED" : "SELECTED";
  let ship = str(form.get("ship"));
  if (ship !== "SHIPPED" && ship !== "DELIVERED") ship = tracking ? "SHIPPED" : "NONE";
  const stage: GiftStage = ship === "NONE" ? offer : (ship as GiftStage);
  const unknown = form.get("itemsUnknown") === "on";
  let shippedDate = parseDate(form.get("shippedDate"));
  let deliveredDate = parseDate(form.get("deliveredDate"));
  if ((stage === "SHIPPED" || stage === "DELIVERED") && !shippedDate) shippedDate = stage === "SHIPPED" ? today() : null;
  if (stage === "DELIVERED" && !deliveredDate) deliveredDate = today();
  if (stage !== "DELIVERED") deliveredDate = null;
  const data = {
    brand: str(form.get("brand")),
    clientId: optStr(form.get("clientId")),
    stage,
    offeredDate: parseDate(form.get("offeredDate")),
    items: unknown ? null : optStr(form.get("items")),
    itemsUnknown: unknown,
    valueCents: parseMoney(form.get("value")),
    carrier: optStr(form.get("carrier")) ?? (tracking ? guessCarrier(tracking) : null),
    tracking,
    shippedDate,
    deliveredDate,
    unboxing: video(form.get("unboxing")),
    unboxingLink: optStr(form.get("unboxingLink")),
    usingVideo: video(form.get("usingVideo")),
    usingLink: optStr(form.get("usingLink")),
    postBy: parseDate(form.get("postBy")),
    link: optStr(form.get("link")),
    notes: optStr(form.get("notes")),
  } satisfies Omit<Prisma.BrandGiftUncheckedCreateInput, "userId">;
  return { ...data, userId };
}

async function ownClient(userId: string, id: string | null) {
  if (!id) return null;
  return (await db.client.findFirst({ where: { id, userId }, select: { id: true } }))?.id ?? null;
}

export async function addBrandGift(form: FormData) {
  const user = await requireUser();
  const data = fields(form, user.id);
  if (!data.brand) return;
  data.clientId = await ownClient(user.id, data.clientId);
  await contentFromGift(await db.brandGift.create({ data }));
  revalidatePath("/", "layout");
}

export async function updateBrandGift(form: FormData) {
  const user = await requireUser();
  const { userId, ...data } = fields(form, user.id);
  if (!data.brand) return;
  data.clientId = await ownClient(userId, data.clientId);
  const before = await db.brandGift.findFirst({ where: { id: str(form.get("id")), userId } });
  if (!before) return;
  const gift = await db.brandGift.update({ where: { id: before.id }, data });
  await contentFromGift(gift, before);
  revalidatePath("/", "layout");
}

/** One-tap moves on the card: next offer/shipping stage or next video stage. */
export async function stepBrandGift(form: FormData) {
  const user = await requireUser();
  const id = str(form.get("id"));
  const g = await db.brandGift.findFirst({ where: { id, userId: user.id } });
  if (!g) return;
  const what = str(form.get("what"));
  const t = today();
  const data: Prisma.BrandGiftUpdateInput = {};
  if (what === "stage") {
    const next: Record<GiftStage, GiftStage> = { OFFERED: "SELECTED", SELECTED: "SHIPPED", SHIPPED: "DELIVERED", DELIVERED: "DELIVERED" };
    data.stage = next[g.stage];
    if (data.stage === "SHIPPED") data.shippedDate = g.shippedDate ?? t;
    if (data.stage === "DELIVERED") data.deliveredDate = t;
  } else if (what === "unboxing" || what === "usingVideo") {
    const order: VideoStage[] = ["NOT_STARTED", "RECORDED", "EDITED", "POSTED"];
    data[what] = g[what] === "SKIPPED" ? "NOT_STARTED" : order[Math.min(order.indexOf(g[what]) + 1, 3)]; // a deleted one comes back unfilmed
  }
  const gift = await db.brandGift.update({ where: { id: g.id }, data });
  await contentFromGift(gift, g);
  revalidatePath("/", "layout");
}

const rank = (s: GiftStage) => ["OFFERED", "SELECTED", "SHIPPED", "DELIVERED"].indexOf(s);

export async function importBrandGifts(form: FormData) {
  const user = await requireUser();
  const rows = parsePasted(str(form.get("rows")));
  const stage = str(form.get("stage")) as GiftStage;
  const valid: GiftStage[] = ["OFFERED", "SELECTED", "SHIPPED", "DELIVERED"];
  const t = today();
  if (!rows.length) return;
  // Pasting the same list again updates the gifts already there (matched on brand + tracking, or brand + items)
  // instead of adding them twice, so a list can be re-pasted with prices or new tracking.
  const existing = await db.brandGift.findMany({ where: { userId: user.id } });
  const norm = (x: string | null | undefined) => (x ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const r of rows) {
    // A status on the row wins; then the "They're all…" choice; then tracking means shipped.
    const s: GiftStage = r.stage ?? (valid.includes(stage) ? stage : r.tracking ? "SHIPPED" : "SELECTED");
    const final: GiftStage = s === "OFFERED" || s === "SELECTED" ? (r.tracking ? "SHIPPED" : s) : s;
    const d = looseDate(r.date, t);
    const data = {
      brand: r.brand.slice(0, 200), items: r.items, itemsUnknown: r.itemsUnknown, tracking: r.tracking,
      carrier: r.carrier ?? (r.tracking ? guessCarrier(r.tracking) : null), notes: r.notes ?? null, valueCents: r.valueCents ?? null,
      stage: final, offeredDate: d, shippedDate: final === "SHIPPED" || final === "DELIVERED" ? d : null, deliveredDate: final === "DELIVERED" ? d ?? t : null,
    };
    const ofBrand = existing.filter((g) => norm(g.brand) === norm(r.brand));
    const untracked = ofBrand.filter((g) => !g.tracking);
    const same =
      ofBrand.find((g) => (r.tracking && norm(g.tracking) === norm(r.tracking)) || (!!r.items && norm(g.items) === norm(r.items))) ??
      (!r.tracking && untracked.length === 1 ? untracked[0] : undefined);
    if (same) {
      await db.brandGift.update({
        where: { id: same.id },
        data: {
          items: data.items ?? same.items, itemsUnknown: data.items ? false : same.itemsUnknown, tracking: data.tracking ?? same.tracking, carrier: data.carrier ?? same.carrier,
          notes: data.notes ?? same.notes, valueCents: data.valueCents ?? same.valueCents,
          // Only move a gift forward (never back from Delivered to Shipped).
          ...(rank(final) > rank(same.stage) ? { stage: final, shippedDate: same.shippedDate ?? data.shippedDate, deliveredDate: same.deliveredDate ?? data.deliveredDate } : {}),
        },
      });
    } else {
      existing.push(await db.brandGift.create({ data: { ...data, userId: user.id } }));
    }
  }
  await addVideosToFilm(user.id);
  revalidatePath("/", "layout");
}

export async function deleteBrandGift(form: FormData) {
  const user = await requireUser();
  const id = str(form.get("id"));
  // Videos that were never filmed go with its package; filmed ones stay in the pipeline.
  await db.contentItem.deleteMany({ where: { giftId: id, userId: user.id, status: "IDEA" } });
  await db.brandGift.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/", "layout");
}
