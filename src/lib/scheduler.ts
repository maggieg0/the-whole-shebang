// Sends the morning text and the Sunday digest at the hours chosen on the Texts page, and checks for ShopMy emails.
// Runs inside the app every 10 minutes (see src/instrumentation.ts) and can also be hit at /api/cron.
import { db } from "./db";
import { getCard, putCard } from "./infocard";
import { dateInput, today, TZ } from "./format";
import { sendSms } from "./sms";
import { morningText, sundayDigestText } from "./digest";
import { syncUser } from "./connect/sync";
import { syncShopMyEmails } from "./connect/shopmy";

const localHour = () => Number(new Date().toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false })) % 24;

let shopMyCheckedAt = 0;

/** About once an hour, so a new code or Spotlight shows up without opening the app. */
async function checkShopMy() {
  if (Date.now() - shopMyCheckedAt < 55 * 60_000) return;
  shopMyCheckedAt = Date.now();
  const accounts = await db.mailAccount.findMany({ where: { provider: "GOOGLE", status: { not: "error" } } });
  for (const acc of accounts) await syncShopMyEmails(acc).catch((e) => console.error("[scheduler] ShopMy emails", e));
}

export async function runScheduled() {
  await checkShopMy();
  const users = await db.infoCard.findMany({ where: { key: "sms" }, select: { userId: true } });
  const out: string[] = [];
  for (const { userId } of users) {
    const s = await getCard(userId, "sms");
    if (!s.phone) continue;
    const t = today(), day = dateInput(t), hour = localHour();
    if (s.morning === "on" && hour >= Number(s.morningHour ?? 6) && s.lastMorning !== day && hour < 12) {
      await syncUser(userId, { onlyStale: true }).catch(() => null);
      const r = await sendSms(s.phone, await morningText(userId));
      await putCard(userId, "sms", { ...s, lastMorning: day, lastError: r.ok ? "" : r.error });
      out.push(`morning ${r.ok ? "sent" : r.error}`);
    }
    const s2 = await getCard(userId, "sms");
    if (s2.sunday === "on" && t.getUTCDay() === 0 && hour >= Number(s2.sundayHour ?? 17) && s2.lastSunday !== day) {
      const r = await sendSms(s2.phone, await sundayDigestText(userId));
      await putCard(userId, "sms", { ...s2, lastSunday: day, lastError: r.ok ? "" : r.error });
      out.push(`sunday ${r.ok ? "sent" : r.error}`);
    }
  }
  return out;
}
