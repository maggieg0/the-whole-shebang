"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, str, today } from "@/lib/format";
import { savePhoto } from "@/lib/photos";

export async function addPiece(form: FormData) {
  const user = await requireUser();
  const name = str(form.get("name"));
  if (!name) return;
  await db.inventoryItem.create({ data: { userId: user.id, name, category: optStr(form.get("category")) ?? "Clothes", location: str(form.get("location")) || "Bedroom › closet", notes: optStr(form.get("notes")) } });
  revalidatePath("/", "layout");
}

export async function addOutfit(form: FormData) {
  const user = await requireUser();
  const name = str(form.get("name"));
  const ids = form.getAll("pieces").map(String);
  const owned = await db.inventoryItem.findMany({ where: { userId: user.id, id: { in: ids } }, select: { id: true } });
  if (!name && owned.length === 0) return;
  const rating = Number(form.get("rating"));
  const photoId = await savePhoto(user.id, "OUTFIT", str(form.get("photo")) || null);
  await db.outfit.create({
    data: { userId: user.id, name: name || "Outfit", occasion: optStr(form.get("occasion")), date: parseDate(form.get("date")), pieceIds: owned.map((o) => o.id), rating: rating >= 1 && rating <= 5 ? rating : null, notes: optStr(form.get("notes")), photoId },
  });
  revalidatePath("/", "layout");
}

export async function woreToday(form: FormData) {
  const user = await requireUser();
  await db.outfit.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { date: today() } });
  revalidatePath("/", "layout");
}

export async function deleteOutfit(form: FormData) {
  const user = await requireUser();
  await db.outfit.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
