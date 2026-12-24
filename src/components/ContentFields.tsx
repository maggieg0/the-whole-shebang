import type { ContentItem } from "@prisma/client";
import { CONTENT_STAGES } from "@/lib/content";
import { dateInput } from "@/lib/format";
import { Field } from "./ui";

const PLATFORMS = ["Instagram", "TikTok", "YouTube", "Pinterest", "Facebook", "LTK", "ShopMy", "Amazon Storefront", "Blog", "Newsletter", "All platforms"];

export function ContentFields({ item, compact, series }: { item?: ContentItem; compact?: boolean; series?: { id: string; title: string }[] }) {
  const span = (n: 2 | 6) => (compact ? "" : n === 2 ? "sm:col-span-2" : "sm:col-span-6");
  return (
    <div className={compact ? "grid gap-3" : "grid gap-3 sm:grid-cols-6"}>
      <Field label="Title / idea" className={span(6)}>
        <input className="input" name="title" required defaultValue={item?.title} placeholder="e.g. Day-in-my-life reel" />
      </Field>
      <Field label="Platform" className={span(2)}>
        <input className="input" name="platform" list="platforms" defaultValue={item?.platform ?? ""} />
      </Field>
      <Field label="Stage" className={span(2)}>
        <select className="input" name="status" defaultValue={item?.status ?? "IDEA"}>
          {CONTENT_STAGES.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}
        </select>
      </Field>
      <Field label="Post date" className={span(2)}>
        <input className="input" type="date" name="publishDate" defaultValue={dateInput(item?.publishDate)} />
      </Field>
      {!!series?.length && (
        <Field label="Series or project" className={span(6)}>
          <select className="input" name="seriesId" defaultValue={item?.seriesId ?? ""}>
            <option value="">None</option>
            {series.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </Field>
      )}
      <Field label="Link (draft or live post)" className={span(6)}>
        <input className="input" name="link" type="url" defaultValue={item?.link ?? ""} placeholder="https://" />
      </Field>
      <Field label="Notes, caption, hashtags" className={span(6)}>
        <textarea className="input" name="notes" rows={3} defaultValue={item?.notes ?? ""} />
      </Field>
    </div>
  );
}

/** Suggestions for the Platform box. Put one on any page that shows ContentFields. */
export function PlatformOptions() {
  return <datalist id="platforms">{PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>;
}
