import type { JournalEntry } from "@prisma/client";
import { saveJournal } from "@/app/(app)/my-day/actions";
import { dateInput } from "@/lib/format";
import { PhotoInput } from "./PhotoInput";

/** Optional, gentle daily journal. Leaving it blank is completely fine. */
export function JournalForm({ entry, date }: { entry?: JournalEntry | null; date: Date }) {
  return (
    <form action={saveJournal} className="space-y-2.5">
      <input type="hidden" name="date" value={dateInput(date)} />
      <label className="block"><span className="label">A high</span><input className="input" name="high" defaultValue={entry?.high ?? ""} placeholder="Something good, big or little" /></label>
      <label className="block"><span className="label">A low</span><input className="input" name="low" defaultValue={entry?.low ?? ""} placeholder="Something hard, if you want to" /></label>
      <label className="block"><span className="label">Anything else</span><textarea className="input" name="note" rows={2} defaultValue={entry?.note ?? ""} placeholder="What stood out today?" /></label>
      <PhotoInput label="Add a photo (optional)" />
      <div className="flex items-center justify-between">
        <button className="btn-soft">{entry ? "Update" : "Save"}</button>
        <span className="text-[11px] italic text-taupe">Totally optional. Skip any day.</span>
      </div>
    </form>
  );
}
