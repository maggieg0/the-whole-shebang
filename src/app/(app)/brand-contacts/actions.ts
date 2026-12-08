"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, str } from "@/lib/format";

export async function addBrandContact(form: FormData) {
  const user = await requireUser();
  const name = str(form.get("name"));
  if (!name) return;
  const client = await db.client.findFirst({ where: { id: str(form.get("clientId")), userId: user.id } });
  await db.contact.create({
    data: {
      userId: user.id, name, group: "Brands", company: optStr(form.get("company")) ?? client?.name ?? null, role: optStr(form.get("role")),
      email: optStr(form.get("email")), phone: optStr(form.get("phone")), instagram: optStr(form.get("instagram")), clientId: client?.id ?? null, notes: optStr(form.get("notes")),
    },
  });
  revalidatePath("/", "layout");
}
