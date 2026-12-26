import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CONTENT_STAGES, numberedTitle } from "@/lib/content";
import { shortDate } from "@/lib/format";
import { loadOneSeries, SERIES_KIND, seriesProgress, seriesStatus } from "@/lib/series";
import { ContentEditor } from "@/components/ContentEditor";
import { ContentNumber } from "@/components/ContentNumber";
import { PlatformOptions } from "@/components/ContentFields";
import { Files } from "@/components/Files";
import { QuickAddTask } from "@/components/QuickAddTask";
import { SeriesFields } from "@/components/SeriesFields";
import { TaskRow } from "@/components/TaskRow";
import { Card, Kpi, PageHeader } from "@/components/ui";
import { addSeriesIdeas, deleteSeries, linkContent, saveSeriesNotes, updateSeries } from "../actions";

export const metadata = { title: "Series & Long-term Projects" };

export default async function SeriesDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const s = await loadOneSeries(user.id, (await params).id);
  if (!s) notFound();
  const [names, loose] = await Promise.all([
    db.series.findMany({ where: { userId: user.id }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
    db.contentItem.findMany({ where: { userId: user.id, seriesId: null }, select: { id: true, title: true, number: true }, orderBy: { number: "asc" } }),
  ]);
  const p = seriesProgress(s);
  const facts = [["Goal", s.goal], ["How often / how many", s.cadence], ["Platform", s.platform], ["Started", shortDate(s.startDate)], ["Target", shortDate(s.targetDate)]].filter(([, v]) => v);

  return (
    <>
      <PageHeader eyebrow={`${SERIES_KIND[s.kind]} · ${seriesStatus(s.status).label}`} title={s.title} subtitle={s.outline ?? undefined}>
        <Link href="/content/series" className="btn-soft">All series & projects</Link>
      </PageHeader>
      <PlatformOptions />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Ideas" value={String(p.ideas.length)} />
        <Kpi label="In the works" value={String(p.inWork.length)} />
        <Kpi label="Posted" value={`${p.posted.length} of ${s.content.length}`} tone={p.posted.length ? "good" : undefined} />
        <Kpi label="Prep done" value={`${p.prepared.length} of ${s.tasks.length}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card title="What we need to prepare">
            {p.toPrepare.length === 0 ? <p className="mb-3 text-sm text-mocha">Nothing left to prepare. Add the next thing below.</p> : (
              <ul className="-mx-4 mb-3 divide-y divide-line border-b border-line">{p.toPrepare.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
            )}
            <QuickAddTask area="CONSUMER" seriesId={s.id} placeholder="e.g. Order the backdrop" />
            <p className="mt-2 text-xs text-taupe">These also show in Creator To-dos, and on My Day when they&apos;re due.</p>
          </Card>

          <Card title="Ideas & content">
            {CONTENT_STAGES.filter((stage) => stage.status !== "POSTED").map((stage) => {
              const list = s.content.filter((c) => c.status === stage.status);
              return list.length > 0 && (
                <div key={stage.status} className="mb-4">
                  <span className={`pill ${stage.tone}`}>{stage.label} · {list.length}</span>
                  <ul className="mt-1 divide-y divide-line">
                    {list.map((item) => (
                      <li key={item.id} className="py-2">
                        <details>
                          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 text-sm">
                            <span><ContentNumber n={item.number} />{item.title}</span>
                            {item.publishDate && <span className="shrink-0 text-xs text-mocha">{shortDate(item.publishDate)}</span>}
                          </summary>
                          <ContentEditor item={item} series={names} />
                        </details>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <form action={addSeriesIdeas} className="space-y-2">
              <input type="hidden" name="seriesId" value={s.id} />
              <textarea className="input" name="ideas" rows={3} required aria-label="New ideas" placeholder={"Add ideas, one per line\nPart 1: the closet clean-out\nPart 2: building the capsule"} />
              <button className="btn">Add ideas</button>
              <p className="text-xs text-taupe">Each one also goes in the pipeline under Ideas. Tap one to move it along.</p>
            </form>
            {loose.length > 0 && (
              <form action={linkContent} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                <input type="hidden" name="seriesId" value={s.id} />
                <select className="input min-w-0 flex-1" name="contentId" required defaultValue="" aria-label="Something already in the pipeline">
                  <option value="" disabled>Bring in something already in the pipeline…</option>
                  {loose.map((c) => <option key={c.id} value={c.id}>{numberedTitle(c)}</option>)}
                </select>
                <button className="btn-soft">Bring it in</button>
              </form>
            )}
          </Card>

          <Card title="What we've done">
            {p.posted.length + p.prepared.length === 0 ? <p className="text-sm text-mocha">Finished prep and posted content will collect here.</p> : (
              <>
                {p.posted.length > 0 && (
                  <ul className="divide-y divide-line">
                    {p.posted.map((item) => (
                      <li key={item.id} className="py-2">
                        <details>
                          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 text-sm">
                            <span><ContentNumber n={item.number} />{item.title}</span>
                            <span className="shrink-0 text-xs text-mocha">Posted {shortDate(item.publishDate)}</span>
                          </summary>
                          <ContentEditor item={item} series={names} />
                        </details>
                      </li>
                    ))}
                  </ul>
                )}
                {p.prepared.length > 0 && <ul className="-mx-4 divide-y divide-line">{p.prepared.map((t) => <TaskRow key={t.id} task={t} />)}</ul>}
              </>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {(facts.length > 0 || s.link) && (
            <Card title="The plan">
              <dl className="space-y-2 text-sm">
                {facts.map(([label, v]) => <div key={label}><dt className="label mb-0">{label}</dt><dd>{v}</dd></div>)}
                {s.link && <div><dt className="label mb-0">Link</dt><dd><a className="link block truncate" href={s.link} target="_blank" rel="noreferrer">{s.link.replace(/^https?:\/\/(www\.)?/, "")}</a></dd></div>}
              </dl>
            </Card>
          )}
          <Card title="Notes & brainstorm">
            <form action={saveSeriesNotes} className="space-y-2">
              <input type="hidden" name="id" value={s.id} />
              <textarea className="input" name="notes" rows={10} defaultValue={s.notes ?? ""} aria-label="Notes and brainstorm" placeholder="Hooks, shot list, outfits, props, people, budget, anything" />
              <button className="btn">Save notes</button>
            </form>
          </Card>
          <Card title="Files"><Files kind="series" ownerId={s.id} /></Card>
          <details className="card p-4">
            <summary className="cursor-pointer text-sm font-medium text-rosewood">Edit details</summary>
            <form key={`${s.kind}-${s.status}`} action={updateSeries} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={s.id} />
              <SeriesFields s={s} />
              <button className="btn">Save</button>
            </form>
            <form action={deleteSeries} className="mt-4 border-t border-line pt-3">
              <input type="hidden" name="id" value={s.id} />
              <button className="btn-danger">Delete this {s.kind === "PROJECT" ? "project" : "series"}</button>
              <p className="mt-1 text-xs text-taupe">Removes its prep to-dos, notes and files. Its content stays in the pipeline.</p>
            </form>
          </details>
        </div>
      </div>
    </>
  );
}
