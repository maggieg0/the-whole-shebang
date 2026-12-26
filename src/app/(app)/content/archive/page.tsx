import Link from "next/link";
import type { ContentItem } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { inArchive } from "@/lib/content";
import { dateInput, longDate, monthLabel } from "@/lib/format";
import { ContentFields, PlatformOptions } from "@/components/ContentFields";
import { ContentNumber } from "@/components/ContentNumber";
import { PostedChecklist } from "@/components/PostedChecklist";
import { Empty, PageHeader } from "@/components/ui";
import { deleteContent, updateContent } from "../actions";

export const metadata = { title: "The Archive" };

/** Splits a date-sorted list into runs that share a label. */
function groupBy(items: ContentItem[], label: (i: ContentItem) => string) {
  const groups = new Map<string, ContentItem[]>();
  for (const i of items) groups.set(label(i), [...(groups.get(label(i)) ?? []), i]);
  return [...groups];
}

export default async function ArchivePage() {
  const user = await requireUser();
  const posted = await db.contentItem.findMany({
    where: { userId: user.id, status: "POSTED" },
    orderBy: [{ publishDate: { sort: "asc", nulls: "last" } }, { number: "asc" }],
  });
  const items = posted.filter(inArchive);
  const seriesNames = await db.series.findMany({ where: { userId: user.id }, select: { id: true, title: true }, orderBy: { title: "asc" } });

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="The Archive" subtitle={`Posted everywhere, by date · ${items.length} so far`}>
        <Link href="/content" className="btn-soft">Pipeline</Link>
      </PageHeader>
      <PlatformOptions />
      {items.length === 0 ? <Empty>Nothing here yet. Once a posted item is checked off on every platform, it moves here.</Empty> : (
        <div className="space-y-8">
          {groupBy(items, (i) => (i.publishDate ? monthLabel(i.publishDate) : "No date")).map(([month, inMonth]) => (
            <section key={month}>
              <h2 className="serif mb-3 flex items-baseline justify-between text-2xl font-medium text-espresso">
                {month} <span className="num text-xs text-mocha">{inMonth.length} posted</span>
              </h2>
              <div className="space-y-3">
                {groupBy(inMonth, (i) => dateInput(i.publishDate)).map(([day, list]) => (
                  <div key={day} className="card p-4">
                    <h3 className="mb-1 flex items-baseline justify-between text-lg font-medium text-espresso">
                      {list[0].publishDate ? longDate(list[0].publishDate) : "Add a date to file these"} <span className="num text-xs text-mocha">{list.length} posted</span>
                    </h3>
                    <ul className="divide-y divide-line">
                      {list.map((item) => (
                        <li key={item.id} className="py-2">
                          <details>
                            <summary className="cursor-pointer list-none text-sm font-medium"><ContentNumber n={item.number} />{item.title}</summary>
                            <div className="mt-3 space-y-3 rounded-xl bg-linen p-3">
                              <p className="text-xs text-mocha">Uncheck a platform to send this back to the pipeline.</p>
                              <PostedChecklist item={item} wide />
                              <form action={updateContent} className="space-y-3">
                                <input type="hidden" name="id" value={item.id} />
                                <ContentFields item={item} series={seriesNames} />
                                <div className="flex justify-between">
                                  <button className="btn">Save</button>
                                  <button formAction={deleteContent} className="btn-danger">Delete</button>
                                </div>
                              </form>
                            </div>
                          </details>
                          {item.link && <a href={item.link} target="_blank" rel="noreferrer" className="block truncate text-xs text-rosewood underline">{item.link}</a>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
