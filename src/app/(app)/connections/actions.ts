"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { seal } from "@/lib/connect/crypto";
import { testICloud } from "@/lib/connect/icloud";
import { syncAccount, syncUser } from "@/lib/connect/sync";

export async function connectICloud(_: unknown, form: FormData): Promise<{ error?: string }> {
  const user = await requireUser();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const appPassword = String(form.get("appPassword") ?? "").replace(/\s+/g, "");
  if (!email.includes("@") || appPassword.length < 16) return { error: "Enter your iCloud email and the 16-letter app-specific password." };
  try {
    await testICloud(email, appPassword);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const acc = await db.mailAccount.upsert({
    where: { userId_provider_email: { userId: user.id, provider: "ICLOUD", email } },
    create: { userId: user.id, provider: "ICLOUD", email, secret: seal({ appPassword }) },
    update: { secret: seal({ appPassword }), status: "ok", lastError: null },
  });
  await syncAccount(acc);
  revalidatePath("/connections");
  redirect(`/connections?connected=${encodeURIComponent(email)}`);
}

export async function disconnect(form: FormData) {
  const user = await requireUser();
  await db.mailAccount.deleteMany({ where: { id: String(form.get("id")), userId: user.id } });
  revalidatePath("/connections");
  revalidatePath("/my-day");
}

export async function syncNow() {
  const user = await requireUser();
  await syncUser(user.id);
  revalidatePath("/connections");
  revalidatePath("/my-day");
}

export async function markMailDone(form: FormData) {
  const user = await requireUser();
  await db.mailMessage.updateMany({ where: { id: String(form.get("id")), account: { userId: user.id } }, data: { done: true, doneAt: new Date() } });
  revalidatePath("/my-day");
}

/** Turn an email deadline into a to-do with the same due date, and clear it from the brief. */
export async function mailToTask(form: FormData) {
  const user = await requireUser();
  const m = await db.mailMessage.findFirst({ where: { id: String(form.get("id")), account: { userId: user.id } }, include: { account: true } });
  if (!m) return;
  const area = m.account.provider === "MICROSOFT" ? "WORK" : "PERSONAL";
  await db.$transaction([
    db.task.create({ data: { userId: user.id, title: m.subject.slice(0, 200), area, dueDate: m.dueDate, priority: m.urgent ? 1 : 2, notes: `From ${m.fromName} <${m.fromEmail}>${m.url ? `\n${m.url}` : ""}` } }),
    db.mailMessage.update({ where: { id: m.id }, data: { done: true, doneAt: new Date() } }),
  ]);
  revalidatePath("/my-day");
}
