import type { ContentItem } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dateInput, shortDate } from "@/lib/format";
import { AddPanel, Field, PageHeader } from "@/components/ui";
import { addContent, deleteContent, moveContent, updateContent } from "./actions";

export const metadata = { title: "Content" };

const COLUMNS = [
  { status: "IDEA", label: "Ideas" },
  { status: "DRAFTING", label: "Drafting" },
  { status: "READY", label: "Ready" },
  { status: "SCHEDULED", label: "Scheduled" },
  { status: "POSTED", label: "Posted" },
] as const;

const PLATFORMS = ["Instagram", "TikTok", "YouTube", "Pinterest", "Facebook", "LTK", "ShopMy", "Amazon Storefront", "Blog", "Newsletter", "All platforms"];

function ContentFields({ item, compact }: { item?: ContentItem; compact?: boolean }) {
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
          {COLUMNS.map((c) => <option key={c.status} value={c.status}>{c.label}</option>)}
        </select>
      </Field>
      <Field label="Post date" className={span(2)}>
        <input className="input" type="date" name="publishDate" defaultValue={dateInput(item?.publishDate)} />
      </Field>
      <Field label="Link (draft or live post)" className={span(6)}>
        <input className="input" name="link" type="url" defaultValue={item?.link ?? ""} placeholder="https://" />
      </Field>
      <Field label="Notes, caption, hashtags" className={span(6)}>
        <textarea className="input" name="notes" rows={3} defaultValue={item?.notes ?? ""} />
      </Field>
    </div>
  );
}

export default async function ContentPage() {
  const user = await requireUser();
  const items = await db.contentItem.findMany({
    where: { userId: user.id },
    orderBy: [{ publishDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  });

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Content Ideas & Pipeline" subtitle="Move ideas along until they're posted" />
      <datalist id="platforms">{PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>
      <AddPanel label="Add content" open={items.length === 0}>
        <form action={addContent} className="space-y-3">
          <ContentFields />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {COLUMNS.map((col) => {
          const list = items.filter((i) => i.status === col.status);
          return (
            <section key={col.status} className="w-64 shrink-0 snap-start rounded-2xl bg-champagne/40 p-2 lg:w-auto">
              <h2 className="mb-2 flex justify-between px-2 pt-1 text-xs font-semibold text-mocha">
                {col.label} <span className="text-taupe">{list.length}</span>
              </h2>
              <div className="space-y-2">
                {list.map((item) => (
                  <details key={item.id} className="card p-3">
                    <summary className="cursor-pointer list-none">
                      <div className="text-sm font-medium">{item.title}</div>
                      <div className="mt-1 flex flex-wrap gap-1 text-xs text-mocha">
                        {item.platform && <span className="pill bg-blush text-burgundy">{item.platform}</span>}
                        {item.publishDate && <span>{shortDate(item.publishDate)}</span>}
                      </div>
                    </summary>
                    <div className="mt-3 space-y-3 border-t border-line pt-3">
                      <form action={moveContent} className="flex flex-wrap gap-1">
                        <input type="hidden" name="id" value={item.id} />
                        {COLUMNS.filter((c) => c.status !== item.status).map((c) => (
                          <button key={c.status} name="status" value={c.status} className="pill bg-champagne/60 hover:bg-champagne">
                            Move to {c.label}
                          </button>
                        ))}
                      </form>
                      {item.link && (
                        <a href={item.link} target="_blank" rel="noreferrer" className="block truncate text-xs text-rosewood underline">
                          {item.link}
                        </a>
                      )}
                      <form action={updateContent} className="space-y-3">
                        <input type="hidden" name="id" value={item.id} />
                        <ContentFields item={item} compact />
                        <div className="flex justify-between">
                          <button className="btn">Save</button>
                          <button formAction={deleteContent} className="btn-danger">Delete</button>
                        </div>
                      </form>
                    </div>
                  </details>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
