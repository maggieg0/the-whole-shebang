import Link from "next/link";
import { shortDate } from "@/lib/format";
import { SERIES_KIND, seriesProgress, seriesStatus, type FullSeries } from "@/lib/series";

export function SeriesPills({ s }: { s: FullSeries }) {
  const status = seriesStatus(s.status);
  return (
    <span className="flex flex-wrap gap-1">
      <span className="pill bg-blush text-burgundy">{SERIES_KIND[s.kind]}</span>
      <span className={`pill ${status.tone}`}>{status.label}</span>
    </span>
  );
}

/** The short version of each series and project, shown under the pipeline. The full plan is one tap away. */
export function SeriesOutline({ series }: { series: FullSeries[] }) {
  const current = series.filter((s) => s.status !== "DONE");
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="serif text-2xl font-medium text-espresso">Series & Long-term Projects</h2>
        <Link href="/content/series" className="btn-soft">{series.length ? "See all the details" : "Start one"}</Link>
      </div>
      {current.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-oat p-6 text-center text-sm text-mocha">Nothing in the works yet. Bigger ideas that take more than one post go here.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {current.map((s) => {
            const p = seriesProgress(s);
            return (
              <Link key={s.id} href={`/content/series/${s.id}`} className="card block p-4 transition hover:-translate-y-0.5 hover:border-dusty hover:shadow-md">
                <SeriesPills s={s} />
                <h3 className="mt-2 text-xl font-medium leading-tight text-espresso">{s.title}</h3>
                {s.outline && <p className="mt-1 line-clamp-3 text-sm text-mocha">{s.outline}</p>}
                <p className="mt-2 text-xs text-taupe">
                  {[`${p.posted.length} of ${s.content.length} posted`, `${p.toPrepare.length} left to prepare`, s.targetDate && `target ${shortDate(s.targetDate)}`].filter(Boolean).join(" · ")}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
