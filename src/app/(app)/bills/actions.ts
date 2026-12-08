"use server";
import { revalidatePath } from "next/cache";
import type { Repeat } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { nextOccurrence, optStr, parseDate, parseMoney, str, today } from "@/lib/format";

const REPEATS: Repeat[] = ["NONE", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "SEMIANNUAL", "YEARLY"];

async function fields(userId: string, form: FormData) {
  const repeat = str(form.get("repeat")) as Repeat;
  const catId = str(form.get("categoryId"));
  const cat = catId ? await db.budgetCategory.findFirst({ where: { id: catId, userId } }) : null;
  return {
    name: str(form.get("name")),
    amountCents: parseMoney(form.get("amount")) ?? 0,
    dueDate: parseDate(form.get("dueDate")) ?? today(),
    repeat: REPEATS.includes(repeat) ? repeat : "MONTHLY",
    autopay: form.get("autopay") === "on",
    notes: optStr(form.get("notes")),
    categoryId: cat?.id ?? null,
  };
}

export async function addBill(form: FormData) {
  const user = await requireUser();
  const data = await fields(user.id, form);
  if (!data.name) return;
  await db.bill.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function updateBill(form: FormData) {
  const user = await requireUser();
  const data = await fields(user.id, form);
  if (!data.name) return;
  await db.bill.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

/** Records the payment in your spending log and moves the bill to its next due date. */
export async function payBill(form: FormData) {
  const user = await requireUser();
  const bill = await db.bill.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!bill) return;
  const amount = parseMoney(form.get("amount")) ?? bill.amountCents;
  let categoryId = bill.categoryId;
  if (!categoryId) {
    const fallback = await db.budgetCategory.findFirst({ where: { userId: user.id, name: "Bills & utilities" } });
    categoryId = fallback?.id ?? null;
  }
  const next = nextOccurrence(bill.dueDate, bill.repeat);
  await db.$transaction([
    db.transaction.create({
      data: { userId: user.id, description: bill.name, amountCents: amount, type: "EXPENSE", date: today(), categoryId, billId: bill.id },
    }),
    db.bill.update({ where: { id: bill.id }, data: next ? { dueDate: next } : { active: false } }),
  ]);
  revalidatePath("/", "layout");
}

export async function deleteBill(form: FormData) {
  const user = await requireUser();
  await db.bill.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}

export async function addPending(form: FormData) {
  const user = await requireUser();
  const amount = parseMoney(form.get("amount"));
  const description = str(form.get("description"));
  if (!amount || !description) return;
  const catId = str(form.get("categoryId"));
  const cat = catId ? await db.budgetCategory.findFirst({ where: { id: catId, userId: user.id } }) : null;
  await db.transaction.create({ data: { userId: user.id, description, amountCents: Math.abs(amount), type: "EXPENSE", pending: true, date: today(), categoryId: cat?.id ?? null } });
  revalidatePath("/", "layout");
}

export async function clearPending(form: FormData) {
  const user = await requireUser();
  await db.transaction.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { pending: false } });
  revalidatePath("/", "layout");
}
