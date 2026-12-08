// Small JSON "cards" (emergency info, lease, media kit, rate card, settings), one per key.
import { db } from "./db";

export type CardData = Record<string, string>;

export async function getCard(userId: string, key: string): Promise<CardData> {
  const c = await db.infoCard.findUnique({ where: { userId_key: { userId, key } } });
  return (c?.data as CardData) ?? {};
}

export async function getCardJson<T>(userId: string, key: string, fallback: T): Promise<T> {
  const c = await db.infoCard.findUnique({ where: { userId_key: { userId, key } } });
  return (c?.data as T) ?? fallback;
}

export async function putCard(userId: string, key: string, data: object) {
  await db.infoCard.upsert({ where: { userId_key: { userId, key } }, update: { data }, create: { userId, key, data } });
}
