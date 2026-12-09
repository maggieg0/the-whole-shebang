import { REPEAT_LABEL, type RepeatKind } from "@/lib/format";
import { Field } from "./ui";
import { QuickDate } from "./QuickDate";
import { AREAS } from "@/lib/registry";

export function TaskFields({
  defaults,
  placeholder,
  areaPicker,
  assigned,
}: {
  defaults?: { title: string; notes: string; dueDate: string; priority: number; repeat: RepeatKind; timeOfDay?: string | null; assignedBy?: string | null };
  areaPicker?: boolean;
  assigned?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="What needs doing?" className="sm:col-span-6">
        <input className="input" name="title" required defaultValue={defaults?.title} placeholder={placeholder} />
      </Field>
      {areaPicker && (
        <Field label="Area" className="sm:col-span-6">
          <select className="input" name="area" defaultValue="PERSONAL">
            {AREAS.map((a) => <option key={a.slug} value={a.taskArea}>{a.title}</option>)}
          </select>
        </Field>
      )}
      <Field label="Due" group className="sm:col-span-6 lg:col-span-3">
        <QuickDate defaultValue={defaults?.dueDate} />
      </Field>
      <Field label="Priority" className="sm:col-span-3 lg:col-span-1">
        <select className="input" name="priority" defaultValue={defaults?.priority ?? 2}>
          <option value={1}>High</option>
          <option value={2}>Normal</option>
          <option value={3}>Low</option>
        </select>
      </Field>
      <Field label="Repeats" className="sm:col-span-3 lg:col-span-2">
        <select className="input" name="repeat" defaultValue={defaults?.repeat ?? "NONE"}>
          {Object.entries(REPEAT_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Time of day" className="sm:col-span-2">
        <select className="input" name="timeOfDay" defaultValue={defaults?.timeOfDay ?? ""}>
          <option value="">Any time</option>
          <option value="MORNING">Morning</option>
          <option value="MIDDAY">Midday</option>
          <option value="EVENING">Evening / night</option>
        </select>
      </Field>
      {assigned && (
        <Field label="Assigned by" className="sm:col-span-2">
          <input className="input" name="assignedBy" list="assigners" defaultValue={defaults?.assignedBy ?? ""} placeholder="Wendell" />
          <datalist id="assigners"><option value="Wendell" /></datalist>
        </Field>
      )}
      <Field label="Notes" className={assigned ? "sm:col-span-2" : "sm:col-span-4"}>
        <textarea className="input" name="notes" rows={2} defaultValue={defaults?.notes} />
      </Field>
    </div>
  );
}
