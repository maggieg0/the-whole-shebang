import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { areaBySlug } from "@/lib/registry";
import { AddPanel, Empty, PageHeader } from "@/components/ui";
import { TaskFields } from "@/components/TaskFields";
import { QuickAddTask } from "@/components/QuickAddTask";
import { TaskRow } from "@/components/TaskRow";
import { addTask, clearDone } from "../actions";

const PLACEHOLDER: Record<string, string> = {
  work: "e.g. Send Q1 report",
  consumer: "e.g. Film try-on haul",
  home: "e.g. Clean the fridge",
  finance: "e.g. Move $200 to savings",
  health: "e.g. Schedule dentist cleaning",
  personal: "e.g. Buy birthday card for Mom",
};

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }) {
  const a = areaBySlug((await params).area);
  return { title: a ? `${a.title} to-dos` : "To-dos" };
}

export default async function TasksPage({ params }: { params: Promise<{ area: string }> }) {
  const slug = (await params).area;
  const area = areaBySlug(slug);
  if (!area) notFound();
  const user = await requireUser();

  const [open, done] = await Promise.all([
    db.task.findMany({
      where: { userId: user.id, area: area.taskArea, done: false },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }, { createdAt: "asc" }],
    }),
    db.task.findMany({ where: { userId: user.id, area: area.taskArea, done: true }, orderBy: { doneAt: "desc" }, take: 30 }),
  ]);

  return (
    <>
      <PageHeader eyebrow={area.title} title="To-dos" subtitle={`${open.length} open`} />
      <QuickAddTask area={area.taskArea} placeholder={PLACEHOLDER[slug]} className="card mb-3 p-3" />
      <AddPanel label="More options: priority, repeats, notes">
        <form action={addTask} className="space-y-3">
          <input type="hidden" name="area" value={area.taskArea} />
          <TaskFields placeholder={PLACEHOLDER[slug]} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      {open.length === 0 ? (
        <Empty>Nothing open here. Lovely.</Empty>
      ) : (
        <ul className="card divide-y divide-line">{open.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
      )}
      <p className="mt-2 text-xs text-taupe">Tap a to-do to edit it. Repeating ones come back on their own when you check them off.</p>

      {done.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium text-mocha">Done ({done.length})</summary>
          <ul className="card mt-3 divide-y divide-line">{done.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
          <form action={clearDone} className="mt-2">
            <input type="hidden" name="area" value={area.taskArea} />
            <button className="btn-danger">Clear done items</button>
          </form>
        </details>
      )}
    </>
  );
}
