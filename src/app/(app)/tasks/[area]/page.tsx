import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { areaBySlug } from "@/lib/registry";
import { AddPanel, Empty, PageHeader } from "@/components/ui";
import { TaskFields } from "@/components/TaskFields";
import { QuickAddTask } from "@/components/QuickAddTask";
import { TaskRow } from "@/components/TaskRow";
import { addTask, addTasksBulk, clearDone } from "../actions";

const PLACEHOLDER: Record<string, string> = {
  work: "e.g. Send Q1 report",
  consumer: "e.g. Film try-on haul",
  home: "e.g. Clean the fridge",
  finance: "e.g. Move $200 to savings",
  health: "e.g. Schedule dentist cleaning",
  personal: "e.g. Buy birthday card for Mom",
  maisy: "e.g. Grooming with Katharina at 11:15",
};

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }) {
  const a = areaBySlug((await params).area);
  return { title: a ? `${a.title} to-dos` : "To-dos" };
}

export default async function TasksPage({ params, searchParams }: { params: Promise<{ area: string }>; searchParams: Promise<{ by?: string }> }) {
  const slug = (await params).area;
  const { by } = await searchParams;
  const area = areaBySlug(slug);
  if (!area) notFound();
  const user = await requireUser();

  const [open, done] = await Promise.all([
    db.task.findMany({
      where: { userId: user.id, area: area.taskArea, done: false, ...(by ? { assignedBy: { equals: by, mode: "insensitive" as const } } : {}) },
      include: { series: { select: { title: true } } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }, { createdAt: "asc" }],
    }),
    db.task.findMany({ where: { userId: user.id, area: area.taskArea, done: true, ...(by ? { assignedBy: { equals: by, mode: "insensitive" as const } } : {}) }, include: { series: { select: { title: true } } }, orderBy: { doneAt: "desc" }, take: 30 }),
  ]);
  const assigners = await db.task.findMany({ where: { userId: user.id, area: area.taskArea, assignedBy: { not: null } }, distinct: ["assignedBy"], select: { assignedBy: true } });
  const names = [...new Set(["Wendell", ...assigners.map((x) => x.assignedBy!)])];
  const isWork = area.taskArea === "WORK";

  return (
    <>
      <PageHeader eyebrow={area.title} title="To-dos" subtitle={`${open.length} open`} />
      <QuickAddTask area={area.taskArea} placeholder={PLACEHOLDER[slug]} className="card mb-3 p-3" boss={isWork ? "Wendell" : undefined} />
      <AddPanel label="Paste a list of to-dos">
        <form action={addTasksBulk} className="space-y-3">
          <input type="hidden" name="area" value={area.taskArea} />
          <p className="text-sm text-mocha">One to-do per line. Add a due date, who assigned it and a note after a | if you like, for example: <span className="whitespace-nowrap font-mono text-xs">Send Q4 report | 12/12 | Wendell | waiting on numbers</span>. Rows copied from a spreadsheet work too.</p>
          <textarea className="input font-mono text-xs" name="lines" rows={8} required placeholder={"Call the bank | tomorrow\nSend Q4 report | 12/12 | Wendell"} />
          {isWork && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="fromBoss" className="h-4 w-4 accent-[#6f8571]" />Mark every line without a name as assigned by Wendell</label>}
          <button className="btn">Add them</button>
        </form>
      </AddPanel>
      <AddPanel label="More options: priority, repeats, notes">
        <form action={addTask} className="space-y-3">
          <input type="hidden" name="area" value={area.taskArea} />
          <TaskFields placeholder={PLACEHOLDER[slug]} assigned={isWork} />
          <button className="btn">Add</button>
        </form>
      </AddPanel>

      {(isWork || assigners.length > 0) && (
        <div className="mb-3 flex flex-wrap gap-2">
          <Link href={`/tasks/${slug}`} className={!by ? "btn text-xs" : "btn-ghost text-xs"}>All</Link>
          {names.map((n) => <Link key={n} href={`/tasks/${slug}?by=${encodeURIComponent(n)}`} className={by?.toLowerCase() === n.toLowerCase() ? "btn text-xs" : "btn-ghost text-xs"}>Assigned by {n}</Link>)}
        </div>
      )}
      {open.length === 0 ? (
        <Empty>{by ? `Nothing open from ${by}.` : "Nothing open here. Lovely."}</Empty>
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
            {done.some((t) => t.seriesId) && <span className="ml-2 text-xs text-taupe">Ones from a series or project stay, as its history.</span>}
          </form>
        </details>
      )}
    </>
  );
}
