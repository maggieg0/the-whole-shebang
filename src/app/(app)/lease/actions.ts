"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, today } from "@/lib/format";

/** Logs a rent payment as spending in the "Rent & housing" category. */
export async function logRent(form: FormData) {
  const user = await requireUser();
  const amount = parseMoney(form.get("amount"));
  if (!amount) return;
  let cat = await db.budgetCategory.findFirst({ where: { userId: user.id, name: "Rent & housing" } });
  if (!cat) cat = await db.budgetCategory.create({ data: { userId: user.id, name: "Rent & housing", monthlyLimitCents: 0 } });
  await db.transaction.create({
    data: { userId: user.id, description: optStr(form.get("description")) ?? "Rent", amountCents: amount, type: "EXPENSE", date: parseDate(form.get("date")) ?? today(), categoryId: cat.id },
  });
  revalidatePath("/", "layout");
}
