"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ClientStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, str } from "@/lib/format";

const STATUSES: ClientStatus[] = ["PROSPECT", "PITCHED", "ACTIVE", "PAST"];

function fields(form: FormData) {
  const status = str(form.get("status")) as ClientStatus;
  const f = (k: string) => optStr(form.get(k));
  return {
    name: str(form.get("name")),
    status: STATUSES.includes(status) ? status : "PROSPECT",
    contactName: f("contactName"), email: f("email"), phone: f("phone"), website: f("website"),
    instagram: f("instagram"), tiktok: f("tiktok"), facebook: f("facebook"), pinterest: f("pinterest"), youtube: f("youtube"),
    rate: f("rate"), notes: f("notes"),
  };
}

export async function saveClient(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.name) return;
  const id = str(form.get("id"));
  if (id) await db.client.updateMany({ where: { id, userId: user.id }, data });
  else await db.client.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function deleteClient(form: FormData) {
  const user = await requireUser();
  await db.client.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
  redirect("/clients");
}
