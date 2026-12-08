"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, startSession } from "@/lib/auth";
import { str } from "@/lib/format";

export type FormState = { error?: string } | undefined;

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = str(form.get("email")).toLowerCase();
  const password = str(form.get("password"));
  const user = await db.user.findUnique({ where: { email } });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) {
    await new Promise((r) => setTimeout(r, 800)); // slow down password guessing
    return { error: "That email and password don't match." };
  }
  await startSession(user.id);
  redirect("/");
}

/** Creates the very first account. Turns itself off once an account exists. */
export async function setup(_prev: FormState, form: FormData): Promise<FormState> {
  if ((await db.user.count()) > 0) return { error: "This app already has an account. Sign in instead." };
  const name = str(form.get("name"));
  const email = str(form.get("email")).toLowerCase();
  const password = str(form.get("password"));
  if (!name || !email.includes("@")) return { error: "Add your name and a valid email." };
  if (password.length < 10) return { error: "Use a password with at least 10 characters." };
  const user = await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12) },
  });
  await seedStarterData(user.id);
  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

async function seedStarterData(userId: string) {
  const categories = [
    ["Groceries", 600], ["Dining out", 250], ["Shopping", 200], ["Gas & car", 200],
    ["Bills & utilities", 0], ["Fun", 150], ["Health", 100], ["Other", 0],
  ] as const;
  await db.budgetCategory.createMany({
    data: categories.map(([name, dollars]) => ({ userId, name, monthlyLimitCents: dollars * 100 })),
  });
}
