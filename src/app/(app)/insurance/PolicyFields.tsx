import type { InsurancePolicy } from "@prisma/client";
import { centsToInput, dateInput } from "@/lib/format";
import { KINDS } from "@/lib/insurance";
import { Field } from "@/components/ui";

export function PolicyFields({ p, kind }: { p?: InsurancePolicy; kind?: string }) {
  const t = (name: keyof InsurancePolicy, label: string, span = 2, ph?: string) => (
    <Field label={label} className={`sm:col-span-${span}`}><input className="input" name={name} placeholder={ph} defaultValue={(p?.[name] as string) ?? ""} /></Field>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Type" className="sm:col-span-2">
        <select className="input" name="kind" defaultValue={p?.kind ?? kind ?? "HEALTH"}>{KINDS.map((k) => <option key={k.key} value={k.key}>{k.title}</option>)}</select>
      </Field>
      {t("carrier", "Company", 2, "e.g. Blue Cross Blue Shield of AL")}
      {t("planName", "Plan name", 2, "e.g. PPO 1500")}
      {t("memberId", "Member ID", 2)}
      {t("groupNumber", "Group #", 2)}
      {t("policyNumber", "Policy #", 2)}
      {t("phone", "Phone", 2)}
      {t("website", "Website / app", 4)}
      <Field label="Premium" className="sm:col-span-1"><input className="input" name="premium" inputMode="decimal" defaultValue={centsToInput(p?.premiumCents)} /></Field>
      <Field label="Paid" className="sm:col-span-1">
        <select className="input" name="premiumRepeat" defaultValue={p?.premiumRepeat ?? "MONTHLY"}>
          {[["MONTHLY", "Monthly"], ["BIWEEKLY", "Each paycheck"], ["SEMIANNUAL", "Every 6 months"], ["YEARLY", "Yearly"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Field label="Deductible" className="sm:col-span-1"><input className="input" name="deductible" inputMode="decimal" defaultValue={centsToInput(p?.deductibleCents)} /></Field>
      <Field label="Out-of-pocket max" className="sm:col-span-1"><input className="input" name="oopMax" inputMode="decimal" defaultValue={centsToInput(p?.oopMaxCents)} /></Field>
      <Field label="Starts" className="sm:col-span-1"><input className="input" type="date" name="startDate" defaultValue={dateInput(p?.startDate ?? null)} /></Field>
      <Field label="Renews / ends" className="sm:col-span-1"><input className="input" type="date" name="endDate" defaultValue={dateInput(p?.endDate ?? null)} /></Field>
      <Field label="Notes" className="sm:col-span-6"><textarea className="input" name="notes" rows={2} defaultValue={p?.notes ?? ""} placeholder="Copays, who's on the plan, how to file a claim…" /></Field>
    </div>
  );
}
