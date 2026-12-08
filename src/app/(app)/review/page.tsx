import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, dateInput, money, monthLabel, parseDate, REPEAT_LABEL, shortDate } from "@/lib/format";
import { CADENCES, CADENCE_KEYS, isCadence, monthlyCost, periodStart, resetItems, shiftPeriod, type Cadence } from "@/lib/week";
import { areaByTask } from "@/lib/registry";
import { dayKey, eventsBetween, KIND_STYLE } from "@/lib/calendar";
import { Card, Field, Kpi, PageHeader } from "@/components/ui";
import { saveReview } from "./actions";

export const metadata = { title: "Review & Reset" };

function periodName(c: Cadence, start: Date) {
  if (c === "WEEK") return `week of ${shortDate(start)}`;
  if (c === "MONTH") return monthLabel(start);
  const y = start.getUTCFullYear();
  if (c === "YEAR") return String(y);
  if (c === "HALF") return `${start.getUTCMonth() < 6 ? "First" : "Second"} half of ${y}`;
  return `Q${Math.floor(start.getUTCMonth() / 3) + 1} ${y}`;
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ w?: string; c?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const c: Cadence = isCadence(sp.c) ? sp.c : "WEEK";
  const cfg = CADENCES[c];
  const picked = parseDate(sp.w ?? null);
  const start = periodStart(c, picked ?? undefined);
  const lastStart = shiftPeriod(c, start, -1);
  const nextEnd = shiftPeriod(c, start, 1);
  const longer = c !== "WEEK";
  const where = { userId: user.id };
  const [review, done, journal, spentAgg, incomeAgg, posted, ahead, past, inbox] = await Promise.all([
    db.weeklyReview.findUnique({ where: { userId_cadence_weekStart: { userId: user.id, cadence: c, weekStart: start } } }),
    db.task.findMany({ where: { ...where, done: true, doneAt: { gte: lastStart, lt: start } } }),
    db.journalEntry.findMany({ where: { ...where, date: { gte: lastStart, lt: start } }, orderBy: { date: "asc" } }),
    db.transaction.aggregate({ where: { ...where, type: "EXPENSE", pending: false, date: { gte: lastStart, lt: start } }, _sum: { amountCents: true } }),
    db.transaction.aggregate({ where: { ...where, type: "INCOME", date: { gte: lastStart, lt: start } }, _sum: { amountCents: true } }),
    db.contentItem.count({ where: { ...where, status: "POSTED", publishDate: { gte: lastStart, lt: start } } }),
    c === "WEEK" ? eventsBetween(user.id, start, nextEnd) : Promise.resolve(null),
    db.weeklyReview.findMany({ where: { ...where, cadence: c }, orderBy: { weekStart: "desc" }, take: 12, select: { weekStart: true } }),
    db.inboxItem.findMany({ where, orderBy: { createdAt: "asc" } }),
  ]);
  const byArea = new Map<string, number>();
  for (const t of done) byArea.set(areaByTask(t.area).title, (byArea.get(areaByTask(t.area).title) ?? 0) + 1);
  const checked = new Set(review?.resetDone?.split(",") ?? []);
  const spent = spentAgg._sum.amountCents ?? 0;
  const box = (name: string, label: string, ph: string, v?: string | null, rows = 3) => (
    <Field label={label}><textarea className="input" name={name} rows={rows} placeholder={ph} defaultValue={v ?? ""} /></Field>
  );
  const href = (cc: Cadence, w?: Date) => `/review?c=${cc}${w ? `&w=${dateInput(w)}` : ""}`;

  // Money check-in and subscription review (monthly and longer).
  const moneyData = longer ? await (async () => {
    const [cats, catSpend, billsPaid, upcoming, big, savings, subs, prevSpend] = await Promise.all([
      db.budgetCategory.findMany({ where }),
      db.transaction.groupBy({ by: ["categoryId"], where: { ...where, type: "EXPENSE", pending: false, date: { gte: lastStart, lt: start } }, _sum: { amountCents: true } }),
      db.transaction.aggregate({ where: { ...where, billId: { not: null }, date: { gte: lastStart, lt: start } }, _sum: { amountCents: true }, _count: true }),
      db.bill.findMany({ where: { ...where, active: true, dueDate: { lt: addDays(start, 30) } }, orderBy: { dueDate: "asc" } }),
      db.transaction.findMany({ where: { ...where, type: "EXPENSE", billId: null, date: { gte: lastStart, lt: start } }, orderBy: { amountCents: "desc" }, take: 5 }),
      db.metricLog.findMany({ where: { ...where, metric: "savings" }, orderBy: { date: "desc" }, take: 2 }),
      db.bill.findMany({ where: { ...where, subscription: true, active: true }, orderBy: { name: "asc" } }),
      db.transaction.aggregate({ where: { ...where, type: "EXPENSE", pending: false, date: { gte: shiftPeriod(c, start, -2), lt: lastStart } }, _sum: { amountCents: true } }),
    ]);
    const spendBy = new Map(catSpend.map((x) => [x.categoryId, x._sum.amountCents ?? 0]));
    const rows = cats.filter((k) => k.monthlyLimitCents > 0 || spendBy.get(k.id)).map((k) => ({ name: k.name, spent: spendBy.get(k.id) ?? 0, budget: k.monthlyLimitCents * cfg.months })).sort((a, b) => b.spent - a.spent);
    const budget = rows.reduce((s, r) => s + r.budget, 0);
    return { rows, budget, billsPaid, upcoming, big: big.filter((b) => b.amountCents >= 10000), savings, subs, prev: prevSpend._sum.amountCents ?? 0 };
  })() : null;

  return (
    <>
      <PageHeader eyebrow={`Goals & Habits · ${cfg.when}`} title={`${cfg.label} Review & Reset`} subtitle={`Looking back at ${periodName(c, lastStart)}, and setting up ${periodName(c, start)}`}>
        <div className="flex items-center gap-1">
          <Link className="btn-ghost" href={href(c, shiftPeriod(c, start, -1))}>‹ Earlier</Link>
          {picked && <Link className="btn-soft py-1 text-xs" href={href(c)}>Current</Link>}
          {picked && start < periodStart(c) && <Link className="btn-ghost" href={href(c, shiftPeriod(c, start, 1))}>Later ›</Link>}
        </div>
      </PageHeader>

      <div className="mb-6 flex flex-wrap gap-2">
        {CADENCE_KEYS.map((k) => (
          <Link key={k} href={href(k)} className={`pill py-1.5 ${k === c ? "bg-eucalyptus text-linen" : "bg-champagne/60 text-mocha hover:bg-champagne"}`}>{CADENCES[k].label}</Link>
        ))}
      </div>

      <h2 className="eyebrow mb-3">Last {cfg.noun}, at a glance</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="To-dos & routines done" value={String(done.length)} sub={[...byArea.entries()].map(([a, n]) => `${a} ${n}`).join(" · ") || undefined} />
        <Kpi label="Spent" value={money(spent)} sub={longer && moneyData?.budget ? `Budget ${money(moneyData.budget)}` : undefined} />
        <Kpi label="Posts published" value={String(posted)} />
        <Kpi label="Journal entries" value={String(journal.length)} />
      </div>
      {journal.some((j) => j.high) && (
        <Card title="Highs from your journal" className="mb-6">
          <ul className="space-y-1 text-sm">{journal.filter((j) => j.high).slice(-12).map((j) => <li key={j.id}><span className="mr-2 text-xs text-mocha">{shortDate(j.date)}</span>{j.high}</li>)}</ul>
        </Card>
      )}

      <form action={saveReview} className="space-y-6">
        <input type="hidden" name="weekStart" value={dateInput(start)} />
        <input type="hidden" name="cadence" value={c} />

        <Card title={`Quick Add Inbox${inbox.length ? ` · ${inbox.length} to sort` : ""}`} href="/inbox">
          {inbox.length === 0 ? <p className="text-sm text-mocha">Inbox is clear. Nice.</p> : (
            <>
              <ul className="space-y-1 text-sm">{inbox.slice(0, 8).map((i) => <li key={i.id} className="flex gap-2"><span className="text-taupe">•</span>{i.text}</li>)}</ul>
              {inbox.length > 8 && <p className="mt-1 text-xs text-mocha">and {inbox.length - 8} more</p>}
              <Link href="/inbox" className="btn-soft mt-3 inline-flex">Sort the inbox</Link>
            </>
          )}
        </Card>

        {moneyData && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Money check-in" href="/money">
              <p className="mb-3 text-xs text-mocha">A quick look at how money went last {cfg.noun}: spending against your budget, bills, savings, and anything that looks off.</p>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div><div className="eyebrow">Money in</div><div className="num">{money(incomeAgg._sum.amountCents)}</div></div>
                <div><div className="eyebrow">Spent</div><div className={`num ${moneyData.budget && spent > moneyData.budget ? "text-rosewood" : ""}`}>{money(spent)}</div></div>
                <div><div className="eyebrow">Vs. before</div><div className="num">{moneyData.prev ? `${spent >= moneyData.prev ? "+" : "−"}${money(Math.abs(spent - moneyData.prev))}` : "—"}</div></div>
                <div><div className="eyebrow">Savings</div><div className="num">{moneyData.savings[0] ? money(Math.round(moneyData.savings[0].value * 100)) : "—"}</div></div>
              </div>
              {moneyData.rows.length > 0 && (
                <table className="mt-4 w-full text-sm">
                  <thead><tr className="eyebrow text-left"><th className="pb-1 font-normal">Category</th><th className="pb-1 text-right font-normal">Spent</th><th className="pb-1 text-right font-normal">Budget</th></tr></thead>
                  <tbody>{moneyData.rows.slice(0, 8).map((r) => (
                    <tr key={r.name} className="border-t border-line"><td className="py-1">{r.name}</td><td className={`num py-1 text-right ${r.budget && r.spent > r.budget ? "text-rosewood" : ""}`}>{money(r.spent)}</td><td className="num py-1 text-right text-mocha">{r.budget ? money(r.budget) : "—"}</td></tr>
                  ))}</tbody>
                </table>
              )}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="eyebrow mb-1">Bills</div>
                  <p className="text-sm">{moneyData.billsPaid._count} paid · {money(moneyData.billsPaid._sum.amountCents)}</p>
                  <ul className="mt-1 space-y-0.5 text-xs text-mocha">{moneyData.upcoming.slice(0, 5).map((b) => <li key={b.id}>{b.name} · {money(b.amountCents)} · {shortDate(b.dueDate)}</li>)}</ul>
                </div>
                <div>
                  <div className="eyebrow mb-1">Anything unusual?</div>
                  {moneyData.big.length === 0 ? <p className="text-xs text-mocha">No purchases over $100 outside your bills.</p> : (
                    <ul className="space-y-0.5 text-xs">{moneyData.big.map((t) => <li key={t.id}>{t.description} · <span className="num">{money(t.amountCents)}</span> · {shortDate(t.date)}</li>)}</ul>
                  )}
                </div>
              </div>
              <div className="mt-4">{box("money", "Money notes", "Anything to change next month? Savings moves, spending to watch…", review?.money, 2)}</div>
            </Card>

            <Card title="Subscriptions: keep or cancel?" href="/subscriptions">
              {moneyData.subs.length === 0 ? <p className="text-sm text-mocha">No subscriptions yet. Add them on <Link className="link" href="/subscriptions">Subscriptions</Link>.</p> : (
                <>
                  <p className="mb-3 text-xs text-mocha">{moneyData.subs.length} active · about <span className="num">{money(moneyData.subs.reduce((s, x) => s + monthlyCost(x.amountCents, x.repeat), 0))}</span> a month</p>
                  <ul className="divide-y divide-line">
                    {moneyData.subs.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                        <div className="min-w-0 flex-1"><div className="truncate">{s.name}</div><div className="text-xs text-mocha">{s.purpose ?? "—"} · {money(s.amountCents)} {REPEAT_LABEL[s.repeat].toLowerCase()}</div></div>
                        <div className="flex gap-1 text-xs">
                          {[["KEEP", "Keep"], ["UNSURE", "Not sure"], ["CANCEL", "Cancel"]].map(([v, l]) => (
                            <label key={v} className="cursor-pointer"><input type="radio" className="peer sr-only" name={`verdict_${s.id}`} value={v} defaultChecked={s.verdict === v} /><span className={`pill py-1 peer-checked:text-linen ${v === "CANCEL" ? "peer-checked:bg-rosewood" : v === "KEEP" ? "peer-checked:bg-eucalyptus" : "peer-checked:bg-taupe"} bg-champagne/50`}>{l}</span></label>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Review">
            <div className="space-y-3">
              {box("wins", "Wins", "What went well? Big or little.", review?.wins)}
              {box("challenges", "Challenges", "What was hard or didn't happen?", review?.challenges)}
              {box("grateful", "Grateful for", "People, moments, answered prayers…", review?.grateful)}
              {box("lessons", "Lessons", "Anything to do differently?", review?.lessons)}
            </div>
          </Card>
          <div className="space-y-5">
            <Card title="Reset">
              <ul className="space-y-2">
                {resetItems(c).map((item) => (
                  <li key={item}><label className="flex items-start gap-2.5 text-sm"><input type="checkbox" name="resetItem" value={item} defaultChecked={checked.has(item)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#6f8571]" />{item}</label></li>
                ))}
              </ul>
            </Card>
            <Card title={`The ${cfg.noun} ahead`}>
              {box("focus", "Top priorities", "1. … 2. … 3. …", review?.focus)}
              {ahead && (
                <div className="mt-4 space-y-2">
                  {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => {
                    const list = ahead.get(dayKey(d)) ?? [];
                    return (
                      <div key={dayKey(d)} className="flex gap-3 text-sm">
                        <span className="eyebrow w-10 shrink-0 pt-0.5">{d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })}</span>
                        <div className="flex min-w-0 flex-1 flex-wrap gap-1">{list.length ? list.map((e, i) => <span key={i} className={`truncate rounded px-1.5 py-0.5 text-[11px] ${KIND_STYLE[e.kind]}`}>{e.title}</span>) : <span className="text-xs text-oat">Open</span>}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
        <button className="btn">{review ? "Update review" : "Save review"}</button>
      </form>

      {past.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-1">Past {cfg.label.toLowerCase()} reviews</span>
          {past.map((p) => <Link key={dayKey(p.weekStart)} href={href(c, p.weekStart)} className="pill bg-champagne/60 py-1 hover:bg-champagne">{periodName(c, p.weekStart)}</Link>)}
        </div>
      )}
    </>
  );
}
