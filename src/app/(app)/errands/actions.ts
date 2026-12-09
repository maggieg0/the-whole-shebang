"use server";
import { revalidatePath } from "next/cache";
import type { TaskArea } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, str, today } from "@/lib/format";

const AREAS: TaskArea[] = ["WORK", "CONSUMER", "HOME", "FINANCE", "HEALTH", "PERSONAL"];
const area = (v: FormDataEntryValue | null): TaskArea => (AREAS.includes(str(v) as TaskArea) ? (str(v) as TaskArea) : "PERSONAL");

export async function addErrand(form: FormData) {
  const user = await requireUser();
  const title = str(form.get("title"));
  if (!title) return;
  await db.errand.create({ data: { userId: user.id, title, area: area(form.get("area")), place: optStr(form.get("place")), dueDate: parseDate(form.get("dueDate")), notes: optStr(form.get("notes")) } });
  revalidatePath("/", "layout");
}

export async function updateErrand(form: FormData) {
  const user = await requireUser();
  const title = str(form.get("title"));
  if (!title) return;
  await db.errand.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { title, area: area(form.get("area")), place: optStr(form.get("place")), dueDate: parseDate(form.get("dueDate")), notes: optStr(form.get("notes")) } });
  revalidatePath("/", "layout");
}

/** Check an errand off (or back on). Checking off a "Ship:" errand marks the sale shipped. */
export async function toggleErrand(form: FormData) {
  const user = await requireUser();
  const e = await db.errand.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!e) return;
  const done = !e.done;
  await db.errand.update({ where: { id: e.id }, data: { done, doneAt: done ? today() : null } });
  if (e.saleId) {
    const sale = await db.sale.findFirst({ where: { id: e.saleId, userId: user.id } });
    if (sale && done && sale.status === "SOLD") await db.sale.update({ where: { id: sale.id }, data: { status: "SHIPPED", shippedDate: today() } });
    if (sale && !done && sale.status === "SHIPPED") await db.sale.update({ where: { id: sale.id }, data: { status: "SOLD", shippedDate: null } });
  }
  revalidatePath("/", "layout");
}

/** Finish every open errand at one stop in one tap. */
export async function finishPlace(form: FormData) {
  const user = await requireUser();
  const place = optStr(form.get("place"));
  const open = await db.errand.findMany({ where: { userId: user.id, done: false, place } });
  for (const e of open) {
    const f = new FormData(); f.set("id", e.id);
    await toggleErrand(f);
  }
}

export async function deleteErrand(form: FormData) {
  const user = await requireUser();
  await db.errand.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
