"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate } from "@/lib/format";
import { isCadence } from "@/lib/week";

export async function saveReview(form: FormData) {
  const user = await requireUser();
  const weekStart = parseDate(form.get("weekStart"));
  const cadence = form.get("cadence");
  if (!weekStart || !isCadence(cadence)) return;
  const data = {
    wins: optStr(form.get("wins")),
    challenges: optStr(form.get("challenges")),
    grateful: optStr(form.get("grateful")),
    lessons: optStr(form.get("lessons")),
    focus: optStr(form.get("focus")),
    money: optStr(form.get("money")),
    resetDone: form.getAll("resetItem").map(String).join(",") || null,
  };
  await db.weeklyReview.upsert({
    where: { userId_cadence_weekStart: { userId: user.id, cadence, weekStart } },
    update: data,
    create: { ...data, cadence, weekStart, userId: user.id },
  });
  // Keep / cancel decisions on subscriptions.
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("verdict_")) continue;
    const verdict = ["KEEP", "CANCEL", "UNSURE"].includes(String(v)) ? String(v) : null;
    await db.bill.updateMany({ where: { id: k.slice(8), userId: user.id, subscription: true }, data: { verdict } });
  }
  revalidatePath("/", "layout");
}
