import Link from "next/link";
import type { ContentItem } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CONTENT_STAGES, inArchive, POST_TO } from "@/lib/content";
import { shortDate } from "@/lib/format";
import { PostedChecklist } from "@/components/PostedChecklist";
import { ContentFields, PlatformOptions } from "@/components/ContentFields";
import { AddPanel, PageHeader } from "@/components/ui";
import { addContent, deleteContent, moveContent, updateContent } from "./actions";

export const metadata = { title: "Content" };

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ posted?: string }> }) {
  const user = await requireUser();
  const items = await db.contentItem.findMany({
    where: { userId: user.id },
    orderBy: [{ publishDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  });

  const archived = items.filter(inArchive).length;
  const { posted } = await searchParams;
  const justPosted = items.find((i) => i.id === posted && i.status === "POSTED");
  const checked = (i: ContentItem) => POST_TO.filter((p) => i.postedTo.includes(p)).length;

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Content Ideas & Pipeline" subtitle="Move ideas along until they're posted everywhere">
        <Link href="/content/archive" className="btn-soft">The Archive{archived ? ` · ${archived}` : ""}</Link>
      </PageHeader>
      <PlatformOptions />
      {justPosted && (
        <section className="card mb-5 p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="serif text-xl font-medium text-espresso">{inArchive(justPosted) ? "Posted everywhere" : "Where is it posted?"}</h2>
              <p className="text-sm text-mocha">{justPosted.title} · {checked(justPosted)} of {POST_TO.length} checked off{inArchive(justPosted) && <> · <Link href="/content/archive" className="link">now in The Archive</Link></>}</p>
            </div>
            <Link href="/content" className="btn-soft shrink-0">Close</Link>
          </div>
          <PostedChecklist item={justPosted} wide />
        </section>
      )}
      <AddPanel label="Add content" open={items.length === 0}>
        <form action={addContent} className="space-y-3">
          <ContentFields />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {CONTENT_STAGES.map((col) => {
          const list = items.filter((i) => i.status === col.status && !inArchive(i));
          return (
            <section key={col.status} className="w-64 shrink-0 snap-start rounded-2xl bg-champagne/40 p-2 lg:w-auto">
              <h2 className="mb-2 flex justify-between px-2 pt-1 text-xs font-semibold text-mocha">
                {col.label} <span className="text-taupe">{list.length}</span>
              </h2>
              <div className="space-y-2">
                {list.map((item) => (
                  <div key={item.id} className="card p-3">
                  <details>
                    <summary className="cursor-pointer list-none">
                      <div className="text-sm font-medium">{item.title}</div>
                      <div className="mt-1 flex flex-wrap gap-1 text-xs text-mocha">
                        {item.platform && <span className="pill bg-blush text-burgundy">{item.platform}</span>}
                        {item.publishDate && <span>{shortDate(item.publishDate)}</span>}
                      </div>
                    </summary>
                    <div className="mt-3 space-y-3 border-t border-line pt-3">
                      <form className="flex flex-wrap gap-1">
                        <input type="hidden" name="id" value={item.id} />
                        {CONTENT_STAGES.filter((c) => c.status !== item.status).map((c) => (
                          <button key={c.status} formAction={moveContent.bind(null, c.status)} className="pill bg-champagne/60 hover:bg-champagne">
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
                  {item.status === "POSTED" && (
                    <div className="mt-2 border-t border-line pt-2">
                      <div className="mb-1 text-xs text-mocha">Posted to {checked(item)} of {POST_TO.length}</div>
                      <PostedChecklist item={item} />
                    </div>
                  )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
