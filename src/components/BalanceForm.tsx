import { dateInput, today } from "@/lib/format";
import { logBalance } from "@/app/(app)/net-worth/actions";

export function BalanceForm({ id, label = "Update balance" }: { id: string; label?: string }) {
  return (
    <form action={logBalance} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input className="input w-28 py-1 text-sm" name="balance" inputMode="decimal" placeholder="0.00" required aria-label="Balance" />
      <input className="input w-36 py-1 text-sm" type="date" name="date" defaultValue={dateInput(today())} aria-label="As of" />
      <button className="btn-soft py-1 text-xs">{label}</button>
    </form>
  );
}
