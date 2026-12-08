"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, str, today } from "@/lib/format";

export async function logSymptom(form: FormData) {
  const user = await requireUser();
  const symptom = str(form.get("custom")) || str(form.get("symptom"));
  if (!symptom) return;
  await db.symptomLog.create({
    data: {
      userId: user.id, symptom, date: parseDate(form.get("date")) ?? today(), time: optStr(form.get("time")),
      severity: optStr(form.get("severity")), location: optStr(form.get("location")), duration: optStr(form.get("duration")),
      triggers: optStr(form.get("triggers")), relief: optStr(form.get("relief")), notes: optStr(form.get("notes")),
    },
  });
  revalidatePath("/", "layout");
}

export async function deleteSymptom(form: FormData) {
  const user = await requireUser();
  await db.symptomLog.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
