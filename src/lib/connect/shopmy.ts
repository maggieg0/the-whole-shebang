import "server-only";
// Reads ShopMy's weekly "Week of Dec 14 · You earned $…" email from connected Gmail accounts into Growth & Streaks.
import type { MailAccount } from "@prisma/client";
import { db } from "../db";
import { putCard } from "../infocard";
import { seal, open } from "./crypto";
import { accessToken } from "./oauth";
import { parseShopMyEmail } from "./shopmy-parse";
import type { OAuthSecret } from "./types";
import { parseFrom, pool } from "./window";

export const SHOPMY_CARD = "shopmy-email";
const API = "https://gmail.googleapis.com/gmail/v1/users/me/messages";

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
type Message = { id: string; internalDate: string; payload: Part & { headers: { name: string; value: string }[] } };

function body(p: Part, type: string): string {
  if (p.mimeType === type && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8");
  for (const c of p.parts ?? []) { const t = body(c, type); if (t) return t; }
  return "";
}

export async function syncShopMyEmails(acc: MailAccount) {
  const fresh = await db.mailAccount.findUnique({ where: { id: acc.id } });
  if (!fresh) return;
  const { token, secret, changed } = await accessToken("google", open<OAuthSecret>(fresh.secret));
  if (changed) await db.mailAccount.update({ where: { id: acc.id }, data: { secret: seal(secret) } });
  const get = async <T,>(url: string) => {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Google ${res.status}`);
    return res.json() as Promise<T>;
  };

  // Everything from the past year; weeks already read are skipped below, so this stays small.
  const q = encodeURIComponent('from:shopmy subject:"week of" newer_than:400d');
  const list = await get<{ messages?: { id: string }[] }>(`${API}?maxResults=60&q=${q}`);
  const ids = (list.messages ?? []).map((m) => m.id);
  if (ids.length === 0) return;
  const known = new Set((await db.creatorWeek.findMany({ where: { userId: acc.userId, messageId: { in: ids }, bonusCents: { not: null } }, select: { messageId: true } })).map((w) => w.messageId));
  const messages = await pool(ids.filter((id) => !known.has(id)), 6, (id) => get<Message>(`${API}/${id}?format=full`));

  const problems: string[] = [];
  // Oldest first, so if ShopMy resends a week the newest version is the one kept.
  for (const m of messages.sort((a, b) => Number(a.internalDate) - Number(b.internalDate))) {
    const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value ?? "";
    const domain = parseFrom(h("from")).email.split("@")[1] ?? "";
    if (!/(^|\.)shopmy[a-z]*\./.test(domain)) { problems.push(`it came from ${domain || "an unknown address"}`); continue; }
    const input = { subject: h("subject"), receivedAt: new Date(Number(m.internalDate)) };
    const week = parseShopMyEmail({ ...input, html: body(m.payload, "text/html") }) ?? parseShopMyEmail({ ...input, html: body(m.payload, "text/plain") });
    if (!week) { problems.push("its layout wasn't what the app expects"); continue; }
    const data = { ...week, messageId: m.id };
    await db.creatorWeek.upsert({
      where: { userId_source_start: { userId: acc.userId, source: "ShopMy", start: week.start } },
      create: { userId: acc.userId, source: "ShopMy", ...data },
      update: data,
    });
  }
  const n = problems.length;
  await putCard(acc.userId, SHOPMY_CARD, n ? { problem: `${n} ShopMy email${n === 1 ? "" : "s"} couldn't be read: ${problems.at(-1)}.` } : {});
}
