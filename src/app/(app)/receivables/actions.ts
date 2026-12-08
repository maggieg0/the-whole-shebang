"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, parseMoney, str, today } from "@/lib/format";

export async function addReceivable(form: FormData) {
  const user = await requireUser();
  const amount = parseMoney(form.get("amount"));
  const source = str(form.get("source"));
  if (!amount || !source) return;
  const clientId = str(form.get("clientId"));
  const client = clientId ? await db.client.findFirst({ where: { id: clientId, userId: user.id } }) : null;
  await db.receivable.create({
    data: { userId: user.id, source, kind: str(form.get("kind")) || "Other", amountCents: Math.abs(amount), expectedDate: parseDate(form.get("expectedDate")), clientId: client?.id ?? null, notes: optStr(form.get("notes")) },
  });
  revalidatePath("/", "layout");
}

/** Marks it received and logs it as income in Expense Management. */
export async function receive(form: FormData) {
  const user = await requireUser();
  const r = await db.receivable.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!r || r.receivedDate) return;
  const t = today();
  await db.$transaction([
    db.receivable.update({ where: { id: r.id }, data: { receivedDate: t } }),
    db.transaction.create({ data: { userId: user.id, description: `${r.source} · ${r.kind}`, amountCents: r.amountCents, type: "INCOME", date: t } }),
  ]);
  revalidatePath("/", "layout");
}

export async function deleteReceivable(form: FormData) {
  const user = await requireUser();
  await db.receivable.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
