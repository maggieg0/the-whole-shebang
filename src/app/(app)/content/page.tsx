import Link from "next/link";
import type { ContentItem, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CONTENT_STAGES, GIFTED_LABEL, inArchive, isIdea, numberedTitle, POST_TO } from "@/lib/content";
import { shortDate } from "@/lib/format";
import { giftsToFilm, nextToFilm } from "@/lib/gift-content";
import { loadSeries } from "@/lib/series";
import { PostedChecklist } from "@/components/PostedChecklist";
import { ContentNumber } from "@/components/ContentNumber";
import { ContentEditor } from "@/components/ContentEditor";
import { GiftToFilm } from "@/components/GiftToFilm";
import { ContentFields, PlatformOptions } from "@/components/ContentFields";
import { SeriesOutline } from "@/components/SeriesOutline";
import { AddPanel, PageHeader } from "@/components/ui";
import { addContent } from "./actions";

export const metadata = { title: "Content" };

type PipelineItem = Prisma.ContentItemGetPayload<{ include: { gift: { select: { postBy: true } } } }>;

/** One stage of the pipeline. Every stage stops at the same height and scrolls inside. The roomy ones on top lay cards two across. */
function Column({ label, count, className = "", roomy, empty, children }: { label: string; count: number; className?: string; roomy?: boolean; empty?: string; children: React.ReactNode }) {
  return (
    <section className={`min-w-0 rounded-2xl bg-champagne/40 p-2 ${className}`}>
      <h2 className="mb-2 flex justify-between px-2 pt-1 text-xs font-semibold text-mocha">
        {label} <span className="text-taupe">{count}</span>
      </h2>
      {count === 0 && empty ? <p className="px-2 pb-2 text-xs text-taupe">{empty}</p> : (
        <div className={`max-h-96 overflow-y-auto lg:max-h-[32rem] ${roomy ? "grid items-start gap-2 sm:grid-cols-2" : "space-y-2"}`}>{children}</div>
      )}
    </section>
  );
}

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ posted?: string }> }) {
  const user = await requireUser();
  const [items, gifts, series] = await Promise.all([
    db.contentItem.findMany({
      where: { userId: user.id },
      include: { gift: { select: { postBy: true } } },
      orderBy: { number: "asc" },
    }),
    db.brandGift.findMany({
      where: giftsToFilm(user.id),
      include: { content: { select: { giftVideo: true, publishDate: true, number: true } } },
    }),
    loadSeries(user.id),
  ]);
  const toFilm = gifts.map((g) => ({ ...g, number: g.content.find((c) => c.giftVideo === nextToFilm(g))?.number ?? null })).sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity));
  const seriesNames = series.map((s) => ({ id: s.id, title: s.title }));

  const bundles = items.filter((i) => !i.giftId && i.status !== "POSTED" && /bundle/i.test(i.title)).map((i) => ({ id: i.id, title: numberedTitle(i) }));
  const ideas = items.filter(isIdea);
  const archived = items.filter(inArchive).length;
  const { posted } = await searchParams;
  const justPosted = items.find((i) => i.id === posted && i.status === "POSTED");
  const checked = (i: ContentItem) => POST_TO.filter((p) => i.postedTo.includes(p)).length;

  const card = (item: PipelineItem) => (
    <div key={item.id} className="card p-3">
      <details>
        <summary className="cursor-pointer list-none">
          <div className="text-sm font-medium"><ContentNumber n={item.number} />{item.title}</div>
          <div className="mt-1 flex flex-wrap gap-1 text-xs text-mocha">
            {item.giftId && <span className="pill bg-champagne text-mocha">Gifted</span>}
            {item.platform && <span className="pill bg-blush text-burgundy">{item.platform}</span>}
            {item.seriesId && <span className="pill bg-mist text-olive">{seriesNames.find((s) => s.id === item.seriesId)?.title}</span>}
            {item.publishDate && <span>{shortDate(item.publishDate)}</span>}
            {item.gift?.postBy && item.status !== "POSTED" && <span>Post by {shortDate(item.gift.postBy)}</span>}
          </div>
        </summary>
        <ContentEditor item={item} series={seriesNames} bundles={bundles} compact />
      </details>
      {item.status === "POSTED" && (
        <div className="mt-2 border-t border-line pt-2">
          <div className="mb-1 text-xs text-mocha">Posted to {checked(item)} of {POST_TO.length}</div>
          <PostedChecklist item={item} />
        </div>
      )}
    </div>
  );

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Content Ideas & Pipeline" subtitle="Move ideas along until they're posted everywhere">
        <div className="flex gap-2">
          <Link href="/content/calendar" className="btn-soft">Plan on the calendar</Link>
          <Link href="/content/archive" className="btn-soft">The Archive{archived ? ` · ${archived}` : ""}</Link>
        </div>
      </PageHeader>
      <PlatformOptions />
      {justPosted && (
        <section className="card mb-5 p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="serif text-xl font-medium text-espresso">{inArchive(justPosted) ? "Posted everywhere" : "Where is it posted?"}</h2>
              <p className="text-sm text-mocha"><ContentNumber n={justPosted.number} />{justPosted.title} · {checked(justPosted)} of {POST_TO.length} checked off{inArchive(justPosted) && <> · <Link href="/content/archive" className="link">now in The Archive</Link></>}</p>
            </div>
            <Link href="/content" className="btn-soft shrink-0">Close</Link>
          </div>
          <PostedChecklist item={justPosted} wide />
        </section>
      )}
      <AddPanel label="Add content" open={items.length === 0}>
        <form action={addContent} className="space-y-3">
          <ContentFields series={seriesNames} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      <div className="mb-3 grid gap-3 lg:grid-cols-2">
        <Column label="Ideas" count={ideas.length} roomy empty="No ideas waiting. Add one above.">{ideas.map(card)}</Column>
        <Column label={GIFTED_LABEL} count={gifts.length} roomy empty="Nothing to film. A package shows up here once it's marked delivered in Brand Gifting.">
          {toFilm.map((g) => <GiftToFilm key={g.id} gift={g} />)}
        </Column>
      </div>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
        {CONTENT_STAGES.filter((col) => col.status !== "IDEA").map((col) => {
          const list = items.filter((i) => i.status === col.status && !inArchive(i));
          return <Column key={col.status} label={col.label} count={list.length} className="w-64 shrink-0 snap-start lg:w-auto">{list.map(card)}</Column>;
        })}
      </div>

      <SeriesOutline series={series} />
    </>
  );
}
