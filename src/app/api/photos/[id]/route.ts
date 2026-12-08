import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Not signed in", { status: 401 });
  const p = await db.photo.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), { headers: { "content-type": p.mime, "cache-control": "private, max-age=31536000, immutable" } });
}
