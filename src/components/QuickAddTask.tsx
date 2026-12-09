import { addTask } from "@/app/(app)/tasks/actions";
import { AREAS } from "@/lib/registry";
import { QuickDate } from "./QuickDate";

/** One line to add a to-do: name it, tap Today or Tomorrow (or pick a date), done. */
export function QuickAddTask({ area, defaultDate = "", placeholder = "Add a to-do…", className = "" }: { area?: string; defaultDate?: string; placeholder?: string; className?: string }) {
  return (
    <form action={addTask} className={`flex flex-wrap items-center gap-2 ${className}`}>
      <input className="input min-w-48 flex-1" name="title" required placeholder={placeholder} aria-label="New to-do" />
      {area ? <input type="hidden" name="area" value={area} /> : (
        <select className="input w-40" name="area" defaultValue="PERSONAL" aria-label="Area">{AREAS.map((a) => <option key={a.slug} value={a.taskArea}>{a.title}</option>)}</select>
      )}
      <QuickDate compact defaultValue={defaultDate} />
      <button className="btn">Add</button>
    </form>
  );
}
