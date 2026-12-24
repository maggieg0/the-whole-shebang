import type { ContentItem } from "@prisma/client";
import { deleteContent, moveContent, moveToBundle, updateContent } from "@/app/(app)/content/actions";
import { stagesFor } from "@/lib/content";
import { ContentFields } from "./ContentFields";

/** What opens when you tap a piece of content: move it along, or edit it. */
export function ContentEditor({ item, series, bundles, compact }: { item: ContentItem; series: { id: string; title: string }[]; bundles?: { id: string; title: string }[]; compact?: boolean }) {
  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3">
      <form className="flex flex-wrap gap-1">
        <input type="hidden" name="id" value={item.id} />
        {stagesFor(item).filter((c) => c.status !== item.status).map((c) => (
          <button key={c.status} formAction={moveContent.bind(null, c.status)} className="pill bg-champagne/60 hover:bg-champagne">
            Move to {c.label}
          </button>
        ))}
      </form>
      {item.giftVideo === "UNBOXING" && item.status !== "POSTED" && !!bundles?.length && (
        <form action={moveToBundle} className="flex gap-1">
          <input type="hidden" name="id" value={item.id} />
          <select className="input min-w-0 flex-1 py-1 text-xs" name="bundleId" required defaultValue="" aria-label="Bundle it was unboxed in">
            <option value="" disabled>Unboxed in a bundle?</option>
            {bundles.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </select>
          <button className="btn-soft shrink-0 py-1 text-xs">Move in</button>
        </form>
      )}
      {item.link && (
        <a href={item.link} target="_blank" rel="noreferrer" className="block truncate text-xs text-rosewood underline">
          {item.link}
        </a>
      )}
      <form action={updateContent} className="space-y-3">
        <input type="hidden" name="id" value={item.id} />
        <ContentFields item={item} compact={compact} series={series} />
        <div className="flex justify-between">
          <button className="btn">Save</button>
          <button formAction={deleteContent} className="btn-danger">Delete</button>
        </div>
      </form>
    </div>
  );
}
