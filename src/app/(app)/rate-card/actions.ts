"use server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { requireUser } from "@/lib/auth";
import { putCard } from "@/lib/infocard";
import { getRates } from "@/lib/rates";
import { optStr, parseMoney, str } from "@/lib/format";

export async function addRate(form: FormData) {
  const user = await requireUser();
  const card = await getRates(user.id);
  const deliverable = str(form.get("deliverable"));
  const priceCents = parseMoney(form.get("price"));
  if (!deliverable || priceCents == null) return;
  card.items.push({ id: randomUUID(), deliverable, platform: str(form.get("platform")), priceCents, notes: optStr(form.get("notes")) ?? undefined });
  await putCard(user.id, "rates", card);
  revalidatePath("/", "layout");
}

export async function deleteRate(form: FormData) {
  const user = await requireUser();
  const card = await getRates(user.id);
  card.items = card.items.filter((r) => r.id !== str(form.get("id")));
  await putCard(user.id, "rates", card);
  revalidatePath("/", "layout");
}

export async function saveTerms(form: FormData) {
  const user = await requireUser();
  const card = await getRates(user.id);
  card.terms = str(form.get("terms"));
  await putCard(user.id, "rates", card);
  revalidatePath("/", "layout");
}
