"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optInt, parseDate, parseMoney, startOfMonth, str, today } from "@/lib/format";
import { FOLLOWER_TRACKERS } from "@/lib/trackers";
import { createUpdateLink, removeUpdateLink } from "@/lib/analytics";
import { EARNING_SOURCES, readReport, saveEarnings } from "@/lib/creator-earnings";

export async function logFollowers(form: FormData) {
  const user = await requireUser();
  const date = parseDate(form.get("date")) ?? today();
  for (const f of FOLLOWER_TRACKERS) {
    const v = Number(String(form.get(f.key) ?? "").replace(/[^0-9.]/g, ""));
    if (!v) continue;
    await db.metricLog.deleteMany({ where: { userId: user.id, metric: f.key, date } });
    await db.metricLog.create({ data: { userId: user.id, metric: f.key, date, value: v } });
  }
  revalidatePath("/", "layout");
}

export type FormResult = { ok?: string; error?: string; link?: string };

const sourceOf = (form: FormData) => { const s = str(form.get("source")); return EARNING_SOURCES.includes(s) ? s : null; };
/** A month picker gives "2026-12". */
const monthOf = (form: FormData) => parseDate(`${str(form.get("month"))}-01`);

/** Type in a month's clicks, orders and commission. Saving the same month again replaces it. */
export async function logEarnings(_: FormResult, form: FormData): Promise<FormResult> {
  const user = await requireUser();
  const source = sourceOf(form), month = monthOf(form);
  const clicks = optInt(form.get("clicks")), orders = optInt(form.get("orders")), commissionCents = parseMoney(form.get("commission"));
  if (!source || !month) return { error: "Pick where it came from and the month." };
  if (clicks == null && orders == null && commissionCents == null) return { error: "Fill in clicks, orders or commission." };
  await saveEarnings(user.id, source, [{ date: month, monthly: true, clicks: clicks ?? undefined, orders: orders ?? undefined, commissionCents: commissionCents ?? undefined }]);
  revalidatePath("/", "layout");
  return { ok: `Saved ${source}.` };
}

/** Upload a report downloaded from ShopMy, LTK, Amazon, Walmart or Linktree. */
export async function importEarnings(_: FormResult, form: FormData): Promise<FormResult> {
  const user = await requireUser();
  const source = sourceOf(form), file = form.get("file");
  if (!source) return { error: "Pick where the report came from." };
  if (!(file instanceof File) || !file.size) return { error: "Choose the file you downloaded." };
  if (file.size > 900_000) return { error: "That file is too big. Try a shorter date range." };
  const text = await file.text();
  if (/^PK/.test(text)) return { error: /\.zip$/i.test(file.name) ? "Open the zip first, then upload the CSV inside it (for Linktree, the one named Activity)." : "That's an Excel file. Download the CSV version, or open it and save it as CSV." };
  try {
    const month = monthOf(form);
    const r = readReport(text, month && startOfMonth(month));
    await saveEarnings(user.id, source, r.rows);
    const names = { clicks: "clicks", orders: "orders", commissionCents: "commission" };
    revalidatePath("/", "layout");
    return { ok: `Read ${r.found.map((f) => names[f]).join(", ")} for ${r.rows.length} ${r.rows[0].monthly ? "month" : "day"}${r.rows.length === 1 ? "" : "s"} of ${source}.${r.skipped ? ` Skipped ${r.skipped} lines without a date or number.` : ""}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function clearEarnings(form: FormData) {
  const user = await requireUser();
  const source = sourceOf(form), month = monthOf(form);
  if (!source || !month) return;
  await db.creatorEarning.deleteMany({ where: { userId: user.id, source, date: { gte: month, lt: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)) } } });
  revalidatePath("/", "layout");
}

/** Makes the private link the daily update uses. A new link turns the old one off. */
export async function makeUpdateLink(): Promise<FormResult> {
  const user = await requireUser();
  const token = await createUpdateLink(user.id);
  revalidatePath("/growth");
  return { link: `/api/analytics/${token}` };
}

export async function stopUpdates() {
  const user = await requireUser();
  await removeUpdateLink(user.id);
  revalidatePath("/growth");
}
