"use server";
import { syncReturnErrand } from "@/lib/errands";
import { revalidatePath } from "next/cache";
import type { TaskArea } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { listByKey } from "@/lib/lists";
import { parseDate, str } from "@/lib/format";

/** The quick-add button on every page drops things here. */
export async function quickAdd(form: FormData) {
  const user = await requireUser();
  const text = str(form.get("text")).slice(0, 2000);
  if (!text) return;
  await db.inboxItem.create({ data: { userId: user.id, text } });
  revalidatePath("/", "layout");
}

const AREAS: TaskArea[] = ["WORK", "CONSUMER", "HOME", "FINANCE", "HEALTH", "PERSONAL", "PET"];

/** Moves an inbox item to a to-do (task:AREA), an errand, a note (note) or a list (list:key). */
export async function sortInbox(form: FormData) {
  const user = await requireUser();
  const item = await db.inboxItem.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!item) return;
  const dest = str(form.get("dest"));
  const text = str(form.get("text")) || item.text;
  const [kind, key] = dest.split(":");
  if (kind === "task" && AREAS.includes(key as TaskArea)) {
    await db.task.create({ data: { userId: user.id, area: key as TaskArea, title: text, dueDate: parseDate(form.get("dueDate")) } });
  } else if (kind === "errand") {
    await db.errand.create({ data: { userId: user.id, title: text, dueDate: parseDate(form.get("dueDate")) } });
  } else if (kind === "note") {
    const [first, ...rest] = text.split("\n");
    await db.note.create({ data: { userId: user.id, title: first.slice(0, 120), body: rest.join("\n").trim() || (first.length > 120 ? first : null) } });
  } else if (kind === "list" && listByKey(key)) {
    await syncReturnErrand(await db.listItem.create({ data: { userId: user.id, list: key, title: text, category: key === "returns" ? "Return" : null, date: key === "returns" ? parseDate(form.get("dueDate")) : null } }));
  } else {
    return;
  }
  await db.inboxItem.delete({ where: { id: item.id } });
  revalidatePath("/", "layout");
}

export async function deleteInbox(form: FormData) {
  const user = await requireUser();
  await db.inboxItem.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
