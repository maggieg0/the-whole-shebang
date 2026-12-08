"use server";
import { revalidatePath } from "next/cache";
import type { Repeat, TaskArea } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { alignToRule, nextOccurrence, optStr, parseDate, str, today } from "@/lib/format";

const AREAS: TaskArea[] = ["WORK", "CONSUMER", "HOME", "FINANCE", "HEALTH", "PERSONAL"];
const REPEATS: Repeat[] = ["NONE", "DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "SEMIANNUAL", "YEARLY", "MONTH_END", "FIRST_BUSINESS_DAY", "BUSINESS_1ST_AND_16TH"];
const TIMES = ["MORNING", "MIDDAY", "EVENING"];

function fields(form: FormData) {
  const repeat = str(form.get("repeat")) as Repeat;
  const priority = Number(form.get("priority"));
  return {
    title: str(form.get("title")),
    notes: optStr(form.get("notes")),
    dueDate: parseDate(form.get("dueDate")),
    priority: [1, 2, 3].includes(priority) ? priority : 2,
    repeat: REPEATS.includes(repeat) ? repeat : "NONE",
    timeOfDay: TIMES.includes(str(form.get("timeOfDay"))) ? str(form.get("timeOfDay")) : null,
  };
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function addTask(form: FormData) {
  const user = await requireUser();
  const area = str(form.get("area")) as TaskArea;
  const data = fields(form);
  if (!AREAS.includes(area) || !data.title) return;
  // A repeating task needs a start date; default to today.
  if (data.repeat !== "NONE" && !data.dueDate) data.dueDate = today();
  // Calendar rules (end of month, business days) snap the first date onto the rule.
  if (data.dueDate) data.dueDate = alignToRule(data.dueDate, data.repeat);
  await db.task.create({ data: { ...data, area, userId: user.id } });
  refresh();
}

export async function updateTask(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  if (data.dueDate) data.dueDate = alignToRule(data.dueDate, data.repeat);
  await db.task.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  refresh();
}

export async function toggleTask(form: FormData) {
  const user = await requireUser();
  const task = await db.task.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!task) return;
  const nowDone = !task.done;
  await db.task.update({ where: { id: task.id }, data: { done: nowDone, doneAt: nowDone ? new Date() : null } });
  // Finishing a repeating chore puts the next one on the list.
  if (nowDone && task.repeat !== "NONE") {
    const base = task.dueDate ?? today();
    let next = nextOccurrence(base, task.repeat)!;
    while (next < today()) next = nextOccurrence(next, task.repeat)!;
    await db.task.create({
      data: { userId: user.id, area: task.area, title: task.title, notes: task.notes, priority: task.priority, repeat: task.repeat, timeOfDay: task.timeOfDay, dueDate: next },
    });
  }
  refresh();
}

export async function deleteTask(form: FormData) {
  const user = await requireUser();
  await db.task.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  refresh();
}

export async function clearDone(form: FormData) {
  const user = await requireUser();
  const area = str(form.get("area")) as TaskArea;
  await db.task.deleteMany({ where: { userId: user.id, area, done: true } });
  refresh();
}
