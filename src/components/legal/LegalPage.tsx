import Link from "next/link";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <Link href="/login" className="eyebrow hover:text-rosewood">The Whole Shebang</Link>
      <h1 className="mt-2 text-4xl font-medium text-espresso">{title}</h1>
      <p className="mt-1 text-xs text-taupe">Last updated {updated}</p>
      <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-ink [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:text-espresso [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </main>
  );
}
