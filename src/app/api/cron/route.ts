import { runScheduled } from "@/lib/scheduler";

/** Optional outside trigger for scheduled texts: GET /api/cron with "Authorization: Bearer <CRON_SECRET>". */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json({ ran: await runScheduled() });
}
