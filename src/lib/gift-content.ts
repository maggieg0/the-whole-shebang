import "server-only";
import type { BrandGift, ContentItem, ContentStatus, GiftVideo, Prisma, VideoStage } from "@prisma/client";
import { db } from "./db";
import { postDate } from "./content";

// Each gifted package has two videos, and each shows in two places: its card in Brand Gifting and the content pipeline.
// These keep the two in step, so a video only has to be marked once.

const VIDEOS = {
  UNBOXING: { stage: "unboxing", link: "unboxingLink", title: "unboxing video" },
  USING: { stage: "usingVideo", link: "usingLink", title: "using / wearing video" },
} as const;
const KINDS = Object.keys(VIDEOS) as GiftVideo[];

const TO_VIDEO: Record<ContentStatus, VideoStage> = { IDEA: "NOT_STARTED", VIDEOED: "RECORDED", READY: "EDITED", SCHEDULED: "EDITED", POSTED: "POSTED" };
const TO_CONTENT: Record<VideoStage, ContentStatus> = { NOT_STARTED: "IDEA", RECORDED: "VIDEOED", EDITED: "READY", POSTED: "POSTED" };

/** Delivered packages with a video still to film. */
export const giftsToFilm = (userId: string) =>
  ({ userId, stage: "DELIVERED", OR: [{ unboxing: "NOT_STARTED" }, { usingVideo: "NOT_STARTED" }] }) satisfies Prisma.BrandGiftWhereInput;

/** The one to film next: the unboxing first, then the using / wearing video once that's recorded. */
export const nextToFilm = (g: Pick<BrandGift, "unboxing">): GiftVideo => (g.unboxing === "NOT_STARTED" ? "UNBOXING" : "USING");

/** Pipeline -> Brand Gifting: call after a content item changes stage. */
export async function giftFromContent(item: ContentItem) {
  if (!item.giftId || !item.giftVideo) return;
  const v = VIDEOS[item.giftVideo];
  const gift = await db.brandGift.findUnique({ where: { id: item.giftId } });
  if (!gift) return;
  await db.brandGift.update({
    where: { id: gift.id },
    data: { [v.stage]: TO_VIDEO[item.status], [v.link]: gift[v.link] ?? (item.status === "POSTED" ? item.link : null) },
  });
}

/** Brand Gifting -> pipeline: call after a gift is saved, with how it was before (nothing for a new one). */
export async function contentFromGift(gift: BrandGift, before?: BrandGift) {
  for (const giftVideo of KINDS) {
    const v = VIDEOS[giftVideo];
    const stage = gift[v.stage];
    if (stage === (before?.[v.stage] ?? "NOT_STARTED")) continue;
    const status = TO_CONTENT[stage];
    const where = { giftId_giftVideo: { giftId: gift.id, giftVideo } };
    const item = await db.contentItem.findUnique({ where });
    if (item) {
      if (TO_VIDEO[item.status] === stage) continue; // already there (Scheduled counts as edited)
      await db.contentItem.update({ where, data: { status, publishDate: postDate(status, item.publishDate), link: item.link ?? gift[v.link] } });
    } else if (status !== "IDEA") { // unfilmed ones are listed straight from the gift
      const create = { userId: gift.userId, giftId: gift.id, giftVideo, title: `${gift.brand} ${v.title}`, status, publishDate: postDate(status, null), link: gift[v.link] };
      await db.contentItem.upsert({ where, create, update: { status } });
    }
  }
}

/** Marks one video filmed. A second tap finds it already recorded and leaves it alone. */
export async function recordVideo(gift: BrandGift, giftVideo: GiftVideo) {
  const { stage } = VIDEOS[giftVideo];
  if (gift[stage] !== "NOT_STARTED") return;
  await contentFromGift(await db.brandGift.update({ where: { id: gift.id }, data: { [stage]: "RECORDED" } }), gift);
}

/** A deleted video that wasn't posted still has to be filmed, so its package goes back to the to-film list. */
export async function unfilm(item: ContentItem) {
  if (!item.giftId || !item.giftVideo || item.status === "POSTED") return;
  await db.brandGift.update({ where: { id: item.giftId }, data: { [VIDEOS[item.giftVideo].stage]: "NOT_STARTED" } });
}
