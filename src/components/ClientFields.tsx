import type { Client } from "@prisma/client";
import { Field } from "./ui";

export const CLIENT_STATUS: Record<string, string> = { PROSPECT: "Prospect", PITCHED: "Pitched", ACTIVE: "Active", PAST: "Past" };

export function ClientFields({ c }: { c?: Client }) {
  const f = (name: keyof Client, label: string, span = "sm:col-span-2", ph = "") => (
    <Field label={label} className={span}><input className="input" name={name} placeholder={ph} defaultValue={(c?.[name] as string) ?? ""} /></Field>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Brand or client" className="sm:col-span-3"><input className="input" name="name" required defaultValue={c?.name} /></Field>
      <Field label="Stage" className="sm:col-span-1">
        <select className="input" name="status" defaultValue={c?.status ?? "PROSPECT"}>{Object.entries(CLIENT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </Field>
      {f("rate", "Rate / deal", "sm:col-span-2", "e.g. $500 per reel")}
      {f("contactName", "Contact person")}
      {f("email", "Email")}
      {f("phone", "Phone")}
      {f("website", "Website", "sm:col-span-3", "https://")}
      {f("instagram", "Instagram", "sm:col-span-3", "https://instagram.com/…")}
      {f("tiktok", "TikTok", "sm:col-span-3")}
      {f("pinterest", "Pinterest", "sm:col-span-3")}
      {f("facebook", "Facebook", "sm:col-span-3")}
      {f("youtube", "YouTube", "sm:col-span-3")}
      <Field label="Notes" className="sm:col-span-6"><textarea className="input" name="notes" rows={2} defaultValue={c?.notes ?? ""} /></Field>
    </div>
  );
}
