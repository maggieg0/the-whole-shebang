import { QuickDate } from "@/components/QuickDate";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AREAS } from "@/lib/registry";
import { LISTS } from "@/lib/lists";
import { Empty, PageHeader } from "@/components/ui";
import { quickAdd, deleteInbox, sortInbox } from "./actions";

export const metadata = { title: "Inbox" };

export default async function InboxPage() {
  const user = await requireUser();
  const items = await db.inboxItem.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  const areaTitle = (slug: string) => AREAS.find((a) => a.slug === slug)?.title ?? "";

  return (
    <>
      <PageHeader eyebrow="Quick Add" title="Inbox" subtitle="Everything you jot with the + button lands here. Sort each one into a to-do, a note or a list whenever you have a minute, and during every Review & Reset." />

      <form action={quickAdd} className="card mb-6 flex gap-2 p-3">
        <input className="input" name="text" placeholder="Jot something down…" autoComplete="off" />
        <button className="btn shrink-0">Add</button>
      </form>

      {items.length === 0 ? <Empty>All sorted. Nothing waiting.</Empty> : (
        <ul className="space-y-3">
          {items.map((i) => (
            <li key={i.id} className="card p-4">
              <form action={sortInbox} className="space-y-3">
                <input type="hidden" name="id" value={i.id} />
                <textarea className="input" name="text" rows={i.text.length > 80 ? 3 : 1} defaultValue={i.text} aria-label="Item" />
                <div className="flex flex-wrap items-center gap-2">
                  <select name="dest" className="input w-auto min-w-56" defaultValue="" required aria-label="Where it goes">
                    <option value="" disabled>Move to…</option>
                    <optgroup label="To-do">{AREAS.map((a) => <option key={a.slug} value={`task:${a.taskArea}`}>To-do · {a.title}</option>)}</optgroup>
                    <option value="errand">Errand</option>
                    <option value="note">Note</option>
                    <optgroup label="List">{LISTS.filter((l) => l.key !== "rooms").map((l) => <option key={l.key} value={`list:${l.key}`}>{l.title} · {areaTitle(l.area)}</option>)}</optgroup>
                  </select>
                  <QuickDate compact label="Due date, for to-dos and errands" />
                  <button className="btn-soft">Move</button>
                  <button formAction={deleteInbox} formNoValidate className="btn-ghost ml-auto text-xs text-taupe">Delete</button>
                  <span className="w-full text-[11px] text-taupe">Added {i.createdAt.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" })}</span>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
