"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, str } from "@/lib/format";

export async function saveNote(form: FormData) {
  const user = await requireUser();
  const title = str(form.get("title"));
  const body = optStr(form.get("body"));
  if (!title && !body) return;
  const data = { title: title || body!.split("\n")[0].slice(0, 60), body, pinned: form.get("pinned") === "on" };
  const id = str(form.get("id"));
  if (id) await db.note.updateMany({ where: { id, userId: user.id }, data });
  else await db.note.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function deleteNote(form: FormData) {
  const user = await requireUser();
  await db.note.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
