import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, dateInput, dayLabelTime, shortDate, today } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";
import { BarChart } from "@/components/Charts";
import { SymptomForm } from "@/components/SymptomForm";
import { deleteSymptom } from "./actions";

export const metadata = { title: "Symptom Log" };

export default async function SymptomsPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const user = await requireUser();
  const { s } = await searchParams;
  const t = today();
  const since = addDays(t, -89);
  const logs = await db.symptomLog.findMany({ where: { userId: user.id, date: { gte: addDays(t, -365) }, ...(s ? { symptom: s } : {}) }, orderBy: [{ date: "desc" }, { time: "desc" }] });
  const recent = logs.filter((l) => l.date >= addDays(t, -29));
  const counts = new Map<string, number>();
  for (const l of recent) counts.set(l.symptom, (counts.get(l.symptom) ?? 0) + 1);
  const weeks = Array.from({ length: 13 }, (_, i) => addDays(since, i * 7)).map((w) => ({ label: shortDate(w).replace(/, \d{4}/, ""), value: logs.filter((l) => l.date >= w && l.date < addDays(w, 7)).length }));
  const headaches = recent.filter((l) => /headache|migraine/i.test(l.symptom));
  const now = dayLabelTime();

  return (
    <>
      <PageHeader eyebrow="Health & Wellness" title="Symptom Log" subtitle="Headaches, digestion, bruising and anything else, so patterns are easy to spot and easy to show your doctor">
        {s && <Link href="/symptoms" className="btn-ghost">All symptoms</Link>}
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Log a symptom" className="lg:col-span-2"><SymptomForm date={dateInput(t)} time={now} /></Card>
        <div className="space-y-5">
          <Card title="Last 30 days">
            {counts.size === 0 ? <p className="text-sm text-mocha">Nothing logged.</p> : (
              <ul className="space-y-1 text-sm">{[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k} className="flex justify-between"><Link href={`/symptoms?s=${encodeURIComponent(k)}`} className="hover:text-rosewood">{k}</Link><span className="num">{n}</span></li>)}</ul>
            )}
          </Card>
          {headaches.length > 0 && (
            <Card title="Headaches, last 30 days">
              <ul className="space-y-1 text-sm">{["Mild", "Medium", "Heavy migraine"].map((sev) => <li key={sev} className="flex justify-between"><span>{sev}</span><span className="num">{headaches.filter((h) => h.severity === sev).length}</span></li>)}</ul>
            </Card>
          )}
        </div>
        <Card title={`${s ?? "All symptoms"} · per week`} className="lg:col-span-3"><BarChart data={weeks} ariaLabel="Symptoms logged per week" /></Card>
        <Card title="History" className="lg:col-span-3">
          {logs.length === 0 ? <Empty>Your log will show here.</Empty> : (
            <ul className="divide-y divide-line">
              {logs.slice(0, 100).map((l) => (
                <li key={l.id} className="flex items-start gap-3 py-2 text-sm">
                  <span className="w-24 shrink-0 text-xs text-mocha">{shortDate(l.date)}{l.time ? ` · ${l.time}` : ""}</span>
                  <div className="min-w-0 flex-1">
                    <div><Link href={`/symptoms?s=${encodeURIComponent(l.symptom)}`} className="hover:text-rosewood">{l.symptom}</Link>{l.severity && <span className="pill ml-2 bg-blush/70 text-burgundy">{l.severity}</span>}</div>
                    <div className="text-xs text-mocha">{[l.location, l.duration, l.triggers && `trigger: ${l.triggers}`, l.relief && `helped: ${l.relief}`, l.notes].filter(Boolean).join(" · ")}</div>
                  </div>
                  <form action={deleteSymptom}><input type="hidden" name="id" value={l.id} /><button aria-label="Delete" className="btn-danger">✕</button></form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
