import { db } from "@/lib/db";
import { deleteSubtask, toggleSubtask } from "@/app/(app)/tasks/subtask-actions";

const load = (taskId: string) => db.subtask.findMany({ where: { taskId }, orderBy: [{ sort: "asc" }, { createdAt: "asc" }] });

/** "2 of 5" progress shown on the collapsed to-do. */
export async function SubtaskCount({ taskId }: { taskId: string }) {
  const subs = await load(taskId);
  if (!subs.length) return null;
  const done = subs.filter((s) => s.done).length;
  return <span className={`pill ${done === subs.length ? "bg-mist text-olive" : "bg-champagne/70 text-mocha"}`}>{done} of {subs.length} steps</span>;
}

/**
 * The checklist of steps inside a to-do, shown when you open it.
 * The step text boxes belong to the to-do's own edit form (formId), so Enter, "Add" and the
 * to-do's "Save" button all save new and renamed steps along with the rest of the to-do.
 */
export async function Subtasks({ taskId, formId }: { taskId: string; formId: string }) {
  const subs = await load(taskId);
  const done = subs.filter((s) => s.done).length;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="label">Subtasks</span>
        {subs.length > 0 && <span className="num text-[11px] text-taupe">{done} of {subs.length} done</span>}
      </div>
      {subs.length > 0 && (
        <div className="h-1 overflow-hidden rounded-full bg-oat/50"><div className="h-full rounded-full bg-eucalyptus" style={{ width: `${Math.round((done / subs.length) * 100)}%` }} /></div>
      )}
      {subs.length > 0 && (
        <ul className="space-y-1">
          {subs.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <form action={toggleSubtask}>
                <input type="hidden" name="id" value={s.id} />
                <button aria-label={s.done ? `Mark "${s.title}" not done` : `Mark "${s.title}" done`} className={`flex h-4 w-4 items-center justify-center rounded border-2 text-[9px] ${s.done ? "border-eucalyptus bg-eucalyptus text-white" : "border-oat bg-white hover:border-eucalyptus"}`}>{s.done ? "✓" : ""}</button>
              </form>
              <input form={formId} name={`sub_${s.id}`} defaultValue={s.title} aria-label="Subtask" className={`min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-sm outline-none focus:bg-white ${s.done ? "text-taupe line-through" : "text-espresso"}`} />
              <form action={deleteSubtask}>
                <input type="hidden" name="id" value={s.id} />
                <button aria-label={`Remove "${s.title}"`} className="px-1 text-sm text-taupe hover:text-rosewood">×</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input form={formId} name="newSubtask" className="input flex-1 text-sm" placeholder="Add a step" aria-label="New subtask" enterKeyHint="done" />
        <button form={formId} className="btn-ghost text-xs">Add</button>
      </div>
    </div>
  );
}
