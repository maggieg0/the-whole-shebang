import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, dateInput, shortDate, today } from "@/lib/format";
import { FOLLOWER_TRACKERS, platformOf } from "@/lib/trackers";
import { Card, Kpi, PageHeader } from "@/components/ui";
import { BarChart, LineChart } from "@/components/Charts";
import { logFollowers } from "./actions";

export const metadata = { title: "Growth & Streaks" };

const compact = (v: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);

export default async function GrowthPage() {
  const user = await requireUser();
  const t = today();
  const [logs, posted] = await Promise.all([
    db.metricLog.findMany({ where: { userId: user.id, metric: { in: FOLLOWER_TRACKERS.map((f) => f.key) } }, orderBy: { date: "asc" } }),
    db.contentItem.findMany({ where: { userId: user.id, status: "POSTED", publishDate: { not: null } }, select: { publishDate: true }, orderBy: { publishDate: "desc" } }),
  ]);
  // Streaks: consecutive days with a post (today can still be pending), and consecutive weeks.
  const days = new Set(posted.map((p) => dateInput(p.publishDate!)));
  let streak = 0; for (let d = days.has(dateInput(t)) ? t : addDays(t, -1); days.has(dateInput(d)); d = addDays(d, -1)) streak++;
  let best = 0, run = 0; const sorted = [...days].sort();
  for (let i = 0; i < sorted.length; i++) { run = i && (new Date(sorted[i]).getTime() - new Date(sorted[i - 1]).getTime()) === 86400000 ? run + 1 : 1; best = Math.max(best, run); }
  const sunday = addDays(t, -t.getUTCDay());
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(sunday, (i - 11) * 7)).map((w) => ({ label: shortDate(w).replace(/, \d{4}/, ""), value: posted.filter((p) => p.publishDate! >= w && p.publishDate! < addDays(w, 7)).length }));
  let weekStreak = 0; for (let i = weeks.length - 1 - (weeks.at(-1)!.value ? 0 : 1); i >= 0 && weeks[i].value > 0; i--) weekStreak++;
  const total = FOLLOWER_TRACKERS.reduce((s, f) => s + (logs.filter((l) => l.metric === f.key).at(-1)?.value ?? 0), 0);

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Growth & Streaks" subtitle="Followers on every platform over time, and how consistently you're posting" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total audience" value={compact(total)} />
        <Kpi label="Daily posting streak" value={`${streak} day${streak === 1 ? "" : "s"}`} sub={`best ${best}`} tone={streak ? "good" : undefined} />
        <Kpi label="Weekly streak" value={`${weekStreak} week${weekStreak === 1 ? "" : "s"}`} sub="weeks in a row with a post" />
        <Kpi label="Posts in last 4 weeks" value={String(weeks.slice(-4).reduce((s, w) => s + w.value, 0))} />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Update follower counts" className="lg:row-span-2">
          <form action={logFollowers} className="space-y-2.5">
            <input type="hidden" name="date" value={dateInput(t)} />
            {FOLLOWER_TRACKERS.map((f) => {
              const last = logs.filter((l) => l.metric === f.key).at(-1);
              return (
                <label key={f.key} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0">{platformOf(f.key)}</span>
                  <input className="input py-1.5" name={f.key} inputMode="numeric" placeholder={last ? String(last.value) : "followers"} />
                </label>
              );
            })}
            <button className="btn">Save today's counts</button>
            <p className="text-[11px] text-taupe">Fill in what you have. Once Metricool or the platforms are connected these will update on their own.</p>
          </form>
        </Card>
        <Card title="Posts per week" className="lg:col-span-2"><BarChart data={weeks} ariaLabel="Posts per week" color="#6f8571" /></Card>
        {FOLLOWER_TRACKERS.map((f) => {
          const pts = logs.filter((l) => l.metric === f.key);
          if (pts.length === 0) return null;
          const first = pts[0].value, last = pts.at(-1)!.value;
          return (
            <Card key={f.key} title={platformOf(f.key)} action={<Link href={`/track/${f.key}`} className="text-xs text-mocha">{last >= first ? "+" : ""}{compact(last - first)} since {shortDate(pts[0].date)}</Link>}>
              <LineChart data={pts.map((p) => ({ label: shortDate(p.date).replace(/, \d{4}/, ""), value: p.value }))} format={compact} ariaLabel={`${platformOf(f.key)} followers over time`} height={150} />
            </Card>
          );
        })}
      </div>
    </>
  );
}
