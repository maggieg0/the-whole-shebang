"use server";
import { revalidatePath } from "next/cache";
import type { TxnType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseDate, parseMoney, str, today } from "@/lib/format";

async function ownCategory(userId: string, id: string) {
  if (!id) return null;
  const c = await db.budgetCategory.findFirst({ where: { id, userId } });
  return c?.id ?? null;
}

export async function addTransaction(form: FormData) {
  const user = await requireUser();
  const amount = parseMoney(form.get("amount"));
  const description = str(form.get("description"));
  if (amount == null || amount === 0 || !description) return;
  const type: TxnType = str(form.get("type")) === "INCOME" ? "INCOME" : "EXPENSE";
  await db.transaction.create({
    data: {
      userId: user.id,
      description,
      amountCents: Math.abs(amount),
      type,
      date: parseDate(form.get("date")) ?? today(),
      categoryId: type === "EXPENSE" ? await ownCategory(user.id, str(form.get("categoryId"))) : null,
    },
  });
  revalidatePath("/", "layout");
}

export async function deleteTransaction(form: FormData) {
  const user = await requireUser();
  await db.transaction.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}

export async function saveCategory(form: FormData) {
  const user = await requireUser();
  const id = str(form.get("id"));
  const name = str(form.get("name"));
  const monthlyLimitCents = parseMoney(form.get("limit")) ?? 0;
  if (!name) return;
  try {
    if (id) await db.budgetCategory.updateMany({ where: { id, userId: user.id }, data: { name, monthlyLimitCents } });
    else await db.budgetCategory.create({ data: { userId: user.id, name, monthlyLimitCents } });
  } catch {
    // duplicate name: ignore
  }
  revalidatePath("/", "layout");
}

export async function deleteCategory(form: FormData) {
  const user = await requireUser();
  await db.budgetCategory.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
