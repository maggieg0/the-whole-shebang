import { db } from "./db";

import type { FileKind } from "./files-shared";
export { ACCEPT, MAX_FILE, type FileKind } from "./files-shared";

export type FileMeta = { id: string; name: string; mime: string; size: number };

/** Files on one thing, plus files on things it's linked to (a Ship errand shows its sale's label). */
export async function filesFor(userId: string, owners: { kind: FileKind; id: string | null | undefined }[]): Promise<FileMeta[]> {
  const list = owners.filter((o) => o.id) as { kind: FileKind; id: string }[];
  if (!list.length) return [];
  return db.attachment.findMany({
    where: { userId, OR: list.map((o) => ({ kind: o.kind, ownerId: o.id })) },
    select: { id: true, name: true, mime: true, size: true },
    orderBy: { createdAt: "asc" },
  });
}

/** Owners linked to an errand whose files should show with it. */
export function errandOwners(e: { id: string; saleId?: string | null; returnId?: string | null }) {
  return [{ kind: "errand" as const, id: e.id }, { kind: "sale" as const, id: e.saleId }, { kind: "list" as const, id: e.returnId }];
}

export const sizeLabel = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
