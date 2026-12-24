import type { ContentItem } from "@prisma/client";
import { togglePostedTo } from "@/app/(app)/content/actions";
import { POST_TO } from "@/lib/content";

/** Check off each place a posted item has gone up. */
export function PostedChecklist({ item, wide }: { item: Pick<ContentItem, "id" | "postedTo">; wide?: boolean }) {
  return (
    <ul className={wide ? "flex flex-wrap gap-x-6 gap-y-1" : "space-y-0.5"}>
      {POST_TO.map((platform) => {
        const on = item.postedTo.includes(platform);
        return (
          <li key={platform}>
            <form action={togglePostedTo}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="platform" value={platform} />
              <input type="hidden" name="on" value={on ? "0" : "1"} />
              <button role="checkbox" aria-checked={on} className="group flex items-center gap-2 py-1 text-left text-sm">
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[10px] ${on ? "border-eucalyptus bg-eucalyptus text-white" : "border-oat group-hover:border-eucalyptus"}`}>{on ? "✓" : ""}</span>
                <span className={on ? "text-taupe line-through" : ""}>{platform}</span>
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
