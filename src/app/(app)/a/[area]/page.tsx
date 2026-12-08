import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { areaBySlug, TONE } from "@/lib/registry";
import { longDate, today } from "@/lib/format";
import { Card, Kpi, ModuleCard } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { TaskRow } from "@/components/TaskRow";
import { AreaKpis } from "./kpis";

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }) {
  return { title: areaBySlug((await params).area)?.title ?? "Area" };
}

export default async function AreaHome({ params }: { params: Promise<{ area: string }> }) {
  const area = areaBySlug((await params).area);
  if (!area) notFound();
  const user = await requireUser();
  const t = today();
  const [openCount, overdue, next] = await Promise.all([
    db.task.count({ where: { userId: user.id, area: area.taskArea, done: false } }),
    db.task.count({ where: { userId: user.id, area: area.taskArea, done: false, dueDate: { lt: t } } }),
    db.task.findMany({
      where: { userId: user.id, area: area.taskArea, done: false },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }],
      take: 5,
    }),
  ]);
  const live = area.groups.flatMap((g) => g.modules).filter((m) => m.href).length;
  const total = area.groups.flatMap((g) => g.modules).length;
  const tone = TONE[area.tone];

  return (
    <>
      <div className="mb-7 flex flex-wrap items-center gap-4">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full ${tone.bg} ${tone.text}`}><Icon name={area.icon} size={26} /></span>
        <div>
          <div className="eyebrow">{longDate(t)}</div>
          <h1 className="text-4xl font-medium text-espresso">{area.title}</h1>
          <p className="text-sm text-mocha">{area.tagline} · {live} of {total} tools switched on</p>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open to-dos" value={String(openCount)} />
        <Kpi label="Overdue" value={String(overdue)} tone={overdue ? "bad" : "good"} />
        <AreaKpis slug={area.slug} userId={user.id} />
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_340px]">
        <div className="space-y-8">
          {area.groups.map((g) => (
            <section key={g.title}>
              <h2 className="eyebrow mb-3">{g.title}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {g.modules.map((m) => <ModuleCard key={m.title} m={m} />)}
              </div>
            </section>
          ))}
        </div>
        <div>
          <Card title="Up next" action={<Link href={`/tasks/${area.slug}`} className="font-label text-[11px] font-semibold uppercase tracking-wider text-rosewood hover:underline">All to-dos</Link>}>
            {next.length === 0 ? <p className="text-sm text-mocha">Nothing open here.</p> : (
              <ul className="-mx-4 divide-y divide-line">{next.map((task) => <TaskRow key={task.id} task={task} />)}</ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
