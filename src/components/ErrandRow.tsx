import Link from "next/link";
import type { Errand } from "@prisma/client";
import { areaByTask } from "@/lib/registry";
import { shortDate } from "@/lib/format";
import { SALE_TAG } from "@/lib/errands";
import { toggleErrand } from "@/app/(app)/errands/actions";
import { FileChips } from "./Files";
import { errandOwners } from "@/lib/files";

export function ErrandRow({ e, t, showPlace }: { e: Errand; t: Date; showPlace?: boolean }) {
  const late = !e.done && e.dueDate && e.dueDate < t;
  const due = !e.done && e.dueDate && e.dueDate.getTime() === t.getTime();
  return (
    <li className="flex items-start gap-3 py-2">
      <form action={toggleErrand}><input type="hidden" name="id" value={e.id} /><button aria-label={e.done ? "Mark not done" : "Mark done"} className={`mt-0.5 h-5 w-5 rounded-full border ${e.done ? "border-sage bg-sage text-white" : "border-taupe hover:border-rosewood"} text-[11px]`}>{e.done ? "✓" : ""}</button></form>
      <div className="min-w-0 flex-1">
        <div className={`text-sm ${e.done ? "text-taupe line-through" : ""}`}>
          {e.title}
          {e.saleId && <Link href="/resale" className="pill ml-2 bg-champagne text-mocha">{SALE_TAG}</Link>}
        </div>
        <div className="text-xs text-mocha">
          {[showPlace && e.place, areaByTask(e.area).title, e.notes].filter(Boolean).join(" · ")}
          {e.dueDate && !e.done && <span className={late ? "text-burgundy" : due ? "text-rosewood" : ""}> · {late ? "was due" : "by"} {shortDate(e.dueDate)}</span>}
        </div>
        <FileChips owners={errandOwners(e)} />
      </div>
    </li>
  );
}

