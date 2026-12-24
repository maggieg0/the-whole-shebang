import type { Task } from "@prisma/client";
import { areaByTask } from "@/lib/registry";
import { REPEAT_LABEL, dateInput, shortDate, today } from "@/lib/format";
import { deleteTask, toggleTask, updateTask } from "@/app/(app)/tasks/actions";
import { TaskFields } from "./TaskFields";
import { FileChips, Files } from "./Files";
import { SubtaskCount, Subtasks } from "./Subtasks";
import { hasSubtasks } from "@/lib/subtasks";

export function TaskRow({ task, showArea }: { task: Task & { series?: { title: string } | null }; showArea?: boolean }) {
  const overdue = !task.done && task.dueDate && task.dueDate < today();
  const dueToday = !task.done && task.dueDate && task.dueDate.getTime() === today().getTime();
  const subs = hasSubtasks(task.area);
  return (
    <li className="group flex items-start gap-3 px-4 py-3">
      <form action={toggleTask}>
        <input type="hidden" name="id" value={task.id} />
        <button
          aria-label={task.done ? "Mark not done" : "Mark done"}
          className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] ${
            task.done ? "border-eucalyptus bg-eucalyptus text-white" : "border-oat hover:border-eucalyptus"
          }`}
        >
          {task.done ? "✓" : ""}
        </button>
      </form>
      <div className="min-w-0 flex-1">
        <details>
          <summary className="cursor-pointer list-none">
            <span className={`text-sm ${task.done ? "text-taupe line-through" : ""}`}>
              {task.priority === 1 && !task.done && <span className="mr-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-rosewood" />}
              {task.title}
            </span>
            <span className="mt-0.5 flex flex-wrap gap-2 text-xs text-mocha">
              {showArea && <span className="pill bg-champagne/70 text-mocha">{areaByTask(task.area).title}</span>}
              {task.series && <span className="pill bg-blush text-burgundy">{task.series.title}</span>}
              {subs && <SubtaskCount taskId={task.id} />}
              {task.assignedBy && <span className="pill bg-mist text-olive">From {task.assignedBy}</span>}
              {task.dueDate && (
                <span className={overdue ? "font-medium text-rosewood" : dueToday ? "font-medium text-gold" : ""}>
                  {overdue ? "Overdue · " : ""}{shortDate(task.dueDate)}
                </span>
              )}
              {task.repeat !== "NONE" && <span>{REPEAT_LABEL[task.repeat]}</span>}
              {task.timeOfDay && <span>{task.timeOfDay === "MORNING" ? "Morning" : task.timeOfDay === "MIDDAY" ? "Midday" : "Evening"}</span>}
              {task.notes && <span className="truncate italic">{task.notes}</span>}
            </span>
            <FileChips owners={[{ kind: "task", id: task.id }]} />
          </summary>
          {subs && <div className="mt-3 rounded-xl bg-linen p-3"><Subtasks taskId={task.id} formId={`task-${task.id}`} /></div>}
          <form id={`task-${task.id}`} action={updateTask} className="mt-3 space-y-3 rounded-xl bg-linen p-3">
            <input type="hidden" name="id" value={task.id} />
            <TaskFields defaults={{ title: task.title, notes: task.notes ?? "", dueDate: dateInput(task.dueDate), priority: task.priority, repeat: task.repeat, timeOfDay: task.timeOfDay, assignedBy: task.assignedBy }} assigned={task.area === "WORK" || !!task.assignedBy} />
            <div className="flex justify-between">
              <button className="btn">Save</button>
              <button formAction={deleteTask} className="btn-danger">Delete</button>
            </div>
          </form>
          <div className="mt-2 rounded-xl bg-linen p-3"><Files kind="task" ownerId={task.id} /></div>
        </details>
      </div>
    </li>
  );
}
