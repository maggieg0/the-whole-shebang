"use server";
import { revalidatePath } from "next/cache";
import type { TaskArea } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, optStr, str, today } from "@/lib/format";

const AREAS: TaskArea[] = ["WORK", "CONSUMER", "HOME", "FINANCE", "HEALTH", "PERSONAL", "PET"];

/** Adds a routine: every day, or one weekly routine for each weekday picked (0 = Sunday). */
export async function addRoutine(form: FormData) {
  const user = await requireUser();
  const title = str(form.get("title"));
  const area = (AREAS.includes(str(form.get("area")) as TaskArea) ? str(form.get("area")) : "PERSONAL") as TaskArea;
  const tod = ["MORNING", "MIDDAY", "EVENING"].includes(str(form.get("timeOfDay"))) ? str(form.get("timeOfDay")) : null;
  const notes = optStr(form.get("notes"));
  if (!title) return;
  const days = form.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const t = today();
  if (days.length === 0 || days.length === 7) {
    await db.task.create({ data: { userId: user.id, title, area, notes, timeOfDay: tod, repeat: "DAILY", dueDate: t } });
  } else {
    await db.task.createMany({
      data: days.map((d) => ({ userId: user.id, title, area, notes, timeOfDay: tod, repeat: "WEEKLY" as const, dueDate: addDays(t, (d - t.getUTCDay() + 7) % 7) })),
    });
  }
  revalidatePath("/", "layout");
}
