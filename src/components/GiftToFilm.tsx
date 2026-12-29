import type { BrandGift, ContentItem } from "@prisma/client";
import { markGiftVideoed } from "@/app/(app)/content/actions";
import { nextToFilm } from "@/lib/gift-content";
import { afterDeleting } from "@/lib/brandgifts";
import { shortDate, today } from "@/lib/format";
import { ContentNumber } from "./ContentNumber";
import { OpenItem } from "./ContentPopup";
import { DeleteGiftVideo } from "./DeleteGiftVideo";

/** A delivered package and the video of it to film next. Tap it for the full details. */
export function GiftToFilm({ gift: g }: { gift: BrandGift & { item?: Pick<ContentItem, "id" | "number" | "publishDate"> } }) {
  const video = nextToFilm(g);
  const planned = g.item?.publishDate;
  const late = g.postBy && g.postBy < today();
  const details = (
    <>
      <span className="block text-sm font-medium"><ContentNumber n={g.item?.number} />{g.brand}</span>
      <span className={`pill mt-1 ${video === "UNBOXING" ? "bg-blush text-burgundy" : "bg-mist text-olive"}`}>{video === "UNBOXING" ? "Unboxing video" : "Using / wearing video"}</span>
      {g.items && <span className="mt-1 line-clamp-2 text-xs text-mocha">{g.items}</span>}
      <span className="mt-1 block text-xs text-taupe">
        {g.deliveredDate ? `Delivered ${shortDate(g.deliveredDate)}` : "Delivered"}
        {g.postBy && <span className={late ? "text-burgundy" : ""}> · {late ? "Overdue, post by" : "Post by"} {shortDate(g.postBy)}</span>}
      </span>
      {planned && <span className="mt-1 block text-xs text-mocha">Penciled in for {shortDate(planned)}</span>}
    </>
  );
  return (
    <div className="card p-3">
      {g.item ? <OpenItem id={g.item.id}>{details}</OpenItem> : details}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <form action={markGiftVideoed}>
          <input type="hidden" name="giftId" value={g.id} />
          <input type="hidden" name="video" value={video} />
          <button className="btn-soft py-1 text-xs">Mark videoed</button>
        </form>
        <DeleteGiftVideo key={video} giftId={g.id} video={video} then={afterDeleting(g, video)} />
      </div>
    </div>
  );
}
