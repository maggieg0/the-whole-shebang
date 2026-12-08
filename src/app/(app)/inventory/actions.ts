"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optInt, optStr, parseDate, parseMoney, str } from "@/lib/format";

function fields(form: FormData) {
  return {
    name: str(form.get("name")),
    location: str(form.get("location")) || "Unsorted",
    category: optStr(form.get("category")),
    quantity: Math.max(1, optInt(form.get("quantity")) ?? 1),
    valueCents: parseMoney(form.get("value")),
    purchaseDate: parseDate(form.get("purchaseDate")),
    notes: optStr(form.get("notes")),
  };
}

export async function addItem(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.name) return;
  await db.inventoryItem.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function updateItem(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.name) return;
  await db.inventoryItem.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

export async function deleteItem(form: FormData) {
  const user = await requireUser();
  await db.inventoryItem.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
