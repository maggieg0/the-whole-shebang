import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { getAlerts } from "@/lib/alerts";
import { AREAS, HUBS, TONE } from "@/lib/registry";
import { TZ } from "@/lib/format";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Home() {
  const user = await requireUser();
  const [open, alerts] = await Promise.all([
    db.task.groupBy({ by: ["area"], where: { userId: user.id, done: false }, _count: true }),
    getAlerts(user.id),
  ]);
  const count = (area: string) => open.find((o) => o.area === area)?._count ?? 0;
  const urgent = alerts.filter((a) => a.level === "urgent").length;
  const dateLine = new Date().toLocaleDateString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top_left,#dce4d8_0%,transparent_55%),radial-gradient(ellipse_at_bottom_right,#f2dcd6_0%,transparent_55%)] bg-linen">
      <header className="flex items-center justify-end gap-2 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8">
        <Link href="/executive" className="rounded-full px-3 py-1.5 text-sm text-espresso hover:bg-paper/70" title="Open your Executive Dashboard">
          {user.name}
        </Link>
        <form action={logout}><button className="rounded-full px-3 py-1.5 text-sm text-taupe hover:bg-paper/70">Sign out</button></form>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-12 pt-6 sm:pt-12">
        <div className="text-center">
          <div className="eyebrow">The Whole Shebang</div>
          <h1 className="mt-3 text-5xl font-medium text-espresso sm:text-6xl">{greeting()}, {user.name}</h1>
          <p className="mt-3 text-sm text-mocha">{dateLine} · Choose an area to begin</p>
          {urgent > 0 && (
            <Link href="/notifications" className="mt-4 inline-flex items-center gap-2 rounded-full border border-dusty bg-blush/60 px-4 py-1.5 text-sm text-burgundy">
              <Icon name="bell" size={14} /> {urgent} {urgent === 1 ? "thing needs" : "things need"} you today
            </Link>
          )}
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((a) => {
            const tone = TONE[a.tone];
            const n = count(a.taskArea);
            return (
              <Link key={a.slug} href={`/a/${a.slug}`} className="group card flex items-start gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${tone.bg} ${tone.text}`}>
                  <Icon name={a.icon} size={22} />
                </span>
                <span className="min-w-0">
                  <span className="serif block text-2xl leading-tight text-espresso">{a.title}</span>
                  <span className="mt-0.5 block text-xs text-mocha">{a.tagline}</span>
                  <span className="num mt-2 block text-[11px] font-semibold uppercase tracking-wider text-taupe">{n} open to-do{n === 1 ? "" : "s"}</span>
                </span>
              </Link>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {HUBS.map((h) => (
            <Link key={h.href} href={h.href} className="inline-flex items-center gap-2 rounded-full border border-oat bg-paper/70 px-4 py-2 text-sm text-mocha transition hover:border-taupe hover:text-espresso">
              <Icon name={h.icon} size={15} /> {h.title}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
