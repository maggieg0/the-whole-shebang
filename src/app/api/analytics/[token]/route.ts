import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { addDays, today } from "@/lib/format";
import { markUpdated, readMetricool, savePoints, updateLinkOwner } from "@/lib/analytics";
import { syncUser } from "@/lib/connect/sync";

const MAX_BYTES = 500_000;

/** The daily update drops a Metricool report here. The link can add analytics numbers; it can't read or change anything else. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const userId = await updateLinkOwner((await ctx.params).token);
  if (!userId) return new Response("Not found", { status: 404 });
  const text = await req.text();
  if (text.length > MAX_BYTES) return Response.json({ error: "Too large" }, { status: 413 });
  let points;
  try {
    points = readMetricool(JSON.parse(text), addDays(today(), 1));
  } catch {
    return Response.json({ error: "Expected a Metricool report with headers and rows" }, { status: 400 });
  }
  const saved = await savePoints(userId, points);
  if (saved) await markUpdated(userId);
  revalidatePath("/", "layout");
  // The morning update is also when new ShopMy emails get picked up.
  after(() => syncUser(userId, { onlyStale: true }).catch((e) => console.error("[analytics] mail sync", e)));
  return Response.json({ saved });
}
