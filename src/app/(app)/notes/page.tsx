import type { Note } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { shortDate } from "@/lib/format";
import { AddPanel, Empty, PageHeader } from "@/components/ui";
import { deleteNote, saveNote } from "./actions";

export const metadata = { title: "Notes" };

function NoteFields({ n }: { n?: Note }) {
  return (
    <div className="space-y-2">
      <input className="input serif text-lg" name="title" placeholder="Title" defaultValue={n?.title} />
      <textarea className="input" name="body" rows={n ? 6 : 4} placeholder="Anything you want to remember…" defaultValue={n?.body ?? ""} />
      <label className="flex items-center gap-2 text-sm text-mocha"><input type="checkbox" name="pinned" defaultChecked={n?.pinned} className="h-4 w-4 accent-[#6f8571]" /> Pin to the top</label>
    </div>
  );
}

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const notes = await db.note.findMany({
    where: { userId: user.id, ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { body: { contains: q, mode: "insensitive" } }] } : {}) },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
  });
  return (
    <>
      <PageHeader title="Notes" subtitle="Reminders, ideas, and anything that just needs to be written down" />
      <AddPanel label="New note" open={notes.length === 0 && !q}>
        <form action={saveNote} className="space-y-3"><NoteFields /><button className="btn">Save note</button></form>
      </AddPanel>
      <form className="mb-5 flex gap-2"><input className="input" name="q" defaultValue={q} placeholder="Search notes…" /><button className="btn">Search</button></form>
      {notes.length === 0 ? <Empty>{q ? "No notes match that." : "No notes yet."}</Empty> : (
        <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
          {notes.map((n) => (
            <details key={n.id} className={`card mb-4 break-inside-avoid p-4 ${n.pinned ? "border-dusty bg-blush/30" : ""}`}>
              <summary className="cursor-pointer list-none">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="serif text-xl leading-tight text-espresso">{n.title}</h3>
                  {n.pinned && <span className="pill bg-blush text-burgundy">Pinned</span>}
                </div>
                {n.body && <p className="mt-1.5 whitespace-pre-line text-sm text-mocha">{n.body}</p>}
                <div className="mt-2 text-[11px] text-taupe">Edited {shortDate(new Date(Date.UTC(n.updatedAt.getUTCFullYear(), n.updatedAt.getUTCMonth(), n.updatedAt.getUTCDate())))}</div>
              </summary>
              <form action={saveNote} className="mt-3 space-y-3 border-t border-line pt-3">
                <input type="hidden" name="id" value={n.id} />
                <NoteFields n={n} />
                <div className="flex justify-between"><button className="btn">Save</button><button formAction={deleteNote} className="btn-danger">Delete</button></div>
              </form>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
