import { db } from "./db";
import { getCard } from "./infocard";
import { getRates } from "./rates";
import { FOLLOWER_TRACKERS, platformOf } from "./trackers";

/** Everything the media kit shows, gathered from across the app. */
export async function mediaKitData(userId: string) {
  const [kit, rates, logs, partners] = await Promise.all([
    getCard(userId, "mediakit"),
    getRates(userId),
    db.metricLog.findMany({ where: { userId, metric: { in: FOLLOWER_TRACKERS.map((f) => f.key) } }, orderBy: { date: "desc" } }),
    db.client.findMany({ where: { userId, status: { in: ["ACTIVE", "PAST"] } }, select: { name: true }, orderBy: { name: "asc" } }),
  ]);
  const audience = FOLLOWER_TRACKERS.map((f) => ({ platform: platformOf(f.key), followers: logs.find((l) => l.metric === f.key)?.value ?? 0 })).filter((a) => a.followers > 0);
  return { kit, rates, audience, partners: partners.map((p) => p.name), total: audience.reduce((s, a) => s + a.followers, 0) };
}

export async function kitOwner(token: string) {
  if (!token || token.length < 16) return null;
  const card = await db.infoCard.findFirst({ where: { key: "mediakit", data: { path: ["token"], equals: token } } });
  return card?.userId ?? null;
}
