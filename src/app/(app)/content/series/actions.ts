"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SeriesKind, SeriesStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { optStr, parseDate, str } from "@/lib/format";
import { ownSeriesId, SERIES_KIND, SERIES_STATUS } from "@/lib/series";

function fields(form: FormData) {
  const kind = str(form.get("kind")) as SeriesKind, status = str(form.get("status")) as SeriesStatus;
  return {
    title: str(form.get("title")),
    kind: kind in SERIES_KIND ? kind : ("SERIES" as const),
    status: SERIES_STATUS.some((s) => s.status === status) ? status : ("PLANNING" as const),
    outline: optStr(form.get("outline")),
    goal: optStr(form.get("goal")),
    cadence: optStr(form.get("cadence")),
    platform: optStr(form.get("platform")),
    startDate: parseDate(form.get("startDate")),
    targetDate: parseDate(form.get("targetDate")),
    link: optStr(form.get("link")),
  };
}

export async function addSeries(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  const s = await db.series.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
  redirect(`/content/series/${s.id}`);
}

export async function updateSeries(form: FormData) {
  const user = await requireUser();
  const data = fields(form);
  if (!data.title) return;
  await db.series.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data });
  revalidatePath("/", "layout");
}

export async function saveSeriesNotes(form: FormData) {
  const user = await requireUser();
  await db.series.updateMany({ where: { id: str(form.get("id")), userId: user.id }, data: { notes: optStr(form.get("notes")) } });
  revalidatePath("/", "layout");
}

/** One idea per line. Each becomes a content item at the Ideas stage, so it shows in the pipeline too. */
export async function addSeriesIdeas(form: FormData) {
  const user = await requireUser();
  const seriesId = await ownSeriesId(user.id, form.get("seriesId"));
  if (!seriesId) return;
  const s = await db.series.findUniqueOrThrow({ where: { id: seriesId }, select: { platform: true } });
  const titles = str(form.get("ideas")).split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean).slice(0, 100);
  // Spaced a millisecond apart so they keep the order they were typed in.
  const now = Date.now();
  if (titles.length) await db.contentItem.createMany({ data: titles.map((title, i) => ({ userId: user.id, seriesId, title: title.slice(0, 300), platform: s.platform, createdAt: new Date(now + i) })) });
  revalidatePath("/", "layout");
}

/** Bring something already in the pipeline into this series. */
export async function linkContent(form: FormData) {
  const user = await requireUser();
  const seriesId = await ownSeriesId(user.id, form.get("seriesId"));
  if (!seriesId) return;
  await db.contentItem.updateMany({ where: { id: str(form.get("contentId")), userId: user.id }, data: { seriesId } });
  revalidatePath("/", "layout");
}

/** Its content stays in the pipeline. Its prep to-dos and files go with it. */
export async function deleteSeries(form: FormData) {
  const user = await requireUser();
  const id = await ownSeriesId(user.id, form.get("id"));
  if (!id) return;
  const tasks = await db.task.findMany({ where: { seriesId: id, userId: user.id }, select: { id: true } });
  await db.$transaction([
    db.attachment.deleteMany({ where: { userId: user.id, OR: [{ kind: "series", ownerId: id }, { kind: "task", ownerId: { in: tasks.map((t) => t.id) } }] } }),
    db.series.delete({ where: { id } }),
  ]);
  revalidatePath("/", "layout");
  redirect("/content/series");
}
