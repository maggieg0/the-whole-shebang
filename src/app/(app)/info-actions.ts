"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getCard, putCard } from "@/lib/infocard";
import { str } from "@/lib/format";

const KEYS = ["emergency", "lease", "mediakit", "sms", "maisy"];
const PROTECTED = ["token", "photoId"]; // set by their own actions only

/** Saves every "f_<name>" field of the form into the card named by "key", keeping fields not on the form. */
export async function saveInfoCard(form: FormData) {
  const user = await requireUser();
  const key = str(form.get("key"));
  if (!KEYS.includes(key)) return;
  const data = { ...(await getCard(user.id, key)) };
  for (const [k, v] of form.entries()) if (k.startsWith("f_") && !PROTECTED.includes(k.slice(2))) data[k.slice(2)] = String(v).trim().slice(0, 5000);
  await putCard(user.id, key, data);
  revalidatePath("/", "layout");
}
