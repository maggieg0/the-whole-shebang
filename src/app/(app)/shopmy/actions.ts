"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, str, today } from "@/lib/format";
import { addCodeIdea, addSpotlight, endCode, parseCodes, saveCode } from "@/lib/shopmy";

const ownCode = (userId: string, form: FormData) => db.shopMyCode.findFirst({ where: { id: str(form.get("id")), userId } });

/** For a code ShopMy hasn't emailed about. Typing in one that's listed updates its discount. */
export async function addCode(form: FormData) {
  const user = await requireUser();
  const code = str(form.get("code")).replace(/\s/g, ""), brand = str(form.get("brand"));
  if (!code || !brand) return;
  await db.$transaction((tx) => saveCode(tx, user.id, { code, brand, offer: optStr(form.get("offer")), endsAt: parseDate(form.get("endsAt")), at: new Date() }, false));
  revalidatePath("/", "layout");
}

/** Fills in codes you already have. They aren't news, so no notifications or ideas. */
export async function pasteCodes(form: FormData) {
  const user = await requireUser();
  const codes = parseCodes(str(form.get("list")));
  await db.$transaction(async (tx) => {
    for (const c of codes) await saveCode(tx, user.id, { ...c, at: new Date() }, true);
  }, { timeout: 30_000 });
  revalidatePath("/", "layout");
}

export async function logSpotlight(form: FormData) {
  const user = await requireUser();
  const brand = str(form.get("brand"));
  if (!brand) return;
  await addSpotlight(user.id, brand, parseDate(form.get("liveSince")) ?? today());
  revalidatePath("/", "layout");
}

export async function makeIdea(form: FormData) {
  const user = await requireUser();
  const c = await ownCode(user.id, form);
  if (c?.active) await db.$transaction((tx) => addCodeIdea(tx, c));
  revalidatePath("/", "layout");
}

export async function markEnded(form: FormData) {
  const user = await requireUser();
  const c = await ownCode(user.id, form);
  if (c) await db.$transaction((tx) => endCode(tx, c, new Date(), null));
  revalidatePath("/", "layout");
}

/** Clears one notification. */
export async function dismiss(form: FormData) {
  const user = await requireUser();
  const where = { id: str(form.get("id")), userId: user.id };
  await Promise.all([
    db.shopMyCode.updateMany({ where, data: { change: null } }),
    db.shopMyEmail.updateMany({ where, data: { open: false } }),
    db.shopMySpotlight.updateMany({ where, data: { isNew: false } }),
  ]);
  revalidatePath("/", "layout");
}
