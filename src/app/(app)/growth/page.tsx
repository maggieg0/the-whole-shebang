import { after } from "next/server";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, addMonths, dateInput, money, monthLabel, shortDate, startOfMonth, today } from "@/lib/format";
import { FOLLOWER_TRACKERS, platformOf } from "@/lib/trackers";
import { getUpdateLink, PLATFORM_LABEL, PLATFORMS, statKey, TIKTOK_LIKES_TOTAL, type Platform, type Stat } from "@/lib/analytics";
import { EARNING_SOURCES, weekRows } from "@/lib/creator-earnings";
import { getCard } from "@/lib/infocard";
import { syncUser } from "@/lib/connect/sync";
import { SHOPMY_CARD } from "@/lib/connect/shopmy";
import { AddPanel, Card, Field, Kpi, PageHeader } from "@/components/ui";
import { BarChart, LineChart } from "@/components/Charts";
import { EarningsForm, ReportUpload, UpdateLink } from "@/components/AnalyticsForms";
import { ago } from "@/components/connect/labels";
import { addReceivable, receive } from "../receivables/actions";
import { clearEarnings, logFollowers, stopUpdates } from "./actions";

export const metadata = { title: "Growth & Streaks" };

const compact = (v: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const signed = (v: number) => `${v > 0 ? "+" : ""}${compact(v)}`;
const dollars = (v: number) => `$${compact(v)}`;
const span = (a: Date, b: Date) => [a, b].map((d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" })).join(" – ");
const PARTNERSHIP = "Brand deal";

export default async function GrowthPage() {
  const user = await requireUser();
  const t = today();
  const since = addDays(t, -29); // the last 30 days, today included
  const thisMonth = startOfMonth(t), firstMonth = addMonths(thisMonth, -11);
  const [logs, social, posted, reported, emailWeeks, deals, link, shopmy] = await Promise.all([
    db.metricLog.findMany({ where: { userId: user.id, metric: { in: FOLLOWER_TRACKERS.map((f) => f.key) } }, orderBy: { date: "asc" } }),
    db.metricLog.findMany({ where: { userId: user.id, metric: { startsWith: "social-" }, date: { gte: firstMonth } }, orderBy: { date: "asc" } }),
    db.contentItem.findMany({ where: { userId: user.id, status: "POSTED", publishDate: { not: null } }, select: { publishDate: true }, orderBy: { publishDate: "desc" } }),
    db.creatorEarning.findMany({ where: { userId: user.id, date: { gte: firstMonth } }, orderBy: { date: "asc" } }),
    db.creatorWeek.findMany({ where: { userId: user.id, end: { gte: firstMonth } }, orderBy: { start: "asc" } }),
    db.receivable.findMany({ where: { userId: user.id, kind: PARTNERSHIP }, orderBy: [{ expectedDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] }),
    getUpdateLink(user.id),
    getCard(user.id, SHOPMY_CARD),
  ]);
  // Look for new ShopMy emails in the background, so the next visit has them.
  after(() => syncUser(user.id, { onlyStale: true }).catch((e) => console.error("[growth] mail sync", e)));
  // Uploaded and typed-in numbers, plus what the weekly emails add on top.
  const earnings = [...reported, ...weekRows(emailWeeks, reported)].filter((e) => e.date >= firstMonth).sort((a, b) => a.date.getTime() - b.date.getTime());

  // Streaks: consecutive days with a post (today can still be pending), and consecutive weeks.
  const days = new Set(posted.map((p) => dateInput(p.publishDate!)));
  let streak = 0; for (let d = days.has(dateInput(t)) ? t : addDays(t, -1); days.has(dateInput(d)); d = addDays(d, -1)) streak++;
  let best = 0, run = 0; const sorted = [...days].sort();
  for (let i = 0; i < sorted.length; i++) { run = i && (new Date(sorted[i]).getTime() - new Date(sorted[i - 1]).getTime()) === 86400000 ? run + 1 : 1; best = Math.max(best, run); }
  const sunday = addDays(t, -t.getUTCDay());
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(sunday, (i - 11) * 7)).map((w) => ({ label: shortDate(w).replace(/, \d{4}/, ""), value: posted.filter((p) => p.publishDate! >= w && p.publishDate! < addDays(w, 7)).length }));
  let weekStreak = 0; for (let i = weeks.length - 1 - (weeks.at(-1)!.value ? 0 : 1); i >= 0 && weeks[i].value > 0; i--) weekStreak++;

  // Followers now, and the change since the last reading before the 30 days began (or the first one we have).
  const followers = FOLLOWER_TRACKERS.map((f) => {
    const pts = logs.filter((l) => l.metric === f.key);
    const base = pts.filter((p) => p.date < since).at(-1) ?? pts[0];
    return { key: f.key, name: platformOf(f.key), pts, now: pts.at(-1)?.value ?? null, change: pts.length > 1 ? pts.at(-1)!.value - base.value : null };
  });
  const total = followers.reduce((s, f) => s + (f.now ?? 0), 0);
  const gained = followers.reduce((s, f) => s + (f.change ?? 0), 0);

  // Last 30 days on each platform. null means nothing was reported, which isn't the same as zero.
  const sumStat = (p: Platform, s: Stat) => {
    const l = social.filter((x) => x.metric === statKey(p, s) && x.date >= since);
    let v = l.length ? l.reduce((n, x) => n + x.value, 0) : null;
    if (p === "tiktok" && s === "engagement") {
      const likes = social.filter((x) => x.metric === TIKTOK_LIKES_TOTAL);
      const base = likes.filter((x) => x.date < since).at(-1) ?? likes[0];
      if (likes.length > 1) v = (v ?? 0) + Math.max(0, likes.at(-1)!.value - base.value);
    }
    return v;
  };
  const table = PLATFORMS.map((p) => ({
    p, f: followers.find((x) => x.key === `followers-${p}`)!,
    views: sumStat(p, "views"), engagement: sumStat(p, "engagement"), profile: sumStat(p, "profile"), clicks: sumStat(p, "clicks"),
  })).filter((r) => r.f.now != null || [r.views, r.engagement, r.profile, r.clicks].some((v) => v != null));

  // Money, by month: commission + YouTube ad money + partnerships once they're paid.
  const months = Array.from({ length: 12 }, (_, i) => addMonths(firstMonth, i));
  const inMonth = (d: Date | null, m: Date) => !!d && d >= m && d < addMonths(m, 1);
  const cents = (l: { commissionCents: number | null }[]) => l.reduce((s, e) => s + (e.commissionCents ?? 0), 0);
  const adCents = (m: Date) => Math.round(social.filter((x) => x.metric === statKey("youtube", "revenue") && inMonth(x.date, m)).reduce((s, x) => s + x.value, 0) * 100);
  const byMonth = months.map((m) => ({
    m, commission: cents(earnings.filter((e) => inMonth(e.date, m))), ads: adCents(m),
    bonus: emailWeeks.filter((w) => inMonth(w.end, m)).reduce((s, w) => s + (w.bonusCents ?? 0), 0),
    partners: deals.filter((d) => inMonth(d.receivedDate, m)).reduce((s, d) => s + d.amountCents, 0),
  })).map((x) => ({ ...x, total: x.commission + x.bonus + x.ads + x.partners }));
  const now = byMonth.at(-1)!;
  const year = byMonth.filter((x) => x.m.getUTCFullYear() === t.getUTCFullYear()).reduce((s, x) => s + x.total, 0);
  const monthEarnings = earnings.filter((e) => inMonth(e.date, thisMonth));
  const sources = EARNING_SOURCES.map((s) => {
    const all = earnings.filter((e) => e.source === s), cur = monthEarnings.filter((e) => e.source === s);
    const add = (k: "clicks" | "orders") => (cur.some((e) => e[k] != null) ? cur.reduce((n, e) => n + (e[k] ?? 0), 0) : null);
    return { s, has: all.length > 0, clicks: add("clicks"), orders: add("orders"), cents: cents(cur), hasMoney: cur.some((e) => e.commissionCents != null), last: all.at(-1), canClear: reported.some((e) => e.source === s && inMonth(e.date, thisMonth)) };
  }).filter((x) => x.has);
  const socialClicks = social.filter((x) => /-clicks$/.test(x.metric) && inMonth(x.date, thisMonth)).reduce((s, x) => s + x.value, 0);
  const clicks = monthEarnings.reduce((s, e) => s + (e.clicks ?? 0), 0) + socialClicks;
  const open = deals.filter((d) => !d.receivedDate);
  const month = dateInput(t).slice(0, 7);
  const dash = (v: number | null) => (v == null ? "—" : compact(v));

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Growth & Streaks" subtitle="Followers, engagement, link clicks and money made, and how consistently you're posting">
        {link.lastAt && <span className="text-xs text-mocha">Social numbers updated {ago(new Date(link.lastAt))}</span>}
      </PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total audience" value={compact(total)} sub={gained ? `${signed(gained)} in 30 days` : undefined} tone={gained > 0 ? "good" : undefined} />
        <Kpi label="Link clicks this month" value={compact(clicks)} sub="shopping links, Linktree and pins" />
        <Kpi label="Made this month" value={money(now.total)} sub={`${money(year)} in ${t.getUTCFullYear()}`} tone={now.total > 0 ? "good" : undefined} />
        <Kpi label="Daily posting streak" value={`${streak} day${streak === 1 ? "" : "s"}`} sub={`best ${best} · ${weekStreak} week${weekStreak === 1 ? "" : "s"} in a row`} tone={streak ? "good" : undefined} />
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card title="Platforms, last 30 days" className="min-w-0 lg:col-span-2">
          {table.length === 0 ? <p className="text-sm text-mocha">Nothing yet. Turn on daily updates below, or type in your counts.</p> : (
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="text-right">{["", "Followers", "Change", "Views", "Engagement", "Profile visits", "Link clicks"].map((h, i) => <th key={i} className={`eyebrow pb-2 text-[10px] ${i ? "pl-3" : ""}`}>{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {table.map((r) => (
                    <tr key={r.p} className="text-right">
                      <td className="py-2 text-left"><Link href={`/track/${r.f.key}`} className="text-espresso hover:text-rosewood">{PLATFORM_LABEL[r.p]}</Link></td>
                      <td className="num pl-3">{dash(r.f.now)}</td>
                      <td className={`num pl-3 ${r.f.change && r.f.change > 0 ? "text-eucalyptus" : "text-mocha"}`}>{r.f.change == null ? "—" : signed(r.f.change)}</td>
                      <td className="num pl-3">{dash(r.views)}</td><td className="num pl-3">{dash(r.engagement)}</td><td className="num pl-3">{dash(r.profile)}</td><td className="num pl-3">{dash(r.clicks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-taupe">Engagement is likes, comments, shares and saves. A dash means the platform didn't report that number.</p>
            </div>
          )}
        </Card>
        <Card title="Daily updates">
          <div className="space-y-3 text-sm text-mocha">
            {link.hash
              ? <p>{link.lastAt ? `On. Last updated ${ago(new Date(link.lastAt))}.` : "On. Waiting for the first update."}</p>
              : <p>Claude reads your Metricool numbers each morning and adds them here.</p>}
            <UpdateLink active={!!link.hash} />
            {link.hash && <form action={stopUpdates}><button className="btn-danger">Turn off daily updates</button></form>}
            <p className="text-[11px] text-taupe">The link can only add analytics numbers. It can't open or change anything else in your app. A new link turns the old one off.</p>
          </div>
        </Card>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card title="Money made by month" className="lg:col-span-2">
          <BarChart data={byMonth.map((x) => ({ label: x.m.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }), value: x.total / 100 }))} format={dollars} ariaLabel="Money made by month" color="#6f8571" />
          <p className="mt-2 text-xs text-mocha">{monthLabel(thisMonth)}: {money(now.commission)} commission · {now.bonus > 0 && `${money(now.bonus)} bonuses · `}{money(now.partners)} paid partnerships · {money(now.ads)} YouTube ads</p>
        </Card>
        <Card title="Paid partnerships" href="/receivables">
          {open.length > 0 && (
            <ul className="-mx-4 mb-3 divide-y divide-line">
              {open.map((d) => (
                <li key={d.id} className="flex items-center gap-2 px-4 py-2 text-sm">
                  <span className="min-w-0 flex-1"><span className="block truncate text-espresso">{d.source}</span><span className="text-xs text-mocha">{d.expectedDate ? `Expected ${shortDate(d.expectedDate)}` : "No date"}</span></span>
                  <span className="num">{money(d.amountCents)}</span>
                  <form action={receive}><input type="hidden" name="id" value={d.id} /><button className="btn-soft py-1 text-xs">Paid</button></form>
                </li>
              ))}
            </ul>
          )}
          <form action={addReceivable} className="space-y-3">
            <input type="hidden" name="kind" value={PARTNERSHIP} />
            <Field label="Brand"><input className="input" name="source" required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount"><input className="input" name="amount" inputMode="decimal" required placeholder="0.00" /></Field>
              <Field label="Expected"><input className="input" type="date" name="expectedDate" /></Field>
            </div>
            <button className="btn">Add partnership</button>
            <p className="text-[11px] text-taupe">It counts as money made once you tap Paid. That also logs it as income in Finance.</p>
          </form>
        </Card>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card title="Shopping links this month" className="min-w-0 lg:col-span-2">
          {sources.length === 0 ? <p className="text-sm text-mocha">Nothing yet. Upload a report from ShopMy, LTK, Amazon, Walmart or Linktree, or type in the month.</p> : (
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full min-w-[420px] text-sm">
                <thead><tr className="text-right">{["", "Clicks", "Orders", "Commission", "Latest", ""].map((h, i) => <th key={i} className="eyebrow pb-2 pl-3 text-[10px]">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {sources.map((x) => (
                    <tr key={x.s} className="text-right">
                      <td className="py-2 text-left text-espresso">{x.s}</td>
                      <td className="num pl-3">{dash(x.clicks)}</td><td className="num pl-3">{dash(x.orders)}</td><td className="num pl-3">{x.hasMoney ? money(x.cents) : "—"}</td>
                      <td className="pl-3 text-xs text-mocha">{x.last!.monthly ? monthLabel(x.last!.date) : shortDate(x.last!.date)}</td>
                      <td className="pl-2">{x.canClear && <form action={clearEarnings}><input type="hidden" name="source" value={x.s} /><input type="hidden" name="month" value={month} /><button className="btn-danger" aria-label={`Clear ${x.s} for this month`}>Clear</button></form>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {emailWeeks.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <div className="eyebrow mb-1 text-[10px]">From ShopMy's weekly emails</div>
              <ul className="divide-y divide-line">
                {emailWeeks.slice(-4).reverse().map((w) => (
                  <li key={w.id} className="flex flex-wrap items-baseline gap-x-3 py-1.5 text-sm">
                    <span className="w-32 text-espresso">{span(w.start, w.end)}</span>
                    <span className="flex-1 text-xs text-mocha">{w.clicks.toLocaleString()} clicks · {w.orders.toLocaleString()} orders{w.salesCents != null ? ` · ${money(w.salesCents)} sales` : ""}{w.bonusCents ? ` · includes ${money(w.bonusCents)} bonus` : ""}</span>
                    <span className="num">{money(w.commissionCents + (w.bonusCents ?? 0))}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-taupe">{emailWeeks.length} week{emailWeeks.length === 1 ? "" : "s"} read. A week that crosses into a new month is split by days. Days in a report you upload aren't counted twice.</p>
            </div>
          )}
          {shopmy.problem && <p className="mt-3 text-xs text-burgundy">{shopmy.problem}</p>}
        </Card>
        <Card title="Upload a report" className="min-w-0"><ReportUpload sources={EARNING_SOURCES} month={month} /></Card>
      </div>

      <AddPanel label="Type in clicks and commission for a month"><div className="max-w-xl"><EarningsForm sources={EARNING_SOURCES} month={month} /></div></AddPanel>
      <AddPanel label="Type in follower counts">
        <form action={logFollowers} className="max-w-xl space-y-2.5">
          <input type="hidden" name="date" value={dateInput(t)} />
          {followers.map((f) => (
            <label key={f.key} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0">{f.name}</span>
              <input className="input py-1.5" name={f.key} inputMode="numeric" placeholder={f.now != null ? String(f.now) : "followers"} />
            </label>
          ))}
          <button className="btn">Save today's counts</button>
        </form>
      </AddPanel>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Posts per week" className="lg:col-span-2"><BarChart data={weeks} ariaLabel="Posts per week" color="#6f8571" /></Card>
        {followers.filter((f) => f.pts.length > 0).map((f) => (
          <Card key={f.key} title={f.name} action={<Link href={`/track/${f.key}`} className="text-xs text-mocha">{signed(f.pts.at(-1)!.value - f.pts[0].value)} since {shortDate(f.pts[0].date)}</Link>}>
            <LineChart data={f.pts.slice(-60).map((p) => ({ label: shortDate(p.date).replace(/, \d{4}/, ""), value: p.value }))} format={compact} ariaLabel={`${f.name} followers over time`} height={150} />
          </Card>
        ))}
      </div>
    </>
  );
}
