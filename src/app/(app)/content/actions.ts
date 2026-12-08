"use server";
import { revalidatePath } from "next/cache";
import type { ContentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, str } from "@/lib/format";

const STATUSES: ContentStatus[] = ["IDEA", "DRAFTING", "READY", "SCHEDULED", "POSTED"];

function fields(form: FormData) {
  const status = str(form.get("status")) as ContentStatus;
  return {
    title: str(form.get("title")),
    platform: optStr(form.get("platform")),
    status: STATUSES.includes(status) ? status : "IDEA",
    publishDate: parseDate(form.get("publishDate")),
    link: optStr(form.get("link")),
    notes: optStr(form.get("notes")),
  };
}

export async function addContent(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  await db.contentItem.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
}

export async function updateContent(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  await db.contentItem.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

export async function moveContent(form: FormData) {
  const user = await requireUser();
  const status = str(form.get("status")) as ContentStatus;
  if (!STATUSES.includes(status)) return;
  await db.contentItem.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { status } });
  revalidatePath("/", "layout");
}

export async function deleteContent(form: FormData) {
  const user = await requireUser();
  await db.contentItem.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
