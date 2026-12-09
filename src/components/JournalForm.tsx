import type { JournalEntry } from "@prisma/client";
import { saveJournal } from "@/app/(app)/my-day/actions";
import { dateInput } from "@/lib/format";
import { PhotoInput } from "./PhotoInput";
import { promptFor } from "@/lib/prompts";

/** Optional, gentle daily journal. Leaving it blank is completely fine. */
export function JournalForm({ entry, date }: { entry?: JournalEntry | null; date: Date }) {
  const daily = promptFor(date);
  const prompt = entry?.prompt ?? daily.text;
  return (
    <form action={saveJournal} className="space-y-2.5">
      <input type="hidden" name="date" value={dateInput(date)} />
      <input type="hidden" name="prompt" value={prompt} />
      <div className="rounded-xl bg-champagne/40 p-3">
        <div className="eyebrow">Today&apos;s prompt</div>
        <p className="serif mt-1 text-lg italic leading-snug text-espresso">{prompt}</p>
        <textarea className="input mt-2" name="answer" rows={2} defaultValue={entry?.answer ?? ""} placeholder="Answer if it speaks to you" aria-label="Your answer to today's prompt" />
        {daily.source.key !== "built-in" && !entry?.prompt && <p className="mt-1 text-[11px] text-taupe">Prompt from {daily.source.link ? <a className="link" href={daily.source.link} target="_blank" rel="noreferrer">{daily.source.name}</a> : daily.source.name}</p>}
      </div>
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
