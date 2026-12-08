import { REPEAT_LABEL, type RepeatKind } from "@/lib/format";
import { Field } from "./ui";

export function TaskFields({
  defaults,
  placeholder,
}: {
  defaults?: { title: string; notes: string; dueDate: string; priority: number; repeat: RepeatKind };
  placeholder?: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <Field label="What needs doing?" className="sm:col-span-6">
        <input className="input" name="title" required defaultValue={defaults?.title} placeholder={placeholder} />
      </Field>
      <Field label="Due" className="sm:col-span-2">
        <input className="input" type="date" name="dueDate" defaultValue={defaults?.dueDate} />
      </Field>
      <Field label="Priority" className="sm:col-span-2">
        <select className="input" name="priority" defaultValue={defaults?.priority ?? 2}>
          <option value={1}>High</option>
          <option value={2}>Normal</option>
          <option value={3}>Low</option>
        </select>
      </Field>
      <Field label="Repeats" className="sm:col-span-2">
        <select className="input" name="repeat" defaultValue={defaults?.repeat ?? "NONE"}>
          {Object.entries(REPEAT_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Notes" className="sm:col-span-6">
        <textarea className="input" name="notes" rows={2} defaultValue={defaults?.notes} />
      </Field>
    </div>
  );
}
