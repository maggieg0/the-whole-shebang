import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { keywords, searchAll } from "@/lib/search";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const q = ((await searchParams).q ?? "").trim();
  const hits = q ? await searchAll(user.id, q) : [];
  const groups = [...new Set(hits.map((h) => h.group))];
  return (
    <>
      <PageHeader title="Search" subtitle="Everything in one place: to-dos, notes, inventory, people, lists, money, journal and more" />
      <form className="mb-6 flex gap-2">
        <input className="input max-w-2xl py-3 text-base" name="q" defaultValue={q} autoFocus placeholder='Try "winter coats", "Netflix", "passport", or "when did I last get a headache"' />
        <button className="btn">Search</button>
      </form>
      {!q ? <Empty>Type anything. Questions work too: the app looks for the key words.</Empty> : hits.length === 0 ? <Empty>Nothing found for "{keywords(q).join(" ")}".</Empty> : (
        <>
          <p className="mb-4 text-sm text-mocha">{hits.length} result{hits.length > 1 ? "s" : ""} for <span className="text-espresso">{keywords(q).join(" ")}</span></p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {groups.map((g) => (
              <section key={g} className="card p-4">
                <h2 className="eyebrow mb-2">{g}</h2>
                <ul className="space-y-2">
                  {hits.filter((h) => h.group === g).map((h, i) => (
                    <li key={i}><Link href={h.href} className="block rounded-lg px-2 py-1 hover:bg-champagne/50"><div className="text-sm text-espresso">{h.title}</div>{h.detail && <div className="truncate text-xs text-mocha">{h.detail}</div>}</Link></li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
