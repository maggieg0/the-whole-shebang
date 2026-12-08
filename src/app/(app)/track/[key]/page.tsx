import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fmtMetric as fmt, trackerByKey } from "@/lib/trackers";
import { areaBySlug } from "@/lib/registry";
import { addDays, dateInput, shortDate, today } from "@/lib/format";
import { Card, Field, Kpi, PageHeader, ProgressBar } from "@/components/ui";
import { Sparkline } from "@/components/Sparkline";
import { deleteMetric, logMetric } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  return { title: trackerByKey((await params).key)?.title ?? "Tracker" };
}

export default async function TrackerPage({ params }: { params: Promise<{ key: string }> }) {
  const cfg = trackerByKey((await params).key);
  if (!cfg) notFound();
  const user = await requireUser();
  const t = today();
  const logs = await db.metricLog.findMany({ where: { userId: user.id, metric: cfg.key }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 120 });
  const latest = logs[0];
  const todays = logs.find((l) => l.date.getTime() === t.getTime());
  const last7 = logs.filter((l) => l.date >= addDays(t, -6));
  const avg7 = last7.length ? last7.reduce((s, l) => s + l.value, 0) / last7.length : null;
  const first = logs[logs.length - 1];
  const change = latest && first && latest !== first ? latest.value - first.value : null;
  const area = areaBySlug(cfg.area);

  return (
    <>
      <PageHeader eyebrow={area?.title} title={cfg.title} subtitle={cfg.blurb} />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Card title={cfg.daily ? "Log today" : "Add an entry"}>
            <form action={logMetric} className="space-y-3">
              <input type="hidden" name="metric" value={cfg.key} />
              {cfg.scale ? (
                <div className="grid grid-cols-5 gap-1.5">
                  {cfg.scale.map((label, i) => (
                    <label key={label} className="cursor-pointer">
                      <input type="radio" name="value" value={i + 1} className="peer sr-only" defaultChecked={todays?.value === i + 1} required />
                      <span className="block rounded-lg border border-oat py-2 text-center text-xs text-mocha peer-checked:border-rosewood peer-checked:bg-blush peer-checked:text-burgundy">{label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <Field label={cfg.money ? "Amount ($)" : `Value${cfg.unit ? ` (${cfg.unit})` : ""}`}>
                  <input className="input num" name="value" inputMode="decimal" required step={cfg.step ?? "1"} defaultValue={cfg.daily && todays ? todays.value : ""} />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date"><input className="input" type="date" name="date" defaultValue={dateInput(t)} /></Field>
                <Field label="Note"><input className="input" name="note" /></Field>
              </div>
              <button className="btn w-full">Save</button>
              {cfg.daily && <p className="text-xs text-taupe">Saving again for the same day replaces that day's number.</p>}
            </form>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Kpi label={cfg.daily ? "Today" : "Latest"} value={fmt(cfg, cfg.daily ? todays?.value : latest?.value)} sub={!cfg.daily && latest ? shortDate(latest.date) : undefined} />
            <Kpi label={cfg.daily ? "7-day average" : "Change"} value={cfg.daily ? fmt(cfg, avg7 != null ? Math.round(avg7 * 10) / 10 : null) : change == null ? "—" : `${change > 0 ? "+" : ""}${fmt(cfg, change)}`} sub={!cfg.daily && first ? `since ${shortDate(first.date)}` : undefined} />
          </div>
          {cfg.goal && (
            <div className="card p-4">
              <div className="mb-2 flex justify-between text-sm"><span className="eyebrow">Daily goal</span><span className="num">{fmt(cfg, todays?.value ?? 0)} / {fmt(cfg, cfg.goal)}</span></div>
              <ProgressBar value={todays?.value ?? 0} max={cfg.goal} />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card title="Trend">
            {logs.length < 2 ? <p className="text-sm text-mocha">Add a couple of entries to see your trend.</p> : <Sparkline values={[...logs].reverse().slice(-60).map((l) => l.value)} goal={cfg.goal} />}
          </Card>
          <Card title="History">
            {logs.length === 0 ? <p className="text-sm text-mocha">No entries yet.</p> : (
              <ul className="-mx-4 divide-y divide-line">
                {logs.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="w-24 shrink-0 text-xs text-mocha">{shortDate(l.date)}</span>
                    <span className="num flex-1">{fmt(cfg, l.value)}</span>
                    {l.note && <span className="truncate text-xs text-taupe">{l.note}</span>}
                    <form action={deleteMetric}><input type="hidden" name="id" value={l.id} /><button aria-label="Delete" className="btn-danger">✕</button></form>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
