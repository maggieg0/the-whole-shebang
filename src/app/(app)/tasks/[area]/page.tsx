import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TASK_AREAS, type TaskAreaSlug } from "@/lib/sections";
import { AddPanel, Empty, PageHeader } from "@/components/ui";
import { TaskFields } from "@/components/TaskFields";
import { TaskRow } from "@/components/TaskRow";
import { addTask, clearDone } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }) {
  const a = TASK_AREAS[(await params).area as TaskAreaSlug];
  return { title: a?.label ?? "Tasks" };
}

export default async function TasksPage({ params }: { params: Promise<{ area: string }> }) {
  const slug = (await params).area as TaskAreaSlug;
  const cfg = TASK_AREAS[slug];
  if (!cfg) notFound();
  const user = await requireUser();

  const [open, done] = await Promise.all([
    db.task.findMany({
      where: { userId: user.id, area: cfg.area, done: false },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }, { createdAt: "asc" }],
    }),
    db.task.findMany({ where: { userId: user.id, area: cfg.area, done: true }, orderBy: { doneAt: "desc" }, take: 30 }),
  ]);

  return (
    <>
      <PageHeader emoji={cfg.emoji} title={cfg.label} subtitle={`${open.length} open`} />
      <AddPanel label="Add a to-do" open={open.length === 0}>
        <form action={addTask} className="space-y-3">
          <input type="hidden" name="area" value={cfg.area} />
          <TaskFields placeholder={cfg.placeholder} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      {open.length === 0 ? (
        <Empty>Nothing open here. Nice. 🎉</Empty>
      ) : (
        <ul className="card divide-y divide-stone-100">{open.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
      )}
      <p className="mt-2 text-xs text-stone-400">Tap a to-do to edit it. Repeating ones come back automatically when you check them off.</p>

      {done.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium text-stone-500">Done ({done.length})</summary>
          <ul className="card mt-3 divide-y divide-stone-100">{done.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
          <form action={clearDone} className="mt-2">
            <input type="hidden" name="area" value={cfg.area} />
            <button className="btn-danger">Clear done items</button>
          </form>
        </details>
      )}
    </>
  );
}
