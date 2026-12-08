import type { Task } from "@prisma/client";
import { REPEAT_LABEL, dateInput, shortDate, today } from "@/lib/format";
import { deleteTask, toggleTask, updateTask } from "@/app/(app)/tasks/actions";
import { TaskFields } from "./TaskFields";

export function TaskRow({ task, showArea }: { task: Task; showArea?: boolean }) {
  const overdue = !task.done && task.dueDate && task.dueDate < today();
  const dueToday = !task.done && task.dueDate && task.dueDate.getTime() === today().getTime();
  return (
    <li className="group flex items-start gap-3 px-4 py-3">
      <form action={toggleTask}>
        <input type="hidden" name="id" value={task.id} />
        <button
          aria-label={task.done ? "Mark not done" : "Mark done"}
          className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] ${
            task.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 hover:border-emerald-500"
          }`}
        >
          {task.done ? "✓" : ""}
        </button>
      </form>
      <div className="min-w-0 flex-1">
        <details>
          <summary className="cursor-pointer list-none">
            <span className={`text-sm ${task.done ? "text-stone-400 line-through" : ""}`}>
              {task.priority === 1 && !task.done && <span className="mr-1 text-rose-500">●</span>}
              {task.title}
            </span>
            <span className="mt-0.5 flex flex-wrap gap-2 text-xs text-stone-500">
              {showArea && <span className="pill bg-stone-100">{task.area === "WORK" ? "💼 Work" : task.area === "HOME" ? "🏡 Home" : "✨ Personal"}</span>}
              {task.dueDate && (
                <span className={overdue ? "font-medium text-rose-600" : dueToday ? "font-medium text-amber-600" : ""}>
                  {overdue ? "Overdue · " : ""}{shortDate(task.dueDate)}
                </span>
              )}
              {task.repeat !== "NONE" && <span>🔁 {REPEAT_LABEL[task.repeat]}</span>}
              {task.notes && <span className="truncate">📝 {task.notes}</span>}
            </span>
          </summary>
          <form action={updateTask} className="mt-3 space-y-3 rounded-xl bg-stone-50 p-3">
            <input type="hidden" name="id" value={task.id} />
            <TaskFields defaults={{ title: task.title, notes: task.notes ?? "", dueDate: dateInput(task.dueDate), priority: task.priority, repeat: task.repeat }} />
            <div className="flex justify-between">
              <button className="btn">Save</button>
              <button formAction={deleteTask} className="btn-danger">Delete</button>
            </div>
          </form>
        </details>
      </div>
    </li>
  );
}
