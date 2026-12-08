"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, str } from "@/lib/format";

export async function addGift(form: FormData) {
  const user = await requireUser();
  const item = str(form.get("item"));
  const contact = await db.contact.findFirst({ where: { id: str(form.get("contactId")), userId: user.id } });
  const recipient = contact?.name ?? str(form.get("recipient"));
  if (!item || !recipient) return;
  await db.gift.create({
    data: {
      userId: user.id, contactId: contact?.id ?? null, recipient, item, occasion: optStr(form.get("occasion")), date: parseDate(form.get("date")),
      priceCents: parseMoney(form.get("price")), link: optStr(form.get("link")), reaction: optStr(form.get("reaction")), given: form.get("idea") !== "on",
    },
  });
  revalidatePath("/", "layout");
}

export async function markGiven(form: FormData) {
  const user = await requireUser();
  await db.gift.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { given: true, date: parseDate(form.get("date")) } });
  revalidatePath("/", "layout");
}

export async function deleteGift(form: FormData) {
  const user = await requireUser();
  await db.gift.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
