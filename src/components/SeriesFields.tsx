import type { Series } from "@prisma/client";
import { dateInput } from "@/lib/format";
import { SERIES_KIND, SERIES_STATUS } from "@/lib/series";
import { Field } from "./ui";

export function SeriesFields({ s }: { s?: Series }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="Name" className="sm:col-span-6">
        <input className="input" name="title" required defaultValue={s?.title} placeholder="e.g. 30 days of capsule outfits" />
      </Field>
      <Field label="What is it?" className="sm:col-span-3">
        <select className="input" name="kind" defaultValue={s?.kind ?? "SERIES"}>
          {Object.entries(SERIES_KIND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Field label="Where it stands" className="sm:col-span-3">
        <select className="input" name="status" defaultValue={s?.status ?? "PLANNING"}>
          {SERIES_STATUS.map((x) => <option key={x.status} value={x.status}>{x.label}</option>)}
        </select>
      </Field>
      <Field label="Basic outline (shows under the pipeline)" className="sm:col-span-6">
        <textarea className="input" name="outline" rows={2} defaultValue={s?.outline ?? ""} placeholder="What it is, in a sentence or two" />
      </Field>
      <Field label="Goal" className="sm:col-span-6">
        <input className="input" name="goal" defaultValue={s?.goal ?? ""} placeholder="What you want out of it" />
      </Field>
      <Field label="How often / how many" className="sm:col-span-3">
        <input className="input" name="cadence" defaultValue={s?.cadence ?? ""} placeholder="e.g. Every Sunday, 8 parts" />
      </Field>
      <Field label="Platform" className="sm:col-span-3">
        <input className="input" name="platform" list="platforms" defaultValue={s?.platform ?? ""} />
      </Field>
      <Field label="Start date" className="sm:col-span-3">
        <input className="input" type="date" name="startDate" defaultValue={dateInput(s?.startDate)} />
      </Field>
      <Field label="Target date" className="sm:col-span-3">
        <input className="input" type="date" name="targetDate" defaultValue={dateInput(s?.targetDate)} />
      </Field>
      <Field label="Link (folder, mood board, playlist)" className="sm:col-span-6">
        <input className="input" name="link" type="url" defaultValue={s?.link ?? ""} placeholder="https://" />
      </Field>
    </div>
  );
}
