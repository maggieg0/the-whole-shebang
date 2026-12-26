import Link from "next/link";
import type { BrandGift, ContentItem } from "@prisma/client";
import { markGiftVideoed } from "@/app/(app)/content/actions";
import { nextToFilm } from "@/lib/gift-content";
import { ContentNumber } from "./ContentNumber";
import { shortDate, today } from "@/lib/format";

/** A delivered package and the video of it to film next. */
export function GiftToFilm({ gift: g }: { gift: BrandGift & { number: number | null; content: Pick<ContentItem, "giftVideo" | "publishDate">[] } }) {
  const video = nextToFilm(g);
  const planned = g.content.find((c) => c.giftVideo === video)?.publishDate;
  const late = g.postBy && g.postBy < today();
  return (
    <div className="card p-3">
      <Link href={`/brand-gifts?v=all&q=${encodeURIComponent(g.brand)}`} className="block text-sm font-medium hover:text-rosewood"><ContentNumber n={g.number} />{g.brand}</Link>
      <span className={`pill mt-1 ${video === "UNBOXING" ? "bg-blush text-burgundy" : "bg-mist text-olive"}`}>{video === "UNBOXING" ? "Unboxing video" : "Using / wearing video"}</span>
      {g.items && <p className="mt-1 line-clamp-2 text-xs text-mocha">{g.items}</p>}
      <p className="mt-1 text-xs text-taupe">
        {g.deliveredDate ? `Delivered ${shortDate(g.deliveredDate)}` : "Delivered"}
        {g.postBy && <span className={late ? "text-burgundy" : ""}> · {late ? "Overdue, post by" : "Post by"} {shortDate(g.postBy)}</span>}
      </p>
      {planned && <p className="mt-1 text-xs text-mocha">Penciled in for {shortDate(planned)}</p>}
      <form action={markGiftVideoed} className="mt-2">
        <input type="hidden" name="giftId" value={g.id} />
        <input type="hidden" name="video" value={video} />
        <button className="btn-soft py-1 text-xs">Mark videoed</button>
      </form>
    </div>
  );
}
