import "server-only";
// Pulls fresh mail and calendar data from every connected account into the database.
import type { MailAccount } from "@prisma/client";
import { db } from "../db";
import { open, seal } from "./crypto";
import { accessToken } from "./oauth";
import { fetchGoogle } from "./google";
import { fetchMicrosoft } from "./microsoft";
import { fetchICloud } from "./icloud";
import { classify } from "./classify";
import { syncWindow } from "./window";
import { syncShopMyEmails } from "./shopmy";
import type { FetchResult, ICloudSecret, OAuthSecret } from "./types";

export const STALE_MS = 15 * 60_000;
const running = new Set<string>();

async function fetchFor(acc: MailAccount): Promise<FetchResult> {
  if (acc.provider === "ICLOUD") {
    const s = open<ICloudSecret>(acc.secret);
    return fetchICloud(acc.email, s.appPassword);
  }
  const p = acc.provider === "GOOGLE" ? "google" : "microsoft";
  const { token, secret, changed } = await accessToken(p, open<OAuthSecret>(acc.secret));
  if (changed) await db.mailAccount.update({ where: { id: acc.id }, data: { secret: seal(secret) } });
  return p === "google" ? fetchGoogle(token, acc.email) : fetchMicrosoft(token);
}

function friendly(e: unknown) {
  const msg = (e as Error)?.message ?? String(e);
  if (/invalid_grant|AADSTS700082|AADSTS50173|expired or revoked|401/i.test(msg)) return "Sign-in expired. Reconnect this account.";
  if (/AADSTS65001|consent/i.test(msg)) return "Your company needs to approve this app. Reconnect after IT approves it.";
  if (/AUTHENTICATIONFAILED|Invalid credentials|auth/i.test(msg)) return "Password not accepted. Make a new app-specific password and reconnect.";
  return msg.slice(0, 240);
}

export async function syncAccount(acc: MailAccount) {
  if (running.has(acc.id)) return;
  running.add(acc.id);
  try {
    const r = await fetchFor(acc);
    const now = new Date();
    for (const m of r.messages) {
      const v = classify(m, now);
      if (!v) continue;
      const data = {
        url: m.url, fromName: m.fromName.slice(0, 200), fromEmail: m.fromEmail.slice(0, 200), subject: m.subject.slice(0, 300),
        snippet: m.text.slice(0, 280), receivedAt: m.receivedAt, urgent: v.urgent, urgentWhy: v.urgentWhy ?? null,
        dueDate: v.dueDate ?? null, duePhrase: v.duePhrase?.slice(0, 120) ?? null,
      };
      await db.mailMessage.upsert({ where: { accountId_externalId: { accountId: acc.id, externalId: m.externalId } }, create: { accountId: acc.id, externalId: m.externalId, ...data }, update: data });
    }
    // Calendar: replace everything in the window with what the server has now.
    const w = syncWindow(now);
    await db.$transaction([
      db.externalEvent.deleteMany({ where: { accountId: acc.id, end: { gt: w.eventsFrom }, start: { lt: w.eventsTo } } }),
      db.externalEvent.deleteMany({ where: { accountId: acc.id, end: { lt: new Date(now.getTime() - 3 * 86_400_000) } } }),
      db.externalEvent.createMany({
        data: dedupe(r.events).map((e) => ({ accountId: acc.id, externalId: e.externalId.slice(0, 500), calendar: e.calendar?.slice(0, 120), title: e.title.slice(0, 300), location: e.location?.slice(0, 300), start: e.start, end: e.end, allDay: e.allDay, url: e.url, joinUrl: e.joinUrl?.slice(0, 1000), joinLabel: e.joinLabel })),
        skipDuplicates: true,
      }),
      // Old mail that's no longer useful.
      db.mailMessage.deleteMany({ where: { accountId: acc.id, receivedAt: { lt: new Date(now.getTime() - 45 * 86_400_000) } } }),
    ]);
    await db.mailAccount.update({ where: { id: acc.id }, data: { lastSyncAt: now, status: r.warnings.length ? "warn" : "ok", lastError: r.warnings.join(" · ") || null } });
    // ShopMy's weekly earnings email. A problem here never marks the mailbox itself as broken.
    if (acc.provider === "GOOGLE") await syncShopMyEmails(acc).catch((e) => console.error("[connect] ShopMy emails", e));
  } catch (e) {
    console.error(`[connect] sync failed for ${acc.provider} ${acc.id}:`, e);
    await db.mailAccount.update({ where: { id: acc.id }, data: { status: "error", lastError: friendly(e) } }).catch(() => {});
  } finally {
    running.delete(acc.id);
  }
}

function dedupe<T extends { externalId: string }>(xs: T[]) {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.externalId) ? false : (seen.add(x.externalId), true)));
}

/** Sync every account for a user. With onlyStale, skip ones synced in the last 15 minutes. */
export async function syncUser(userId: string, opts: { onlyStale?: boolean } = {}) {
  const accounts = await db.mailAccount.findMany({ where: { userId } });
  const due = opts.onlyStale ? accounts.filter((a) => !a.lastSyncAt || Date.now() - a.lastSyncAt.getTime() > STALE_MS) : accounts;
  await Promise.all(due.map(syncAccount));
  return due.length;
}
