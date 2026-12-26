import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { giftKey, toBoardItem, type BoardItem } from "@/lib/content-board";
import { giftVideosToPlan } from "@/lib/gift-content";
import { dateInput, parseDate, startOfMonth, today } from "@/lib/format";
import { ContentBoard } from "@/components/ContentBoard";

export const metadata = { title: "Content Calendar" };

export default async function ContentCalendar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const t = today();
  const month = startOfMonth(parseDate((await searchParams).m ?? null) ?? t);
  const [content, giftVideos] = await Promise.all([
    db.contentItem.findMany({
      // An unfilmed gifted video without a day is listed from its package instead.
      where: { userId: user.id, NOT: [{ publishDate: null, status: "POSTED" }, { publishDate: null, status: "IDEA", giftId: { not: null } }] },
      include: { gift: { select: { postBy: true } } },
      orderBy: { number: "asc" },
    }),
    giftVideosToPlan(user.id),
  ]);
  // A using / wearing video that hasn't joined the pipeline yet opens its package's unboxing there.
  const toPlan: BoardItem[] = giftVideos.map(({ gift, video, title, item }) => ({
    key: giftKey(gift.id, video), ref: { giftId: gift.id, video }, title, number: item?.number ?? null, contentId: (item ?? gift.content[0])?.id ?? null, platform: null, status: "IDEA",
    gifted: true, date: null, postBy: dateInput(gift.postBy) || null, archived: false,
  }));

  // In number order, on every day and in the lists beside the calendar.
  const items = [...content.map(toBoardItem), ...toPlan].sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity));

  return <ContentBoard items={items} today={dateInput(t)} startMonth={dateInput(month)} />;
}
