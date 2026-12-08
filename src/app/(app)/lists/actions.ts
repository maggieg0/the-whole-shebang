"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { listByKey } from "@/lib/lists";
import { optStr, parseDate, parseMoney, str, today } from "@/lib/format";
import { fetchPrice } from "@/lib/price";

function fields(form: FormData) {
  const rating = Number(form.get("rating"));
  return {
    title: str(form.get("title")),
    category: optStr(form.get("category")),
    link: optStr(form.get("link")),
    link2: optStr(form.get("link2")),
    extra: optStr(form.get("extra")),
    notes: optStr(form.get("notes")),
    rating: rating >= 1 && rating <= 5 ? rating : null,
    date: parseDate(form.get("date")),
    refId: optStr(form.get("refId")),
    ...(form.has("price") ? { priceCents: parseMoney(form.get("price")), targetCents: parseMoney(form.get("target")) } : {}),
  };
}

export async function addListItem(form: FormData) {
  const user = await requireUser();
  const list = str(form.get("list"));
  const data = fields(form);
  if (data.refId && !data.title) {
    const inv = await db.inventoryItem.findFirst({ where: { id: data.refId, userId: user.id } });
    if (inv) data.title = inv.name;
  }
  if (!listByKey(list) || !data.title) return;
  await db.listItem.create({ data: { ...data, list, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function updateListItem(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  await db.listItem.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

export async function toggleListItem(form: FormData) {
  const user = await requireUser();
  const item = await db.listItem.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!item) return;
  await db.listItem.update({ where: { id: item.id }, data: { done: !item.done } });
  revalidatePath("/", "layout");
}

export async function deleteListItem(form: FormData) {
  const user = await requireUser();
  await db.listItem.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}

/** Tries to read the current price from the item's link. */
export async function checkPrice(form: FormData) {
  const user = await requireUser();
  const item = await db.listItem.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!item?.link) return;
  const cents = await fetchPrice(item.link);
  await db.listItem.update({ where: { id: item.id }, data: { priceCheckedAt: new Date(), ...(cents ? { priceCents: cents } : {}) } });
  revalidatePath("/", "layout");
}
