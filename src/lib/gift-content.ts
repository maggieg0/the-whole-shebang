import "server-only";
import type { BrandGift, ContentItem, ContentStatus, GiftVideo, Prisma, VideoStage } from "@prisma/client";
import { db } from "./db";
import { isOver } from "./brandgifts";
import { postDate } from "./content";

// Each gifted package has two videos, and each shows in two places: its card in Brand Gifting and the content pipeline.
// These keep the two in step, so a video only has to be marked once.

const VIDEOS = {
  UNBOXING: { stage: "unboxing", link: "unboxingLink", title: "unboxing video" },
  USING: { stage: "usingVideo", link: "usingLink", title: "using / wearing video" },
} as const;
const KINDS = Object.keys(VIDEOS) as GiftVideo[];

const TO_VIDEO: Record<ContentStatus, VideoStage> = { IDEA: "NOT_STARTED", VIDEOED: "RECORDED", READY: "EDITED", SCHEDULED: "EDITED", POSTED: "POSTED" };
const TO_CONTENT: Record<Exclude<VideoStage, "SKIPPED">, ContentStatus> = { NOT_STARTED: "IDEA", RECORDED: "VIDEOED", EDITED: "READY", POSTED: "POSTED" };

/** Delivered packages with a video still to film. */
export const giftsToFilm = (userId: string) =>
  ({ userId, stage: "DELIVERED", OR: [{ unboxing: "NOT_STARTED" }, { usingVideo: "NOT_STARTED" }] }) satisfies Prisma.BrandGiftWhereInput;

/**
 * Gives each delivered package's next video its place in the pipeline, and with it a number: the unboxing once the
 * package is delivered, the using / wearing video once the unboxing is filmed or deleted. Safe to call again. Call it after gifts change.
 */
