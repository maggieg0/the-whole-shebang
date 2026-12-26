import type { ContentItem, ContentStatus, GiftVideo } from "@prisma/client";
import { inArchive } from "./content";
import { dateInput } from "./format";

/** How the calendar tells the server what to move: a piece of content, or a gifted package's video. */
export type BoardRef = { id: string } | { giftId: string; video: GiftVideo };

/** One thing on the content calendar, or waiting beside it. */
export type BoardItem = {
  key: string;
  contentId: string | null; // opens its popup on the pipeline
  ref: BoardRef;
  title: string;
  number: number | null; // a gifted video gets its number once it joins the pipeline
  platform: string | null;
  status: ContentStatus;
  gifted: boolean;
  date: string | null; // YYYY-MM-DD
  postBy: string | null; // a gifted package's deadline
  archived: boolean;
};

// A gifted video keeps the same key before and after it has a content item, so placing it doesn't look like a new thing.
export const giftKey = (giftId: string, video: GiftVideo) => `${giftId}:${video}`;

export function toBoardItem(item: ContentItem & { gift: { postBy: Date | null } | null }): BoardItem {
  const gift = item.giftId && item.giftVideo ? { giftId: item.giftId, video: item.giftVideo } : null;
  return {
    key: gift ? giftKey(gift.giftId, gift.video) : item.id,
    contentId: item.id,
    ref: gift ?? { id: item.id },
    title: item.title,
    number: item.number,
    platform: item.platform,
    status: item.status,
    gifted: !!gift,
    date: dateInput(item.publishDate) || null,
    postBy: dateInput(item.gift?.postBy) || null,
    archived: inArchive(item),
  };
}
