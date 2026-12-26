import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { contentStage, numberedTitle } from "@/lib/content";
import { shortDate } from "@/lib/format";
import { loadSeries, seriesProgress } from "@/lib/series";
import { PlatformOptions } from "@/components/ContentFields";
import { SeriesFields } from "@/components/SeriesFields";
import { SeriesPills } from "@/components/SeriesOutline";
import { AddPanel, Empty, PageHeader } from "@/components/ui";
import { addSeries } from "./actions";

export const metadata = { title: "Series & Long-term Projects" };

/** Up to four lines, then "+3 more". */
function Peek({ title, lines, none }: { title: string; lines: { id: string; text: string; side?: string }[]; none: string }) {
  return (
    <div>
      <h3 className="label font-label">{title}</h3>
      {lines.length === 0 ? <p className="text-sm text-taupe">{none}</p> : (
        <ul className="space-y-1 text-sm">
          {lines.slice(0, 4).map((l) => (
            <li key={l.id} className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate">{l.text}</span>{l.side && <span className="shrink-0 text-xs text-mocha">{l.side}</span>}</li>
          ))}
          {lines.length > 4 && <li className="text-xs text-taupe">+{lines.length - 4} more</li>}
        </ul>
      )}
    </div>
  );
}

export default async function SeriesPage() {
  const user = await requireUser();
  const series = await loadSeries(user.id);

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Series & Long-term Projects" subtitle="The full plan for each one: ideas, what's done and what's left to prepare">
        <Link href="/content" className="btn-soft">Pipeline</Link>
      </PageHeader>
      <PlatformOptions />
      <AddPanel label="Start a series or project" open={series.length === 0}>
        <form action={addSeries} className="space-y-3">
          <SeriesFields />
          <button className="btn">Start it</button>
        </form>
      </AddPanel>

      {series.length === 0 ? <Empty>Nothing here yet. Name one above and you can add its ideas and prep next.</Empty> : (
        <div className="space-y-4">
          {series.map((s) => {
            const p = seriesProgress(s);
            return (
              <article key={s.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <SeriesPills s={s} />
                    <h2 className="mt-1.5 text-2xl font-medium leading-tight text-espresso"><Link href={`/content/series/${s.id}`} className="hover:text-rosewood">{s.title}</Link></h2>
                    <p className="text-xs text-taupe">{[s.cadence, s.platform, s.targetDate && `Target ${shortDate(s.targetDate)}`].filter(Boolean).join(" · ")}</p>
                  </div>
                  <Link href={`/content/series/${s.id}`} className="btn-soft">Open</Link>
                </div>
                {s.outline && <p className="mt-2 max-w-3xl text-sm text-mocha">{s.outline}</p>}
                <div className="mt-4 grid gap-5 border-t border-line pt-4 md:grid-cols-3">
                  <Peek title="Ideas & in the works" none="No ideas yet" lines={[...p.inWork, ...p.ideas].sort((a, b) => (a.number ?? 0) - (b.number ?? 0)).map((c) => ({ id: c.id, text: numberedTitle(c), side: contentStage(c.status).label }))} />
                  <Peek title="Left to prepare" none="Nothing left to prepare" lines={p.toPrepare.map((t) => ({ id: t.id, text: t.title, side: shortDate(t.dueDate) }))} />
                  <Peek title="Done so far" none="Nothing done yet" lines={[...p.posted.map((c) => ({ id: c.id, text: numberedTitle(c), side: "Posted" })), ...p.prepared.map((t) => ({ id: t.id, text: t.title }))]} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