export async function addVideosToFilm(userId: string) {
  const gifts = await db.brandGift.findMany({
    where: giftsToFilm(userId),
    include: { content: { select: { giftVideo: true } } },
    orderBy: [{ deliveredDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  const data = gifts.flatMap((g) => {
    const giftVideo = nextToFilm(g);
    if (g[VIDEOS[giftVideo].stage] !== "NOT_STARTED" || g.content.some((c) => c.giftVideo === giftVideo)) return [];
    return [{ userId, giftId: g.id, giftVideo, title: giftVideoTitle(g, giftVideo) }];
  });
  if (data.length) await db.contentItem.createMany({ data, skipDuplicates: true });
}

/** The one to film next: the unboxing first, then the using / wearing video once that's recorded or deleted. */
export const nextToFilm = (g: Pick<BrandGift, "unboxing">): GiftVideo => (g.unboxing === "NOT_STARTED" ? "UNBOXING" : "USING");

const giftVideoTitle = (g: Pick<BrandGift, "brand">, video: GiftVideo) => `${g.brand} ${VIDEOS[video].title}`;

/** Delivered packages' videos waiting to be planned: the next one of each that isn't filmed and has no day yet. */
export async function giftVideosToPlan(userId: string) {
  const gifts = await db.brandGift.findMany({
    where: giftsToFilm(userId),
    include: { content: { select: { id: true, giftVideo: true, publishDate: true, number: true } } },
    orderBy: [{ deliveredDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  return gifts.flatMap((gift) => {
    const video = KINDS.find((k) => gift[VIDEOS[k].stage] === "NOT_STARTED" && !gift.content.some((c) => c.giftVideo === k && c.publishDate));
    return video ? [{ gift, video, title: giftVideoTitle(gift, video), item: gift.content.find((c) => c.giftVideo === video) ?? null }] : [];
  });
}

/** Pencils a gifted package's video onto a day, or takes it off. It stays unfilmed until it's marked videoed. */
export async function planGiftVideo(userId: string, giftId: string, giftVideo: GiftVideo, publishDate: Date | null) {
  const gift = await db.brandGift.findFirst({ where: { id: giftId, userId } });
  if (!gift) return;
  const { count } = await db.contentItem.updateMany({ where: { giftId, giftVideo, userId, status: { not: "POSTED" } }, data: { publishDate } });
  if (count || !publishDate || gift[VIDEOS[giftVideo].stage] !== "NOT_STARTED") return;
  const create = { userId, giftId, giftVideo, title: giftVideoTitle(gift, giftVideo), publishDate };
  await db.contentItem.upsert({ where: { giftId_giftVideo: { giftId, giftVideo } }, create, update: { publishDate } });
}

/** Pipeline -> Brand Gifting: call after a content item changes stage. */
export async function giftFromContent(item: ContentItem) {
  if (item.status !== "IDEA") {
    // A bundle carries every package unboxed in it along.
    await db.brandGift.updateMany({ where: { bundleId: item.id }, data: { unboxing: TO_VIDEO[item.status] } });
    if (item.status === "POSTED" && item.link) await db.brandGift.updateMany({ where: { bundleId: item.id, unboxingLink: null }, data: { unboxingLink: item.link } });
  }
  const gift = item.giftId && item.giftVideo ? await db.brandGift.findUnique({ where: { id: item.giftId } }) : null;
  if (gift) {
    const v = VIDEOS[item.giftVideo!];
    await db.brandGift.update({
      where: { id: gift.id },
      data: { [v.stage]: TO_VIDEO[item.status], [v.link]: gift[v.link] ?? (item.status === "POSTED" ? item.link : null) },
    });
  }
  await addVideosToFilm(item.userId);
}

/** Brand Gifting -> pipeline: call after a gift is saved, with how it was before (nothing for a new one). */
export async function contentFromGift(gift: BrandGift, before?: BrandGift) {
  for (const giftVideo of KINDS) {
    const v = VIDEOS[giftVideo];
    if (before && before.brand !== gift.brand) { // follow the new name, unless the video was given its own title
      await db.contentItem.updateMany({ where: { giftId: gift.id, giftVideo, title: giftVideoTitle(before, giftVideo) }, data: { title: giftVideoTitle(gift, giftVideo) } });
    }
    const stage = gift[v.stage];
    if (stage === (before?.[v.stage] ?? "NOT_STARTED")) continue;
    if (stage === "SKIPPED") { // not being made, so it leaves the pipeline, unless it's already out there
      await db.contentItem.deleteMany({ where: { giftId: gift.id, giftVideo, status: { not: "POSTED" } } });
      if (giftVideo === "UNBOXING" && gift.bundleId) await db.brandGift.update({ where: { id: gift.id }, data: { bundleId: null } });
      continue;
    }
    if (giftVideo === "UNBOXING" && gift.bundleId) { // the bundle is its video, unless it has to be filmed again
      if (stage === "NOT_STARTED") await db.brandGift.update({ where: { id: gift.id }, data: { bundleId: null } });
      continue;
    }
    const status = TO_CONTENT[stage];
    const where = { giftId_giftVideo: { giftId: gift.id, giftVideo } };
    const item = await db.contentItem.findUnique({ where });
    if (item) {
      if (TO_VIDEO[item.status] === stage) continue; // already there (Scheduled counts as edited)
      await db.contentItem.update({ where, data: { status, publishDate: postDate(status, item.publishDate), link: item.link ?? gift[v.link] } });
    } else if (status !== "IDEA") { // addVideosToFilm takes care of unfilmed ones
      const create = { userId: gift.userId, giftId: gift.id, giftVideo, title: giftVideoTitle(gift, giftVideo), status, publishDate: postDate(status, null), link: gift[v.link] };
      await db.contentItem.upsert({ where, create, update: { status } });
    }
  }
  await addVideosToFilm(gift.userId);
}

/** Marks one video filmed. A second tap finds it already recorded and leaves it alone. */
export async function recordVideo(gift: BrandGift, giftVideo: GiftVideo) {
  const { stage } = VIDEOS[giftVideo];
  if (gift[stage] !== "NOT_STARTED") return;
  await contentFromGift(await db.brandGift.update({ where: { id: gift.id }, data: { [stage]: "RECORDED" } }), gift);
}

/** Deletes a video she isn't going to make. The package stays, and so does its other video, which is next to film if it isn't yet. */
export async function skipVideo(gift: BrandGift, giftVideo: GiftVideo) {
  const { stage } = VIDEOS[giftVideo];
  if (isOver(gift[stage])) return;
  await contentFromGift(await db.brandGift.update({ where: { id: gift.id }, data: { [stage]: "SKIPPED" } }), gift);
}

/** Swaps a package's own unboxing for a bundle video that covers it, and lists the brand in the bundle's notes. */
export async function bundleUnboxing(item: ContentItem, bundle: ContentItem) {
  if (!item.giftId || item.giftVideo !== "UNBOXING" || bundle.giftId) return;
  const gift = await db.brandGift.findUnique({ where: { id: item.giftId } });
  if (!gift) return;
  const listed = (bundle.notes ?? "").split("\n").some((line) => line.trim() === gift.brand);
  await db.$transaction([
    db.brandGift.update({ where: { id: gift.id }, data: { bundleId: bundle.id, ...(bundle.status === "IDEA" ? {} : { unboxing: TO_VIDEO[bundle.status] }) } }),
    db.contentItem.delete({ where: { id: item.id } }),
    ...(listed ? [] : [db.contentItem.update({ where: { id: bundle.id }, data: { notes: [bundle.notes, gift.brand].filter(Boolean).join("\n") } })]),
  ]);
  await addVideosToFilm(item.userId);
}

/**
 * Deletes a piece of content (skipVideo is for gifted videos that won't be made at all). A video that wasn't posted still has to be filmed, so its package goes back to the
 * to-film list, and a gifted video keeps its number there instead of coming back as a new one.
 */
export async function removeContent(item: ContentItem) {
  if (item.status !== "POSTED") await db.brandGift.updateMany({ where: { bundleId: item.id }, data: { unboxing: "NOT_STARTED" } });
  if (item.giftId && item.giftVideo && item.status !== "POSTED") {
    const gift = await db.brandGift.update({ where: { id: item.giftId }, data: { [VIDEOS[item.giftVideo].stage]: "NOT_STARTED" } });
    await db.contentItem.update({
      where: { id: item.id },
      data: { title: giftVideoTitle(gift, item.giftVideo), status: "IDEA", publishDate: null, platform: null, link: null, notes: null, seriesId: null, postedTo: [] },
    });
  } else {
    await db.contentItem.delete({ where: { id: item.id } });
  }
  await addVideosToFilm(item.userId);
}
