import type { Client } from "@prisma/client";
import { addReceivable } from "@/app/(app)/receivables/actions";
import { Field } from "./ui";

export const RECEIVABLE_KINDS = ["Brand deal", "Commission", "Affiliate payout", "Paycheck", "Sold item", "Reimbursement", "Other"];

export function ReceivableForm({ clients, clientId }: { clients: Pick<Client, "id" | "name">[]; clientId?: string }) {
  return (
    <form action={addReceivable} className="grid gap-3 sm:grid-cols-6">
      <Field label="From" className="sm:col-span-2"><input className="input" name="source" required defaultValue={clients.find((c) => c.id === clientId)?.name} placeholder="e.g. LTK, Target, employer" /></Field>
      <Field label="Kind" className="sm:col-span-2">
        <select className="input" name="kind">{RECEIVABLE_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
      </Field>
      <Field label="Amount" className="sm:col-span-2"><input className="input" name="amount" inputMode="decimal" required placeholder="0.00" /></Field>
      <Field label="Expected" className="sm:col-span-2"><input className="input" type="date" name="expectedDate" /></Field>
      {clientId ? <input type="hidden" name="clientId" value={clientId} /> : (
        <Field label="Client (optional)" className="sm:col-span-2">
          <select className="input" name="clientId" defaultValue=""><option value="">None</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
      )}
      <Field label="Notes" className={clientId ? "sm:col-span-4" : "sm:col-span-2"}><input className="input" name="notes" /></Field>
      <div className="sm:col-span-6"><button className="btn">Add expected payment</button></div>
    </form>
  );
}
