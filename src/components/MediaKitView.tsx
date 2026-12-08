import { money } from "@/lib/format";
import type { mediaKitData } from "@/lib/mediakit";

const compact = (v: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const HANDLES: [string, string, (h: string) => string][] = [
  ["instagram", "Instagram", (h) => `https://instagram.com/${h.replace("@", "")}`],
  ["tiktok", "TikTok", (h) => `https://tiktok.com/@${h.replace("@", "")}`],
  ["youtube", "YouTube", (h) => (h.startsWith("http") ? h : `https://youtube.com/@${h.replace("@", "")}`)],
  ["pinterest", "Pinterest", (h) => `https://pinterest.com/${h.replace("@", "")}`],
  ["ltk", "LTK", (h) => (h.startsWith("http") ? h : `https://www.shopltk.com/explore/${h.replace("@", "")}`)],
  ["shopmy", "ShopMy", (h) => (h.startsWith("http") ? h : `https://shopmy.us/${h.replace("@", "")}`)],
];

/** The media kit page itself: used for the preview and the public link brands open. */
export function MediaKitView({ data, photoUrl }: { data: Awaited<ReturnType<typeof mediaKitData>>; photoUrl?: string | null }) {
  const { kit: k, rates, audience, partners, total } = data;
  const lines = (s?: string) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
  return (
    <article className="mx-auto max-w-4xl overflow-hidden rounded-3xl border border-line bg-paper shadow-sm print:border-0 print:shadow-none">
      <header className="grid gap-6 bg-blush/50 p-8 sm:grid-cols-[180px_1fr] sm:items-center">
        {photoUrl ? <img src={photoUrl} alt={k.displayName ?? ""} className="aspect-square w-44 rounded-full object-cover ring-4 ring-paper" /> : <div className="flex aspect-square w-44 items-center justify-center rounded-full bg-dusty/40 font-serif text-5xl text-burgundy">{(k.displayName ?? "M")[0]}</div>}
        <div>
          <div className="eyebrow text-rosewood">Media kit</div>
          <h1 className="serif text-5xl leading-tight text-espresso">{k.displayName || "Your name"}</h1>
          {k.tagline && <p className="serif mt-1 text-xl italic text-mocha">{k.tagline}</p>}
          <div className="mt-3 flex flex-wrap gap-2 text-xs">{[k.location, k.niche].filter(Boolean).map((x) => <span key={x} className="pill bg-paper text-mocha">{x}</span>)}</div>
        </div>
      </header>
      <div className="grid gap-8 p-8 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          {k.bio && <section><h2 className="eyebrow mb-2">About</h2><p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{k.bio}</p></section>}
          {lines(k.highlights).length > 0 && <section><h2 className="eyebrow mb-2">Highlights</h2><ul className="list-disc space-y-1 pl-5 text-sm">{lines(k.highlights).map((h) => <li key={h}>{h}</li>)}</ul></section>}
          {partners.length > 0 && <section><h2 className="eyebrow mb-2">Brands I've worked with</h2><p className="serif text-lg text-espresso">{partners.join(" · ")}</p></section>}
          {rates.items.length > 0 && (
            <section>
              <h2 className="eyebrow mb-2">Rates</h2>
              <ul className="divide-y divide-line text-sm">{rates.items.map((r) => <li key={r.id} className="flex justify-between gap-3 py-1.5"><span>{r.deliverable}{r.platform ? <span className="text-xs text-taupe"> · {r.platform}</span> : null}</span><span className="num">{money(r.priceCents).replace(/\.00$/, "")}</span></li>)}</ul>
              {rates.terms && <p className="mt-2 text-xs text-mocha">{rates.terms}</p>}
            </section>
          )}
        </div>
        <div className="space-y-6">
          <section className="rounded-2xl bg-linen p-5">
            <h2 className="eyebrow mb-3">Audience</h2>
            <div className="num text-4xl font-semibold text-espresso">{compact(total)}</div>
            <div className="mb-3 text-xs text-mocha">total followers</div>
            <ul className="space-y-1.5 text-sm">{audience.map((a) => <li key={a.platform} className="flex justify-between"><span>{a.platform}</span><span className="num">{compact(a.followers)}</span></li>)}</ul>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {k.engagement && <div><div className="eyebrow">Engagement</div><div className="num">{k.engagement}</div></div>}
              {k.avgViews && <div><div className="eyebrow">Avg. views</div><div className="num">{k.avgViews}</div></div>}
              {k.audienceGender && <div><div className="eyebrow">Audience</div><div>{k.audienceGender}</div></div>}
              {k.audienceAge && <div><div className="eyebrow">Ages</div><div>{k.audienceAge}</div></div>}
            </div>
            {k.audienceLocations && <div className="mt-3 text-sm"><div className="eyebrow">Top locations</div>{k.audienceLocations}</div>}
          </section>
          <section>
            <h2 className="eyebrow mb-2">Find me</h2>
            <ul className="space-y-1 text-sm">{HANDLES.filter(([key]) => k[key]).map(([key, label, url]) => <li key={key}><span className="text-mocha">{label}</span> <a href={url(k[key])} className="link" target="_blank" rel="noreferrer">{k[key]}</a></li>)}</ul>
          </section>
          {(k.email || k.website) && <section className="rounded-2xl bg-mist/60 p-4 text-sm"><h2 className="eyebrow mb-1">Let's work together</h2>{k.email && <a href={`mailto:${k.email}`} className="link block">{k.email}</a>}{k.website && <a href={k.website} className="link block" target="_blank" rel="noreferrer">{k.website.replace(/^https?:\/\//, "")}</a>}</section>}
        </div>
      </div>
    </article>
  );
}
