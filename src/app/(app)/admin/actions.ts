"use server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { str } from "@/lib/format";

export type PwState = { ok?: string; error?: string } | undefined;

export async function changePassword(_prev: PwState, form: FormData): Promise<PwState> {
  const user = await requireUser();
  const current = str(form.get("current"));
  const next = str(form.get("next"));
  const full = await db.user.findUnique({ where: { id: user.id } });
  if (!full || !(await bcrypt.compare(current, full.passwordHash))) return { error: "Your current password isn't right." };
  if (next.length < 10) return { error: "Use at least 10 characters." };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 12) } });
  return { ok: "Password changed." };
}
