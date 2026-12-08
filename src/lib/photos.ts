import { db } from "./db";

/** Saves a photo sent as a data URL (already resized in the browser). Returns its id, or null. */
export async function savePhoto(userId: string, kind: string, dataUrl: string | null, opts: { refDate?: Date | null; caption?: string | null } = {}) {
  const m = dataUrl?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return null;
  const data = Buffer.from(m[2], "base64");
  if (data.length > 5 * 1024 * 1024) return null;
  const p = await db.photo.create({ data: { userId, kind, mime: m[1], data, refDate: opts.refDate ?? null, caption: opts.caption ?? null } });
  return p.id;
}
