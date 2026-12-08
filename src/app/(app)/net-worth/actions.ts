"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ACCOUNT_KINDS } from "@/lib/accounts";
import { optInt, parseDate, parseMoney, str, today } from "@/lib/format";

export async function addAccount(form: FormData) {
  const user = await requireUser();
  const name = str(form.get("name"));
  const kind = str(form.get("kind"));
  if (!name || !ACCOUNT_KINDS.some((k) => k.key === kind)) return;
  const apr = parseFloat(str(form.get("apr")));
  const a = await db.moneyAccount.create({
    data: {
      userId: user.id, name, kind,
      limitCents: parseMoney(form.get("limit")), minPaymentCents: parseMoney(form.get("minPayment")),
      aprBps: Number.isFinite(apr) ? Math.round(apr * 100) : null, dueDay: optInt(form.get("dueDay")),
    },
  });
  const bal = parseMoney(form.get("balance"));
  if (bal != null) await db.accountBalance.create({ data: { accountId: a.id, cents: bal, date: parseDate(form.get("date")) ?? today() } });
  revalidatePath("/", "layout");
}

/** Records today's (or a given day's) balance. Same day replaces the earlier entry. */
export async function logBalance(form: FormData) {
  const user = await requireUser();
  const a = await db.moneyAccount.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  const cents = parseMoney(form.get("balance"));
  if (!a || cents == null) return;
  const date = parseDate(form.get("date")) ?? today();
  await db.accountBalance.deleteMany({ where: { accountId: a.id, date } });
  await db.accountBalance.create({ data: { accountId: a.id, cents, date } });
  revalidatePath("/", "layout");
}

export async function closeAccount(form: FormData) {
  const user = await requireUser();
  await db.moneyAccount.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { active: form.get("active") === "1" } });
  revalidatePath("/", "layout");
}
