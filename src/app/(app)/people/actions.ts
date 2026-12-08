"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, str } from "@/lib/format";

/** Birthday comes in as month + day (+ optional year). Year 2000 means "year unknown". */
function birthday(form: FormData): Date | null {
  const m = Number(form.get("bMonth"));
  const d = Number(form.get("bDay"));
  const y = Number(form.get("bYear")) || 2000;
  if (!m || !d) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return isNaN(date.getTime()) ? null : date;
}

function fields(form: FormData) {
  return {
    name: str(form.get("name")),
    group: str(form.get("group")) || "Friends",
    relation: optStr(form.get("relation")),
    phone: optStr(form.get("phone")),
    email: optStr(form.get("email")),
    address: optStr(form.get("address")),
    birthday: birthday(form),
    giftIdeas: optStr(form.get("giftIdeas")),
    notes: optStr(form.get("notes")),
  };
}

export async function saveContact(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.name) return;
  const id = str(form.get("id"));
  if (id) await db.contact.updateMany({ where: { id, userId: user.id }, data });
  else await db.contact.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function deleteContact(form: FormData) {
  const user = await requireUser();
  await db.contact.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
