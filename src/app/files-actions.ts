"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { str } from "@/lib/format";
import { MAX_FILE, type FileKind } from "@/lib/files-shared";

const KINDS: FileKind[] = ["task", "errand", "sale", "list", "series"];
const OK = /^(image\/|application\/pdf$)/;

async function ownsIt(userId: string, kind: FileKind, id: string) {
  const where = { id, userId };
  switch (kind) {
    case "task": return !!(await db.task.findFirst({ where, select: { id: true } }));
    case "errand": return !!(await db.errand.findFirst({ where, select: { id: true } }));
    case "sale": return !!(await db.sale.findFirst({ where, select: { id: true } }));
    case "series": return !!(await db.series.findFirst({ where, select: { id: true } }));
    case "list": return !!(await db.listItem.findFirst({ where, select: { id: true } }));
  }
}

export async function uploadFiles(form: FormData) {
  const user = await requireUser();
  const kind = str(form.get("kind")) as FileKind;
  const ownerId = str(form.get("ownerId"));
  if (!KINDS.includes(kind) || !(await ownsIt(user.id, kind, ownerId))) return;
  for (const f of form.getAll("file")) {
    if (!(f instanceof File) || !f.size || f.size > MAX_FILE) continue;
    const mime = f.type || (/\.pdf$/i.test(f.name) ? "application/pdf" : /\.hei[cf]$/i.test(f.name) ? "image/heic" : "");
    if (!OK.test(mime)) continue;
    await db.attachment.create({ data: { userId: user.id, kind, ownerId, name: f.name.slice(0, 120) || "file", mime, size: f.size, data: Buffer.from(await f.arrayBuffer()) } });
  }
  revalidatePath("/", "layout");
}

export async function deleteFile(form: FormData) {
  const user = await requireUser();
  await db.attachment.deleteMany({ where: { id: str(form.get("id")), userId: user.id } });
  revalidatePath("/", "layout");
}
