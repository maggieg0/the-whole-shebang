"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ContentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CONTENT_STAGES, POST_TO, postDate } from "@/lib/content";
import { bundleUnboxing, giftFromContent, planGiftVideo, recordVideo, removeContent, skipVideo } from "@/lib/gift-content";
import type { BoardRef } from "@/lib/content-board";
import { ownSeriesId } from "@/lib/series";
import { optStr, parseDate, str } from "@/lib/format";

const STATUSES = CONTENT_STAGES.map((s) => s.status);

async function fields(userId: string, form: FormData) {
  const picked = str(form.get("status")) as ContentStatus;
  const status: ContentStatus = STATUSES.includes(picked) ? picked : "IDEA";
  return {
    title: str(form.get("title")),
    platform: optStr(form.get("platform")),
    status,
    publishDate: postDate(status, parseDate(form.get("publishDate"))),
    link: optStr(form.get("link")),
    notes: optStr(form.get("notes")),
    ...(form.has("seriesId") ? { seriesId: await ownSeriesId(userId, form.get("seriesId")) } : {}),
  };
}

/** Opens the pipeline with the "where did you post it?" checklist for this item on top. */
function askWherePosted(id: string): never {
  redirect(`/content?posted=${id}`);
}

export async function addContent(form: FormData) {
  const user = await requireUser();
  const data = await fields(user.id, form);
  if (!data.title) return;
  const item = await db.contentItem.create({ data: { ...data, userId: user.id } });
  revalidatePath("/", "layout");
  if (item.status === "POSTED") askWherePosted(item.id);
}

export async function updateContent(form: FormData) {
  const user = await requireUser();
  const data = await fields(user.id, form);
  if (!data.title) return;
  const id = str(form.get("id"));
  const before = await db.contentItem.findFirst({ where: { id, userId: user.id }, select: { status: true } });
  if (!before) return;
  await giftFromContent(await db.contentItem.update({ where: { id }, data }));
  revalidatePath("/", "layout");
  if (data.status === "POSTED" && before.status !== "POSTED") askWherePosted(id);
}

// The stage comes in through bind, not a button's name/value: React drops those when the form has a field named "id".
export async function moveContent(status: ContentStatus, form: FormData) {
  const user = await requireUser();
  if (!STATUSES.includes(status)) return;
  const id = str(form.get("id"));
  const item = await db.contentItem.findFirst({ where: { id, userId: user.id } });
  if (!item) return;
  await giftFromContent(await db.contentItem.update({ where: { id }, data: { status, publishDate: postDate(status, item.publishDate) } }));
  revalidatePath("/", "layout");
  if (status === "POSTED") askWherePosted(id);
}

/** Drops something on a day of the content calendar, or takes it off (no date). Posted items keep the day they went up. */
export async function placeContent(ref: BoardRef, date: string | null) {
  const user = await requireUser();
  const publishDate = parseDate(date);
  if (date && !publishDate) return;
  if ("giftId" in ref) {
    if (ref.video !== "UNBOXING" && ref.video !== "USING") return;
    await planGiftVideo(user.id, String(ref.giftId), ref.video, publishDate);
  } else {
    await db.contentItem.updateMany({ where: { id: String(ref.id), userId: user.id, status: { not: "POSTED" } }, data: { publishDate } });
  }
  revalidatePath("/", "layout");
}

/** A gifted package's video is filmed: it joins the pipeline under Videoed. */
export async function markGiftVideoed(form: FormData) {
  const user = await requireUser();
  const gift = await db.brandGift.findFirst({ where: { id: str(form.get("giftId")), userId: user.id } });
  if (!gift) return;
  await recordVideo(gift, form.get("video") === "USING" ? "USING" : "UNBOXING");
  revalidatePath("/", "layout");
}

/** She isn't making this video: it's deleted, and the package's other one carries on. */
export async function skipGiftVideo(form: FormData) {
  const user = await requireUser();
  const video = str(form.get("video"));
  if (video !== "UNBOXING" && video !== "USING") return;
  const gift = await db.brandGift.findFirst({ where: { id: str(form.get("giftId")), userId: user.id } });
  if (!gift) return;
  await skipVideo(gift, video);
  revalidatePath("/", "layout");
}

/** Several packages unboxed in one video: this one's own unboxing gives way to the bundle. */
export async function moveToBundle(form: FormData) {
  const user = await requireUser();
  const own = (id: string) => db.contentItem.findFirst({ where: { id, userId: user.id } });
  const [item, bundle] = await Promise.all([own(str(form.get("id"))), own(str(form.get("bundleId")))]);
  if (!item || !bundle || item.status === "POSTED" || bundle.status === "POSTED") return;
  await bundleUnboxing(item, bundle);
  revalidatePath("/", "layout");
}

/** Check a platform on or off. One statement, so quick taps can't overwrite each other. */
export async function togglePostedTo(form: FormData) {
  const user = await requireUser();
  const id = str(form.get("id")), platform = str(form.get("platform"));
  if (!POST_TO.includes(platform)) return;
  if (form.get("on") === "1") {
    await db.$executeRaw`UPDATE "ContentItem" SET "postedTo" = array_append(array_remove("postedTo", ${platform}), ${platform}) WHERE "id" = ${id} AND "userId" = ${user.id}`;
  } else {
    await db.$executeRaw`UPDATE "ContentItem" SET "postedTo" = array_remove("postedTo", ${platform}) WHERE "id" = ${id} AND "userId" = ${user.id}`;
  }
  revalidatePath("/", "layout");
}

export async function deleteContent(form: FormData) {
  const user = await requireUser();
  const item = await db.contentItem.findFirst({ where: { id: str(form.get("id")), userId: user.id } });
  if (!item) return;
  await removeContent(item);
  revalidatePath("/", "layout");
}
