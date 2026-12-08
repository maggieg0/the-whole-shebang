"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { trackerByKey } from "@/lib/trackers";
import { optStr, parseDate, str, today } from "@/lib/format";

export async function logMetric(form: FormData) {
  const user = await requireUser();
  const cfg = trackerByKey(str(form.get("metric")));
  const value = Number(str(form.get("value")).replace(/[$,\s]/g, ""));
  if (!cfg || !Number.isFinite(value) || str(form.get("value")) === "") return;
  const date = parseDate(form.get("date")) ?? today();
  const note = optStr(form.get("note"));
  if (cfg.daily) {
    // One number per day: logging again replaces that day's number.
    const existing = await db.metricLog.findFirst({ where: { userId: user.id, metric: cfg.key, date } });
    if (existing) {
      await db.metricLog.update({ where: { id: existing.id }, data: { value, note } });
      revalidatePath("/", "layout");
      return;
    }
  }
  await db.metricLog.create({ data: { userId: user.id, metric: cfg.key, date, value, note } });
  revalidatePath("/", "layout");
}

export async function deleteMetric(form: FormData) {
  const user = await requireUser();
  await db.metricLog.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
