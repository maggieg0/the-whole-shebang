import "server-only";
// Reads ShopMy's emails from connected Gmail accounts: the weekly "Week of Dec 14 · You earned $…" one (Growth & Streaks,
// Spotlights and codes) and the one-off ones about codes, Spotlight requests and gifts.
import type { MailAccount } from "@prisma/client";
import { db } from "../db";
import { putCard } from "../infocard";
import { seal, open } from "./crypto";
import { accessToken } from "./oauth";
import { applyNotice, applyWeek, localDay, watchingSince } from "../shopmy";
import { parseShopMyEmail, readNotice, readWeekExtras } from "./shopmy-parse";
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

  // Everything from the past year; emails already read are skipped below, so this stays small.
  const find = async (q: string) => (await get<{ messages?: { id: string }[] }>(`${API}?maxResults=100&q=${encodeURIComponent(`from:shopmy newer_than:400d ${q}`)}`)).messages ?? [];
  const found = await Promise.all([
    find('subject:"week of"'),
    find('-subject:"week of" -subject:"this week at" {subject:code subject:"new message" "custom discount code" subject:"spotlight request" subject:gifting subject:shipped}'),
  ]);
  const ids = [...new Set(found.flat().map((m) => m.id))];
  if (ids.length === 0) return;
  // Emails from before the first check fill in the lists quietly. Only later ones make notifications, ideas and gifts.
  const since = await watchingSince(acc.userId);
  const known = new Set((await db.shopMyEmail.findMany({ where: { userId: acc.userId, messageId: { in: ids } }, select: { messageId: true } })).map((w) => w.messageId));
  const messages = await pool(ids.filter((id) => !known.has(id)), 6, (id) => get<Message>(`${API}/${id}?format=full`));

  const problems: string[] = [];
  // Oldest first, so if ShopMy resends a week the newest version is the one kept.
  for (const m of messages.sort((a, b) => Number(a.internalDate) - Number(b.internalDate))) {
    const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value ?? "";
    const domain = parseFrom(h("from")).email.split("@")[1] ?? "";
    if (!/(^|\.)shopmy[a-z]*\./.test(domain)) { if (/\bweek of\b/i.test(h("subject"))) problems.push(`it came from ${domain || "an unknown address"}`); continue; }
    const subject = h("subject"), at = new Date(Number(m.internalDate)), quiet = at < since;
    const html = body(m.payload, "text/html"), plain = body(m.payload, "text/plain");
    const isWeek = /\bweek of\b/i.test(subject);
    const week = isWeek ? parseShopMyEmail({ subject, receivedAt: at, html }) ?? parseShopMyEmail({ subject, receivedAt: at, html: plain }) : null;
    if (isWeek && !week) { problems.push("its layout wasn't what the app expects"); continue; }
    const notice = isWeek ? null : readNotice({ subject, html }) ?? readNotice({ subject, html: plain });
    const seen = { userId: acc.userId, messageId: m.id, at, kind: isWeek ? "WEEK" : notice?.kind ?? "OTHER" };
    await db.$transaction(async (tx) => {
      // Two checks can overlap. Whichever records the email first handles it.
      if ((await tx.shopMyEmail.createMany({ data: seen, skipDuplicates: true })).count === 0) return;
      if (week) {
        const data = { ...week, messageId: m.id };
        await tx.creatorWeek.upsert({
          where: { userId_source_start: { userId: acc.userId, source: "ShopMy", start: week.start } },
          create: { userId: acc.userId, source: "ShopMy", ...data },
          update: data,
        });
        await applyWeek(tx, acc.userId, { ...week, ...readWeekExtras(html || plain), at, day: localDay(at) }, quiet);
      } else if (notice) await applyNotice(tx, acc.userId, m.id, notice, at, quiet);
    });
  }
  const n = problems.length;
  await putCard(acc.userId, SHOPMY_CARD, n ? { problem: `${n} ShopMy email${n === 1 ? "" : "s"} couldn't be read: ${problems.at(-1)}.` } : {});
}
