"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseDate, today } from "@/lib/format";
import { FOLLOWER_TRACKERS } from "@/lib/trackers";

export async function logFollowers(form: FormData) {
  const user = await requireUser();
  const date = parseDate(form.get("date")) ?? today();
  for (const f of FOLLOWER_TRACKERS) {
    const v = Number(String(form.get(f.key) ?? "").replace(/[^0-9.]/g, ""));
    if (!v) continue;
    await db.metricLog.deleteMany({ where: { userId: user.id, metric: f.key, date } });
    await db.metricLog.create({ data: { userId: user.id, metric: f.key, date, value: v } });
  }
  revalidatePath("/", "layout");
}
