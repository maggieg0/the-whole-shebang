import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Not signed in", { status: 401 });
  const f = await db.attachment.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!f) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.has("download");
  const name = encodeURIComponent(f.name);
  return new Response(new Uint8Array(f.data), {
    headers: {
      "content-type": f.mime,
      "content-disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${name}`,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
