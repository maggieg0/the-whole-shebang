"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { str } from "@/lib/format";
import { hasSubtasks } from "@/lib/subtasks";

async function ownTask(userId: string, id: string) {
  const t = await db.task.findFirst({ where: { id, userId } });
  return t && hasSubtasks(t.area) ? t : null;
}
async function ownSub(userId: string, id: string) {
  return db.subtask.findFirst({ where: { id, task: { userId } } });
}

/** Adds one subtask, or one per line when a list is pasted. */
export async function addSubtask(form: FormData) {
  const user = await requireUser();
  const task = await ownTask(user.id, str(form.get("taskId")));
  if (!task) return;
  const titles = String(form.get("title") ?? "").split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean).slice(0, 50);
  if (!titles.length) return;
  const last = await db.subtask.findFirst({ where: { taskId: task.id }, orderBy: { sort: "desc" } });
  let sort = (last?.sort ?? 0) + 1;
  await db.subtask.createMany({ data: titles.map((title) => ({ taskId: task.id, title: title.slice(0, 300), sort: sort++ })) });
  revalidatePath("/", "layout");
}

export async function toggleSubtask(form: FormData) {
  const user = await requireUser();
  const s = await ownSub(user.id, str(form.get("id")));
  if (!s) return;
  await db.subtask.update({ where: { id: s.id }, data: { done: !s.done, doneAt: s.done ? null : new Date() } });
  revalidatePath("/", "layout");
}

export async function renameSubtask(form: FormData) {
  const user = await requireUser();
  const s = await ownSub(user.id, str(form.get("id")));
  const title = str(form.get("title")).slice(0, 300);
  if (!s || !title) return;
  await db.subtask.update({ where: { id: s.id }, data: { title } });
  revalidatePath("/", "layout");
}

export async function deleteSubtask(form: FormData) {
  const user = await requireUser();
  const s = await ownSub(user.id, str(form.get("id")));
  if (!s) return;
  await db.subtask.delete({ where: { id: s.id } });
  revalidatePath("/", "layout");
}
