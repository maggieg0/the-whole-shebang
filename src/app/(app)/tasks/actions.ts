"use server";
import { revalidatePath } from "next/cache";
import type { Repeat, TaskArea } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ownSeriesId } from "@/lib/series";
import { hasSubtasks } from "@/lib/subtasks";
import { alignToRule, nextOccurrence, optStr, parseDate, str, today } from "@/lib/format";

const AREAS: TaskArea[] = ["WORK", "CONSUMER", "HOME", "FINANCE", "HEALTH", "PERSONAL", "PET"];
const REPEATS: Repeat[] = ["NONE", "DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "SEMIANNUAL", "YEARLY", "MONTH_END", "FIRST_BUSINESS_DAY", "BUSINESS_1ST_AND_16TH"];
const TIMES = ["MORNING", "MIDDAY", "EVENING"];
const DEFAULT_ASSIGNER = "Wendell";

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
    // "Assigned by" box, or the one-tap "From Wendell" checkbox on quick add.
    ...(form.has("assignedBy") || form.has("fromBoss") ? { assignedBy: optStr(form.get("assignedBy")) ?? (form.get("fromBoss") === "on" ? DEFAULT_ASSIGNER : null) } : {}),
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
  const seriesId = await ownSeriesId(user.id, form.get("seriesId"));
  await db.task.create({ data: { ...data, area, seriesId, userId: user.id } });
  refresh();
}

export async function updateTask(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  if (data.dueDate) data.dueDate = alignToRule(data.dueDate, data.repeat);
  const id = str(form.get("id"));
  await db.task.updateMany({ where: { id, userId: user.id }, data });
  await saveSubtasks(user.id, id, form);
  refresh();
}

/** New and renamed steps typed into an open to-do are saved with it. */
async function saveSubtasks(userId: string, taskId: string, form: FormData) {
  const task = await db.task.findFirst({ where: { id: taskId, userId }, include: { subtasks: true } });
  if (!task || !hasSubtasks(task.area)) return;
  for (const s of task.subtasks) {
    const v = form.get(`sub_${s.id}`);
    const title = v == null ? "" : String(v).trim().slice(0, 300);
    if (title && title !== s.title) await db.subtask.update({ where: { id: s.id }, data: { title } });
  }
  const titles = String(form.get("newSubtask") ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 50);
  let sort = Math.max(0, ...task.subtasks.map((s) => s.sort)) + 1;
  if (titles.length) await db.subtask.createMany({ data: titles.map((title) => ({ taskId, title: title.slice(0, 300), sort: sort++ })) });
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
    // The steps come along, unchecked, so a repeating to-do keeps its checklist.
    const steps = await db.subtask.findMany({ where: { taskId: task.id }, orderBy: { sort: "asc" } });
    await db.task.create({
      data: {
        userId: user.id, area: task.area, title: task.title, notes: task.notes, priority: task.priority, repeat: task.repeat, timeOfDay: task.timeOfDay, assignedBy: task.assignedBy, seriesId: task.seriesId, dueDate: next,
        ...(steps.length ? { subtasks: { create: steps.map((x) => ({ title: x.title, sort: x.sort })) } } : {}),
      },
    });
  }
  refresh();
}

export async function deleteTask(form: FormData) {
  const user = await requireUser();
  await db.attachment.deleteMany({ where: { userId: user.id, kind: "task", ownerId: str(form.get("id")) } });
  await db.task.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  refresh();
}

export async function clearDone(form: FormData) {
  const user = await requireUser();
  const area = str(form.get("area")) as TaskArea;
  // Finished prep stays: it's the "what we've done" list on its series or project.
  await db.task.deleteMany({ where: { userId: user.id, area, done: true, seriesId: null } });
  refresh();
}

/** Paste many to-dos at once, one per line: Title | due date | assigned by | notes (all but the title optional). */
export async function addTasksBulk(form: FormData) {
  const user = await requireUser();
  const area = str(form.get("area")) as TaskArea;
  if (!AREAS.includes(area)) return;
  const allFrom = form.get("fromBoss") === "on" ? DEFAULT_ASSIGNER : null;
  const now = today();
  const rows = str(form.get("lines")).split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean);
  for (const line of rows) {
    const cells = (line.includes("\t") ? line.split("\t") : line.split(/\s+\|\s+|\s*\|\s*/)).map((c) => c.trim());
    const [title, due = "", by = "", notes = ""] = cells;
    if (!title) continue;
    let dueDate = parseDate(due);
    if (!dueDate) {
      const m = due.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
      if (m) dueDate = new Date(Date.UTC(m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : now.getUTCFullYear(), +m[1] - 1, +m[2]));
      else if (/^today$/i.test(due)) dueDate = now;
      else if (/^tomorrow$/i.test(due)) dueDate = new Date(now.getTime() + 86_400_000);
    }
    await db.task.create({ data: { userId: user.id, area, title: title.slice(0, 300), dueDate, assignedBy: by || allFrom, notes: notes || null, priority: 2, repeat: "NONE" } });
  }
  refresh();
}
