"use server";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/auth";
import { getCard, putCard } from "@/lib/infocard";
import { savePhoto } from "@/lib/photos";
import { str } from "@/lib/format";
import { db } from "@/lib/db";

/** Makes (or replaces) the private link brands can open without signing in. */
export async function newKitLink() {
  const user = await requireUser();
  const kit = await getCard(user.id, "mediakit");
  await putCard(user.id, "mediakit", { ...kit, token: randomBytes(18).toString("base64url") });
  revalidatePath("/media-kit");
}

export async function setKitPhoto(form: FormData) {
  const user = await requireUser();
  const id = await savePhoto(user.id, "MEDIAKIT", str(form.get("photo")) || null);
  if (!id) return;
  const kit = await getCard(user.id, "mediakit");
  if (kit.photoId) await db.photo.deleteMany({ where: { id: kit.photoId, userId: user.id } });
  await putCard(user.id, "mediakit", { ...kit, photoId: id });
  revalidatePath("/media-kit");
}
