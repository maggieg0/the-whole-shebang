"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getCard, putCard } from "@/lib/infocard";
import { sendSms, toE164 } from "@/lib/sms";
import { morningText, sundayDigestText } from "@/lib/digest";
import { str } from "@/lib/format";

export type TextState = { ok?: string; error?: string } | undefined;

export async function saveTextSettings(_prev: TextState, form: FormData): Promise<TextState> {
  const user = await requireUser();
  const phone = str(form.get("phone"));
  if (phone && !toE164(phone)) return { error: "That phone number doesn't look right. Try (205) 555-1234." };
  const s = await getCard(user.id, "sms");
  const hour = (k: string, d: number) => { const n = Number(form.get(k)); return String(n >= 0 && n <= 23 ? n : d); };
  await putCard(user.id, "sms", { ...s, phone, morning: form.get("morning") === "on" ? "on" : "", sunday: form.get("sunday") === "on" ? "on" : "", morningHour: hour("morningHour", 6), sundayHour: hour("sundayHour", 17) });
  revalidatePath("/texts");
  return { ok: "Saved." };
}

export async function sendTest(_prev: TextState, form: FormData): Promise<TextState> {
  const user = await requireUser();
  const s = await getCard(user.id, "sms");
  if (!s.phone) return { error: "Save your phone number first." };
  const body = form.get("which") === "sunday" ? await sundayDigestText(user.id) : await morningText(user.id);
  const r = await sendSms(s.phone, body);
  return r.ok ? { ok: "Sent! Check your phone." } : { error: r.error };
}
