import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { money, shortDate } from "@/lib/format";
import { COVERAGE, kindTitle, STATUS, type Coverage } from "@/lib/insurance";
import { Card, Kpi, PageHeader } from "@/components/ui";
import { PolicyFields } from "../PolicyFields";
import { archivePolicy, deletePolicy, saveCoverage, updatePolicy } from "../actions";

const PEER: Record<string, string> = {
  YES: "peer-checked:bg-mist peer-checked:text-olive",
  PARTIAL: "peer-checked:bg-champagne peer-checked:text-espresso",
  NO: "peer-checked:bg-blush peer-checked:text-burgundy",
  UNKNOWN: "peer-checked:bg-oat/60 peer-checked:text-espresso",
};

export default async function PolicyPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const p = await db.insurancePolicy.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!p) notFound();
  const cov = (p.coverage as Coverage | null) ?? {};
  const groups = COVERAGE[p.kind] ?? [];
  const std = groups.flatMap((g) => g.items);
  const custom = Object.keys(cov).filter((k) => !std.includes(k));
  const count = (s: string) => [...std, ...custom].filter((i) => (cov[i]?.status ?? "UNKNOWN") === s).length;
  let idx = -1;

  return (
    <>
      <PageHeader eyebrow={`Insurance Hub · ${kindTitle(p.kind)}`} title={`${p.carrier}${p.planName ? ` · ${p.planName}` : ""}`} subtitle={[p.memberId && `Member ${p.memberId}`, p.groupNumber && `Group ${p.groupNumber}`, p.phone, p.endDate && `Renews ${shortDate(p.endDate)}`].filter(Boolean).join(" · ") || undefined}>
        <Link href="/insurance" className="btn-ghost">All plans</Link>
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Premium" value={p.premiumCents != null ? money(p.premiumCents) : "—"} sub={p.premiumRepeat === "BIWEEKLY" ? "per paycheck" : p.premiumRepeat?.toLowerCase()} />
        <Kpi label="Deductible" value={p.deductibleCents != null ? money(p.deductibleCents) : "—"} />
        <Kpi label="Out-of-pocket max" value={p.oopMaxCents != null ? money(p.oopMaxCents) : "—"} />
        <Kpi label="Covered" value={String(count("YES") + count("PARTIAL"))} tone="good" />
        <Kpi label="Not covered / not sure" value={`${count("NO")} / ${count("UNKNOWN")}`} tone={count("NO") ? "bad" : undefined} />
      </div>

      <form action={saveCoverage} className="space-y-5">
        <input type="hidden" name="id" value={p.id} />
        <p className="text-sm text-mocha">Go through your plan's summary of benefits and mark each one. Add copays or limits in the note, like "$30 copay" or "2 cleanings a year".</p>
        {groups.map((g) => (
          <Card key={g.group} title={g.group}>
            <ul className="divide-y divide-line">
              {g.items.map((item) => {
                idx++;
                const c = cov[item] ?? { status: "UNKNOWN" };
                return (
                  <li key={item} className="grid gap-2 py-2 text-sm sm:grid-cols-[1fr_auto_14rem] sm:items-center">
                    <span>{item}</span>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(STATUS).map(([v, s]) => (
                        <label key={v} className="cursor-pointer"><input type="radio" className="peer sr-only" name={`s_${idx}`} value={v} defaultChecked={c.status === v} /><span className={`pill bg-linen py-1 text-mocha ${PEER[v]} peer-checked:ring-1 peer-checked:ring-taupe`}>{s.label}</span></label>
                      ))}
                    </div>
                    <input className="input py-1 text-xs" name={`n_${idx}`} placeholder="Copay, limit, note" defaultValue={c.note ?? ""} />
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
        <Card title="Other benefits on this plan">
          {custom.length > 0 && (
            <ul className="mb-3 space-y-1 text-sm">{custom.map((k) => <li key={k} className="flex items-center gap-2"><input type="hidden" name={`keep_${k}`} value={cov[k].status} /><span className={`pill ${STATUS[cov[k].status]?.cls}`}>{STATUS[cov[k].status]?.label}</span>{k}</li>)}</ul>
          )}
          <textarea className="input" name="extraItems" rows={2} placeholder="One per line: anything else the plan includes (perks, discounts, programs)" />
        </Card>
        <button className="btn">Save coverage</button>
      </form>

      <details className="card mt-6 p-4">
        <summary className="cursor-pointer text-sm font-medium text-rosewood">Edit plan details</summary>
        <form action={updatePolicy} className="mt-3 space-y-3"><input type="hidden" name="id" value={p.id} /><PolicyFields p={p} /><button className="btn">Save</button></form>
        <div className="mt-4 flex gap-2 border-t border-line pt-3">
          <form action={archivePolicy}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={p.active ? "0" : "1"} /><button className="btn-soft text-xs">{p.active ? "Mark as a past plan" : "Mark as current"}</button></form>
          <form action={deletePolicy}><input type="hidden" name="id" value={p.id} /><button className="btn-danger">Delete plan</button></form>
        </div>
      </details>
    </>
  );
}
