import { db } from "@/lib/db";
import { getCard } from "@/lib/infocard";
import { kitOwner } from "@/lib/mediakit";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const owner = await kitOwner((await params).token);
  if (!owner) return new Response("Not found", { status: 404 });
  const kit = await getCard(owner, "mediakit");
  const p = kit.photoId ? await db.photo.findFirst({ where: { id: kit.photoId, userId: owner, kind: "MEDIAKIT" } }) : null;
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), { headers: { "content-type": p.mime, "cache-control": "public, max-age=3600" } });
}
