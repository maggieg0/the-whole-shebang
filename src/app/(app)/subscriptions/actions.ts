"use server";
import { revalidatePath } from "next/cache";
import type { Repeat } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, str, today } from "@/lib/format";

const CYCLES: Repeat[] = ["WEEKLY", "MONTHLY", "QUARTERLY", "SEMIANNUAL", "YEARLY"];

async function fields(userId: string, form: FormData) {
  const repeat = str(form.get("repeat")) as Repeat;
  const catId = str(form.get("categoryId"));
  const cat = catId ? await db.budgetCategory.findFirst({ where: { id: catId, userId } }) : null;
  return {
    name: str(form.get("name")),
    purpose: optStr(form.get("purpose")),
    amountCents: parseMoney(form.get("amount")) ?? 0,
    dueDate: parseDate(form.get("dueDate")) ?? today(),
    repeat: CYCLES.includes(repeat) ? repeat : "MONTHLY",
    autopay: form.get("autopay") === "on",
    link: optStr(form.get("link")),
    notes: optStr(form.get("notes")),
    categoryId: cat?.id ?? null,
    subscription: true,
  };
}

export async function addSubscription(form: FormData) {
  const user = await requireUser();
  const data = await fields(user.id, form);
  if (!data.name) return;
  await db.bill.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function updateSubscription(form: FormData) {
  const user = await requireUser();
  const data = await fields(user.id, form);
  if (!data.name) return;
  await db.bill.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

// The verdict comes in through bind, not a button's name/value: React drops those when the form has a field named "id".
export async function setVerdict(v: string, form: FormData) {
  const user = await requireUser();
  await db.bill.updateMany({ where: { id: str(form.get("id")), userId: user.id, subscription: true }, data: { verdict: ["KEEP", "CANCEL", "UNSURE"].includes(v) ? v : null } });
  revalidatePath("/", "layout");
}

/** Marks a subscription cancelled: it stops showing in bills and alerts, but stays on record. */
export async function cancelSubscription(form: FormData) {
  const user = await requireUser();
  await db.bill.updateMany({ where: { id: str(form.get("id")), userId: user.id, subscription: true }, data: { active: false, verdict: "CANCEL" } });
  revalidatePath("/", "layout");
}

export async function restartSubscription(form: FormData) {
  const user = await requireUser();
  await db.bill.updateMany({ where: { id: str(form.get("id")), userId: user.id, subscription: true }, data: { active: true, verdict: null } });
  revalidatePath("/", "layout");
}
