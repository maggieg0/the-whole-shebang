"use client";
import { useActionState } from "react";
import { importEarnings, logEarnings, makeUpdateLink, type FormResult } from "@/app/(app)/growth/actions";
import { CopyButton } from "./CopyButton";

const Note = ({ r }: { r: FormResult }) => (
  <>
    {r.ok && <p role="status" className="text-xs text-eucalyptus">{r.ok}</p>}
    {r.error && <p role="alert" className="text-xs text-burgundy">{r.error}</p>}
  </>
);

function SourceAndMonth({ sources, month, monthLabel }: { sources: string[]; month: string; monthLabel: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="block"><span className="label">From</span><select className="input" name="source">{sources.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="block"><span className="label">{monthLabel}</span><input className="input" type="month" name="month" defaultValue={month} /></label>
    </div>
  );
}

export function ReportUpload({ sources, month }: { sources: string[]; month: string }) {
  const [r, action, busy] = useActionState<FormResult, FormData>(importEarnings, {});
  return (
    <form action={action} className="space-y-3">
      <SourceAndMonth sources={sources} month={month} monthLabel="Month, if no dates" />
      <input className="input" type="file" name="file" aria-label="Report file" accept=".csv,.tsv,.txt,text/csv,text/plain" required />
      <button className="btn" disabled={busy}>{busy ? "Reading…" : "Upload report"}</button>
      <Note r={r} />
      <p className="text-[11px] text-taupe">Uploading the same days again replaces them, so nothing is counted twice.</p>
    </form>
  );
}

export function EarningsForm({ sources, month }: { sources: string[]; month: string }) {
  const [r, action, busy] = useActionState<FormResult, FormData>(logEarnings, {});
  return (
    <form action={action} className="space-y-3">
      <SourceAndMonth sources={sources} month={month} monthLabel="Month" />
      <div className="grid grid-cols-3 gap-3">
        <label className="block"><span className="label">Clicks</span><input className="input" name="clicks" inputMode="numeric" /></label>
        <label className="block"><span className="label">Orders</span><input className="input" name="orders" inputMode="numeric" /></label>
        <label className="block"><span className="label">Commission</span><input className="input" name="commission" inputMode="decimal" placeholder="0.00" /></label>
      </div>
      <button className="btn" disabled={busy}>Save month</button>
      <Note r={r} />
    </form>
  );
}

export function UpdateLink({ active }: { active: boolean }) {
  const [r, action, busy] = useActionState<FormResult>(makeUpdateLink, {});
  if (r.link) {
    const full = `${window.location.origin}${r.link}`;
    return (
      <div className="space-y-2">
        <p className="break-all rounded-lg bg-linen px-3 py-2 text-xs">{full}</p>
        <CopyButton text={full} />
        <p className="text-xs text-mocha">Copy it now. It's only shown once.</p>
      </div>
    );
  }
  return <form action={action}><button className={active ? "btn-soft" : "btn"} disabled={busy}>{active ? "Make a new link" : "Turn on daily updates"}</button></form>;
}
